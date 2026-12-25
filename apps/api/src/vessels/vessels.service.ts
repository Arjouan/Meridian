import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { SignedInUser } from '../auth/access';
import { describeUse, explainDuplicate } from '../common/database-errors';
import { HistoryService } from '../history/history.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateVesselDto } from './dto/create-vessel.dto';
import { UpdateVesselDto } from './dto/update-vessel.dto';

// The SERVICE holds the business logic and is the only place that talks to the database.
// Controllers stay thin; services stay testable. (See docs/ARCHITECTURE.md — the "golden rule".)
@Injectable()
export class VesselsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: HistoryService,
  ) {}

  findAll() {
    return this.prisma.vessel.findMany({ orderBy: { name: 'asc' } });
  }

  async findOne(id: string) {
    const vessel = await this.prisma.vessel.findUnique({ where: { id } });
    if (!vessel) {
      throw new NotFoundException(`Vessel ${id} not found`);
    }
    return vessel;
  }

  create(dto: CreateVesselDto, user: SignedInUser) {
    return this.history
      .add(user, 'VESSEL', (tx) => tx.vessel.create({ data: dto }))
      .catch(explainDuplicate(`A vessel with IMO number ${dto.imo} already exists`));
  }

  async update(id: string, dto: UpdateVesselDto, user: SignedInUser) {
    await this.findOne(id); // 404 if it doesn't exist
    return this.history
      .change(user, 'VESSEL', id, (tx) => tx.vessel.update({ where: { id }, data: dto }))
      .catch(explainDuplicate(`A vessel with IMO number ${dto.imo} already exists`));
  }

  /**
   * Refuses while a voyage or a container uses the vessel. The database alone would not be enough: it
   * lets a vessel with containers go, and silently clears where those containers are.
   */
  async remove(id: string, user: SignedInUser) {
    const { name } = await this.findOne(id);
    // The vessel is locked meanwhile, so nobody can assign a voyage or a container to it.
    await this.history.change(user, 'VESSEL', id, async (tx) => {
      const voyages = await tx.voyage.count({ where: { vesselId: id } });
      const containers = await tx.container.count({ where: { vesselId: id } });
      const use = describeUse(voyages, containers);
      if (use) throw new ConflictException(`${name} is still used by ${use}`);
      await tx.vessel.delete({ where: { id } });
    });
    return { deleted: true, id };
  }
}
