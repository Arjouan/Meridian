import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { passThrough, user } from '../history/history.fake';
import { VoyagesService } from './voyages.service';

// A UNIT TEST: we test the service in isolation by giving it a FAKE Prisma client
// (a plain object with jest mock functions). No real database is touched — fast and reliable.
describe('VoyagesService', () => {
  // Minimal fake of the Prisma delegates the service uses.
  const mockPrisma = {
    voyage: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    portCall: { deleteMany: jest.fn(), update: jest.fn() },
    vessel: { findUnique: jest.fn() },
    port: { findUnique: jest.fn() },
  };

  let service: VoyagesService;

  beforeEach(() => {
    jest.clearAllMocks();
    // `as any` because we only implement the small part of PrismaService the service needs.
    service = new VoyagesService(mockPrisma as any, passThrough(mockPrisma));
  });

  it('findOne() throws NotFoundException when the voyage does not exist', async () => {
    mockPrisma.voyage.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing-id')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('create() creates the port calls nested in the voyage', async () => {
    const portCalls = [
      { portId: 'p1', sequence: 1 },
      { portId: 'p2', sequence: 2 },
    ];
    const dto = { reference: 'VY000001', vesselId: 'v1', portCalls } as any;
    mockPrisma.vessel.findUnique.mockResolvedValue({ id: 'v1' });
    mockPrisma.port.findUnique.mockResolvedValue({ id: 'p' });
    mockPrisma.voyage.create.mockResolvedValue({ id: '1' });

    await service.create(dto, user);

    expect(mockPrisma.voyage.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { reference: 'VY000001', vesselId: 'v1', portCalls: { create: portCalls } },
      }),
    );
  });

  it('create() throws BadRequestException when the vessel does not exist', async () => {
    const dto = { reference: 'VY000001', vesselId: 'missing-vessel', portCalls: [] } as any;
    mockPrisma.vessel.findUnique.mockResolvedValue(null);

    await expect(service.create(dto, user)).rejects.toBeInstanceOf(BadRequestException);
    expect(mockPrisma.voyage.create).not.toHaveBeenCalled();
  });

  it('create() throws BadRequestException when a port call points at a missing port', async () => {
    const dto = {
      reference: 'VY000001',
      vesselId: 'v1',
      portCalls: [{ portId: 'missing-port', sequence: 1 }],
    } as any;
    mockPrisma.vessel.findUnique.mockResolvedValue({ id: 'v1' });
    mockPrisma.port.findUnique.mockResolvedValue(null);

    await expect(service.create(dto, user)).rejects.toBeInstanceOf(BadRequestException);
    expect(mockPrisma.voyage.create).not.toHaveBeenCalled();
  });

  it('update() throws NotFoundException when the voyage does not exist', async () => {
    mockPrisma.voyage.findUnique.mockResolvedValue(null);

    await expect(service.update('missing-id', { status: 'COMPLETED' } as any, user)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(mockPrisma.voyage.update).not.toHaveBeenCalled();
  });

  describe('update() with portCalls', () => {
    const updatedAt = new Date('2026-01-05T00:00:00Z');
    const none = { actualArrival: null, actualDeparture: null };
    const saved = {
      id: '1',
      updatedAt,
      portCalls: [
        { id: 'a', portId: 'p1', port: { name: 'Singapore' }, ...none, actualArrival: new Date('2026-01-01T00:00:00Z') },
        { id: 'b', portId: 'p2', port: { name: 'Rotterdam' }, ...none },
      ],
    };
    const update = (portCalls: object[], more = {}) =>
      service.update('1', { portCalls, ...more } as any, user);

    beforeEach(() => {
      mockPrisma.voyage.findUnique.mockResolvedValue(saved);
      mockPrisma.port.findUnique.mockResolvedValue({ id: 'p' });
      mockPrisma.voyage.update.mockResolvedValue({ id: '1' });
    });

    it('changes known calls in place, adds new ones and removes the rest', async () => {
      await update([
        { id: 'a', portId: 'p1', sequence: 1 },
        { portId: 'p3', sequence: 2 },
      ]);

      expect(mockPrisma.voyage.update).toHaveBeenNthCalledWith(1, {
        where: { id: '1', updatedAt },
        data: { updatedAt: expect.any(Date) },
      });
      expect(mockPrisma.portCall.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['b'] } } });
      expect(mockPrisma.voyage.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: '1' },
          data: {
            portCalls: {
              update: [{ where: { id: 'a' }, data: { portId: 'p1', sequence: 1 } }],
              create: [{ portId: 'p3', sequence: 2 }],
            },
          },
        }),
      );
    });

    it.each([
      ['removes a call with recorded times', [{ id: 'b', portId: 'p2', sequence: 1 }]],
      ['changes the port of a call with recorded times', [{ id: 'a', portId: 'p9', sequence: 1 }]],
      ['names a call of another voyage', [{ id: 'a', portId: 'p1', sequence: 1 }, { id: 'x', portId: 'p1', sequence: 2 }]],
      ['uses a sequence twice', [{ id: 'a', portId: 'p1', sequence: 1 }, { id: 'b', portId: 'p2', sequence: 1 }]],
      [
        'plans an arrival before the previous departure',
        [
          { id: 'a', portId: 'p1', sequence: 1, plannedDeparture: '2026-01-09T00:00:00Z' },
          { id: 'b', portId: 'p2', sequence: 2, plannedArrival: '2026-01-08T00:00:00Z' },
        ],
      ],
    ])('refuses a list that %s', async (_, portCalls) => {
      await expect(update(portCalls)).rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.voyage.update).not.toHaveBeenCalled();
    });

    it('refuses the change when someone else changed the voyage first', async () => {
      const calls = [{ id: 'a', portId: 'p1', sequence: 1 }];
      await expect(update(calls, { updatedAt: '2026-01-04T00:00:00Z' })).rejects.toBeInstanceOf(
        ConflictException,
      );
      await expect(update(calls, { updatedAt: updatedAt.toISOString() })).resolves.toEqual({ id: '1' });
    });
  });

  it('create() reports a reference that is already used', async () => {
    mockPrisma.vessel.findUnique.mockResolvedValue({ id: 'v1' });
    mockPrisma.voyage.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['reference'] },
      }),
    );
    await expect(service.create({ reference: 'VY1', vesselId: 'v1' }, user)).rejects.toThrow('VY1 already exists');
  });

  it('update() without portCalls leaves the existing port calls alone', async () => {
    mockPrisma.voyage.findUnique.mockResolvedValue({ id: '1' });
    mockPrisma.voyage.update.mockResolvedValue({ id: '1' });

    await service.update('1', { status: 'COMPLETED' } as any, user);

    expect(mockPrisma.voyage.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'COMPLETED' },
      }),
    );
  });

  it('remove() deletes the voyage and returns its id', async () => {
    mockPrisma.voyage.findUnique.mockResolvedValue({ id: '1' });
    mockPrisma.voyage.delete.mockResolvedValue({ id: '1' });

    await expect(service.remove('1', user)).resolves.toEqual({ deleted: true, id: '1' });
    expect(mockPrisma.voyage.delete).toHaveBeenCalledWith({ where: { id: '1' } });
  });

  describe('recordPortCall()', () => {
    const date = (value: string) => new Date(value);
    const voyage = (status: string, first = {}, second = {}) => {
      const empty = { actualArrival: null, actualDeparture: null };
      return {
        id: '1',
        status,
        portCalls: [
          { id: 'a', port: { name: 'Singapore' }, ...empty, ...first },
          { id: 'b', port: { name: 'Rotterdam' }, ...empty, ...second },
        ],
      };
    };
    const savedData = () => mockPrisma.voyage.update.mock.calls[0][0].data;

    beforeEach(() => {
      jest.useFakeTimers({ now: date('2026-01-20T00:00:00Z') });
      mockPrisma.voyage.update.mockResolvedValue({ id: '1' });
    });
    afterEach(() => jest.useRealTimers());

    it('saves only the time that was sent, and marks a planned voyage as in progress', async () => {
      const actualArrival = date('2026-01-01T00:00:00Z');
      mockPrisma.voyage.findUnique.mockResolvedValue(voyage('PLANNED', { actualArrival }));

      await service.recordPortCall('1', 'a', { actualDeparture: '2026-01-02T00:00:00Z' }, user);

      expect(savedData()).toEqual({
        status: 'IN_PROGRESS',
        updatedAt: expect.any(Date),
        portCalls: {
          update: {
            where: { id: 'a' },
            data: { actualDeparture: date('2026-01-02T00:00:00Z') },
          },
        },
      });
    });

    it('keeps a voyage planned when only the first arrival is recorded', async () => {
      mockPrisma.voyage.findUnique.mockResolvedValue(voyage('PLANNED'));
      await service.recordPortCall('1', 'a', { actualArrival: '2026-01-01T00:00:00Z' }, user);
      expect(savedData().status).toBeUndefined();
    });

    it('goes back to planned when the first departure is removed', async () => {
      mockPrisma.voyage.findUnique.mockResolvedValue(
        voyage('IN_PROGRESS', { actualDeparture: date('2026-01-02T00:00:00Z') }),
      );
      await service.recordPortCall('1', 'a', { actualDeparture: null }, user);
      expect(savedData()).toMatchObject({
        status: 'PLANNED',
        portCalls: { update: { data: { actualDeparture: null } } },
      });
    });

    it('completes the voyage when the ship reaches the last port', async () => {
      mockPrisma.voyage.findUnique.mockResolvedValue(voyage('IN_PROGRESS'));
      await service.recordPortCall('1', 'b', { actualArrival: '2026-01-10T00:00:00Z' }, user);
      expect(savedData().status).toBe('COMPLETED');
    });

    it('reopens the voyage when the last arrival is removed', async () => {
      mockPrisma.voyage.findUnique.mockResolvedValue(
        voyage('COMPLETED', {}, { actualArrival: date('2026-01-10T00:00:00Z') }),
      );
      await service.recordPortCall('1', 'b', { actualArrival: null }, user);
      expect(savedData().status).toBe('IN_PROGRESS');
    });

    it('does not reopen a completed voyage when an earlier time is corrected', async () => {
      mockPrisma.voyage.findUnique.mockResolvedValue(voyage('COMPLETED'));
      await service.recordPortCall('1', 'a', { actualArrival: '2026-01-01T00:00:00Z' }, user);
      expect(savedData().status).toBeUndefined();
    });

    it.each([
      ['an arrival before the previous departure', 'b', { actualArrival: '2026-01-01T00:00:00Z' }],
      ['a time in the future', 'b', { actualArrival: '2026-01-21T00:00:00Z' }],
      ['an empty body', 'b', {}],
    ])('rejects %s', async (_, callId, dto) => {
      mockPrisma.voyage.findUnique.mockResolvedValue(
        voyage('IN_PROGRESS', { actualDeparture: date('2026-01-02T00:00:00Z') }),
      );
      await expect(service.recordPortCall('1', callId, dto, user)).rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.voyage.update).not.toHaveBeenCalled();
    });

    it('rejects a cancelled voyage', async () => {
      mockPrisma.voyage.findUnique.mockResolvedValue(voyage('CANCELLED'));
      await expect(
        service.recordPortCall('1', 'a', { actualArrival: '2026-01-01T00:00:00Z' }, user),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('throws NotFoundException for a port call of another voyage', async () => {
      mockPrisma.voyage.findUnique.mockResolvedValue(voyage('PLANNED'));
      await expect(
        service.recordPortCall('1', 'other', { actualArrival: '2026-01-01T00:00:00Z' }, user),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
