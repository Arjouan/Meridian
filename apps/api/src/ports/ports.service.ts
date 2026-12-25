import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { SignedInUser } from '../auth/access';
import { describeUse, explainDuplicate } from '../common/database-errors';
import { HistoryService } from '../history/history.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePortDto } from './dto/create-port.dto';
import { UpdatePortDto } from './dto/update-port.dto';

// The SERVICE holds the business logic and is the only place that talks to the database.
@Injectable()
export class PortsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: HistoryService,
  ) {}

  findAll() {
    return this.prisma.port.findMany({ orderBy: { name: 'asc' } });
  }

  async findOne(id: string) {
    const port = await this.prisma.port.findUnique({ where: { id } });
    if (!port) {
      throw new NotFoundException(`Port ${id} not found`);
    }
    return port;
  }

  create(dto: CreatePortDto, user: SignedInUser) {
    return this.history
      .add(user, 'PORT', (tx) => tx.port.create({ data: dto }))
      .catch(explainDuplicate(`A port with LOCODE ${dto.locode} already exists`));
  }

  async update(id: string, dto: UpdatePortDto, user: SignedInUser) {
    await this.findOne(id); // 404 if it doesn't exist
    return this.history
      .change(user, 'PORT', id, (tx) => tx.port.update({ where: { id }, data: dto }))
      .catch(explainDuplicate(`A port with LOCODE ${dto.locode} already exists`));
  }

  /**
   * Refuses while a voyage or a container uses the port. The database alone would not be enough: it
   * lets a port with containers go, and silently clears where those containers are.
   */
  async remove(id: string, user: SignedInUser) {
    const { name } = await this.findOne(id);
    // The port is locked meanwhile, so nobody can assign a voyage or a container to it.
    await this.history.change(user, 'PORT', id, async (tx) => {
      // Voyages, not calls: a voyage can call at the same port twice.
      const voyages = await tx.voyage.count({ where: { portCalls: { some: { portId: id } } } });
      const containers = await tx.container.count({ where: { currentPortId: id } });
      const use = describeUse(voyages, containers);
      if (use) throw new ConflictException(`${name} is still used by ${use}`);
      await tx.port.delete({ where: { id } });
    });
    return { deleted: true, id };
  }
}