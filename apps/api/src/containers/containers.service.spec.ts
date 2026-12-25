import 'reflect-metadata';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { validateSync } from 'class-validator';
import { passThrough, user } from '../history/history.fake';
import { ContainersService } from './containers.service';
import { CreateContainerDto } from './dto/create-container.dto';

// A UNIT TEST: we test the service in isolation by giving it a FAKE Prisma client
// (a plain object with jest mock functions). No real database is touched — fast and reliable.
describe('ContainersService', () => {
  // Minimal fake of the `prisma.container` delegate the service uses.
  const mockPrisma = {
    container: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    vessel: { findUnique: jest.fn() },
    port: { findUnique: jest.fn() },
  };

  let service: ContainersService;

  beforeEach(() => {
    jest.clearAllMocks();
    // `as any` because we only implement the small part of PrismaService the service needs.
    service = new ContainersService(mockPrisma as any, passThrough(mockPrisma));
  });

  it('findOne() throws NotFoundException when the container does not exist', async () => {
    mockPrisma.container.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing-id')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('create() without vesselId/currentPortId skips the relation lookups', async () => {
    const dto = { isoNumber: 'MSCU7045312' } as any;
    const created = { id: '1', ...dto };
    mockPrisma.container.create.mockResolvedValue(created);

    await expect(service.create(dto, user)).resolves.toBe(created);
    expect(mockPrisma.container.create).toHaveBeenCalledWith({ data: dto });
    expect(mockPrisma.vessel.findUnique).not.toHaveBeenCalled();
  });

  it('create() throws BadRequestException when the vessel does not exist', async () => {
    const dto = { isoNumber: 'MSCU7045312', vesselId: 'missing-vessel' } as any;
    mockPrisma.vessel.findUnique.mockResolvedValue(null);

    await expect(service.create(dto, user)).rejects.toBeInstanceOf(BadRequestException);
    expect(mockPrisma.container.create).not.toHaveBeenCalled();
  });

  it('create() throws BadRequestException when the port does not exist', async () => {
    const dto = { isoNumber: 'MSCU7045312', currentPortId: 'missing-port' } as any;
    mockPrisma.port.findUnique.mockResolvedValue(null);

    await expect(service.create(dto, user)).rejects.toBeInstanceOf(BadRequestException);
    expect(mockPrisma.container.create).not.toHaveBeenCalled();
  });

  it.each(['create', 'update'] as const)('%s() reports a number that is already used', async (method) => {
    const dto = { isoNumber: 'MSCU7045312' };
    const duplicate = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
      code: 'P2002',
      clientVersion: 'test',
    });
    mockPrisma.container.findUnique.mockResolvedValue({ id: '1' });
    mockPrisma.container[method].mockRejectedValue(duplicate);

    const result = method === 'create' ? service.create(dto, user) : service.update('1', dto, user);
    await expect(result).rejects.toBeInstanceOf(ConflictException);
  });

  it('update() can take a container off its vessel and port', async () => {
    const dto = { vesselId: null, currentPortId: null } as any;
    mockPrisma.container.findUnique.mockResolvedValue({ id: '1' });
    mockPrisma.container.update.mockResolvedValue({ id: '1' });

    await service.update('1', dto, user);

    expect(mockPrisma.container.update).toHaveBeenCalledWith({ where: { id: '1' }, data: dto });
  });
});

describe('CreateContainerDto', () => {
  const errors = (isoNumber: unknown) =>
    validateSync(Object.assign(new CreateContainerDto(), { isoNumber })).length;

  it('accepts an ISO 6346 number and refuses anything else', () => {
    expect(errors('MSCU7045312')).toBe(0);
    for (const wrong of ['MSCU704531', 'MSCX7045312', 'mscu7045312', 'MSCU 7045312', '', undefined]) {
      expect(errors(wrong)).toBe(1);
    }
  });
});
