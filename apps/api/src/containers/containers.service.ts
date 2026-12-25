import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SignedInUser } from '../auth/access';
import { isMissingLink, MISSING_LINK } from '../common/database-errors';
import { HistoryService } from '../history/history.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateContainerDto } from './dto/create-container.dto';
import { UpdateContainerDto } from './dto/update-container.dto';

// The SERVICE holds the business logic and is the only place that talks to the database.
@Injectable()
export class ContainersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: HistoryService,
  ) {}

  findAll() {
    return this.prisma.container.findMany({
      orderBy: { isoNumber: 'asc' },
      include: { vessel: true, currentPort: true },
    });
  }

  async findOne(id: string) {
    const container = await this.prisma.container.findUnique({
      where: { id },
      include: { vessel: true, currentPort: true },
    });
    if (!container) {
      throw new NotFoundException(`Container ${id} not found`);
    }
    return container;
  }

  async create(dto: CreateContainerDto, user: SignedInUser) {
    await this.assertRelationsExist(dto);
    return this.history
      .add(user, 'CONTAINER', (tx) => tx.container.create({ data: dto }))
      .catch((error) => this.explainConflict(error, dto));
  }

  async update(id: string, dto: UpdateContainerDto, user: SignedInUser) {
    await this.findOne(id); // 404 if it doesn't exist
    await this.assertRelationsExist(dto); // 400 if any relation doesn't exist
    return this.history
      .change(user, 'CONTAINER', id, (tx) => tx.container.update({ where: { id }, data: dto }))
      .catch((error) => this.explainConflict(error, dto));
  }

  async remove(id: string, user: SignedInUser) {
    await this.findOne(id);
    await this.history.change(user, 'CONTAINER', id, (tx) => tx.container.delete({ where: { id } }));
    return { deleted: true, id };
  }

  /** Turns the database's refusals into messages people can act on (409). */
  private explainConflict(error: unknown, dto: UpdateContainerDto): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException(`Container ${dto.isoNumber} already exists`);
    }
    if (isMissingLink(error)) throw new ConflictException(MISSING_LINK);
    throw error;
  }

  private async assertRelationsExist(dto: UpdateContainerDto) {
    if (dto.vesselId) {
      const vessel = await this.prisma.vessel.findUnique({ where: { id: dto.vesselId } });
      if (!vessel) {
        throw new BadRequestException(`Vessel ${dto.vesselId} does not exist`);
      }
    }

    if (dto.currentPortId) {
      const port = await this.prisma.port.findUnique({ where: { id: dto.currentPortId } });
      if (!port) {
        throw new BadRequestException(`Port ${dto.currentPortId} does not exist`);
      }
    }
  }
  }

