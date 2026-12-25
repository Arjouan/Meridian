import 'reflect-metadata';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { validateSync } from 'class-validator';
import { CreateVesselDto } from './dto/create-vessel.dto';
import { passThrough, user } from '../history/history.fake';
import { VesselsService } from './vessels.service';

// A UNIT TEST: we test the service in isolation by giving it a FAKE Prisma client
// (a plain object with jest mock functions). No real database is touched — fast and reliable.
// This is the pattern to copy when you write tests for Ports and Containers.
describe('VesselsService', () => {
  // Minimal fake of the `prisma.vessel` delegate the service uses.
  const mockPrisma = {
    vessel: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    voyage: { count: jest.fn() },
    container: { count: jest.fn() },
  };

  let service: VesselsService;

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrisma.voyage.count.mockResolvedValue(0);
    mockPrisma.container.count.mockResolvedValue(0);
    // `as any` because we only implement the small part of PrismaService the service needs.
    service = new VesselsService(mockPrisma as any, passThrough(mockPrisma));
  });

  it('findAll() returns vessels ordered by name', async () => {
    const rows = [{ id: '1', name: 'Aurora' }];
    mockPrisma.vessel.findMany.mockResolvedValue(rows);

    await expect(service.findAll()).resolves.toBe(rows);
    expect(mockPrisma.vessel.findMany).toHaveBeenCalledWith({ orderBy: { name: 'asc' } });
  });

  it('findOne() throws NotFoundException when the vessel does not exist', async () => {
    mockPrisma.vessel.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing-id')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('findOne() returns the vessel when it exists', async () => {
    const vessel = { id: '1', name: 'Aurora' };
    mockPrisma.vessel.findUnique.mockResolvedValue(vessel);

    await expect(service.findOne('1')).resolves.toBe(vessel);
    expect(mockPrisma.vessel.findUnique).toHaveBeenCalledWith({ where: { id: '1' } });
  });

  it('create() passes the DTO through to prisma', async () => {
    const dto = { imo: '9999999', name: 'Test Ship' } as any;
    const created = { id: '1', ...dto };
    mockPrisma.vessel.create.mockResolvedValue(created);

    await expect(service.create(dto, user)).resolves.toBe(created);
    expect(mockPrisma.vessel.create).toHaveBeenCalledWith({ data: dto });
  });

  it('remove() checks existence then deletes', async () => {
    mockPrisma.vessel.findUnique.mockResolvedValue({ id: '1' });
    mockPrisma.vessel.delete.mockResolvedValue({});

    await expect(service.remove('1', user)).resolves.toEqual({ deleted: true, id: '1' });
    expect(mockPrisma.vessel.delete).toHaveBeenCalledWith({ where: { id: '1' } });
  });

  it.each([
    [2, 1, 'X is still used by 2 voyages and 1 container'],
    [1, 0, 'X is still used by 1 voyage'],
    [0, 3, 'X is still used by 3 containers'],
  ])('remove() refuses with %i voyages and %i containers', async (voyages, containers, message) => {
    mockPrisma.vessel.findUnique.mockResolvedValue({ id: '1', name: 'X' });
    mockPrisma.voyage.count.mockResolvedValue(voyages);
    mockPrisma.container.count.mockResolvedValue(containers);

    await expect(service.remove('1', user)).rejects.toThrow(new ConflictException(message));
    expect(mockPrisma.vessel.delete).not.toHaveBeenCalled();
  });

  it('create() reports a duplicate', async () => {
    mockPrisma.vessel.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique', { code: 'P2002', clientVersion: 'test' }),
    );
    await expect(service.create({} as any, user)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('CreateVesselDto', () => {
  const good = { imo: '9703291', name: 'MSC Oscar' };
  const errors = (change: object) =>
    validateSync(Object.assign(new CreateVesselDto(), good, change)).length;

  it('accepts a correct vessel and refuses wrong codes', () => {
    expect(errors({})).toBe(0);
    for (const wrong of [{ imo: '970329' }, { imo: 'IMO9703291' }, { name: '' }, { flag: 'Panama' }]) expect(errors(wrong)).toBe(1);
  });
});
