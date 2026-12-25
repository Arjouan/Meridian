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
import { CreatePortCallDto, CreateVoyageDto } from './dto/create-voyage.dto';
import { UpdatePortCallDto, UpdateVoyageDto } from './dto/update-voyage.dto';
import { RecordPortCallDto } from './dto/record-port-call.dto';

// Clocks differ a little between devices, so "now" may arrive slightly in the future.
const CLOCK_TOLERANCE_MS = 5 * 60_000;

const CHANGED_MEANWHILE =
  'Someone else changed this voyage in the meantime. Reload the page and make your change again';

// The SERVICE holds the business logic and is the only place that talks to the database.
@Injectable()
export class VoyagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: HistoryService,
  ) {}

  findAll() {
    return this.prisma.voyage.findMany({
      orderBy: { reference: 'asc' },
      include: {
        vessel: true,
        portCalls: {
          orderBy: { sequence : 'asc' },
          include: { port: true },
        },
      },
    });
  }

  async findOne(id: string) {
    const voyage = await this.prisma.voyage.findUnique({
      where: { id },
      include: {
        vessel: true,
        portCalls: {
          orderBy: { sequence : 'asc' },
          include: { port: true },
        },
      },
    });
    if (!voyage) {
      throw new NotFoundException(`Voyage ${id} not found`);
    }
    return voyage;
  }

  async create(dto: CreateVoyageDto, user: SignedInUser) {
    await this.assertRelationsExist(dto);
    const { portCalls, ...voyage } = dto;
    this.assertPlanInOrder(portCalls ?? []);
    return this.history
      .add(user, 'VOYAGE', (tx) =>
        tx.voyage.create({
          data: { ...voyage, portCalls: { create: portCalls } },
          include: { vessel: true, portCalls: { orderBy: { sequence: 'asc' }, include: { port: true } } },
        }),
      )
      .catch((error) => this.explainConflict(error, dto));
  }

  async update(id: string, dto: UpdateVoyageDto, user: SignedInUser) {
    const current = await this.findOne(id); // 404 if it doesn't exist
    await this.assertRelationsExist(dto); // 400 if any relation doesn't exist
    const { portCalls, updatedAt, ...voyage } = dto;
    if (updatedAt && Date.parse(updatedAt) !== current.updatedAt.getTime()) {
      throw new ConflictException(CHANGED_MEANWHILE);
    }

    const include = {
      vessel: true,
      portCalls: { orderBy: { sequence: 'asc' }, include: { port: true } },
    } satisfies Prisma.VoyageInclude;
    if (!portCalls) {
      return this.history
        .change(user, 'VOYAGE', id, (tx) => tx.voyage.update({ where: { id }, data: voyage, include }))
        .catch((error) => this.explainConflict(error, dto));
    }

    const removed = this.checkNewPlan(current.portCalls, portCalls);
    const kept = portCalls.filter((call) => call.id);
    const added = portCalls.filter((call) => !call.id).map(({ id: _, ...call }) => call);
    return this.history
      .change(user, 'VOYAGE', id, async (tx) => {
        // First, so that nothing is saved if the voyage changed after it was read above. Prisma does
        // not set updatedAt by itself when only the port calls change.
        await tx.voyage.update({
          where: { id, updatedAt: current.updatedAt },
          data: { updatedAt: new Date() },
        });
        await tx.portCall.deleteMany({ where: { id: { in: removed.map((call) => call.id) } } });
        // Two calls cannot share a sequence, even for a moment, so clear them before reordering.
        for (const [i, call] of kept.entries()) {
          await tx.portCall.update({ where: { id: call.id }, data: { sequence: -1 - i } });
        }
        return tx.voyage.update({
          where: { id },
          data: {
            ...voyage,
            portCalls: {
              update: kept.map(({ id: callId, ...data }) => ({ where: { id: callId }, data })),
              create: added,
            },
          },
          include,
        });
      })
      .catch((error) => this.explainConflict(error, dto));
  }

  /** Refuses a new list of port calls that would lose recorded times. Gives back the removed calls. */
  private checkNewPlan(
    current: Awaited<ReturnType<VoyagesService['findOne']>>['portCalls'],
    next: UpdatePortCallDto[],
  ) {
    const ids = next.flatMap((call) => call.id ?? []);
    const known = new Map(current.map((call) => [call.id, call]));
    if (ids.some((id) => !known.has(id)) || new Set(ids).size !== ids.length) {
      throw new BadRequestException('A port call in the list does not belong to this voyage, or is there twice');
    }

    const recorded = current.filter((call) => call.actualArrival || call.actualDeparture);
    for (const call of recorded) {
      const match = next.find(({ id }) => id === call.id);
      if (!match || match.portId !== call.portId) {
        throw new BadRequestException(
          `The call at ${call.port.name} has recorded times. Remove those times before removing it or changing its port`,
        );
      }
    }
    this.assertPlanInOrder(next);

    const toDate = (sent: string | null | undefined, saved: Date | null) =>
      sent === undefined ? saved : sent && new Date(sent);
    this.assertTimesInOrder(
      [...next]
        .sort((a, b) => a.sequence - b.sequence)
        .map((call) => {
          const saved = call.id ? known.get(call.id) : undefined;
          return {
            port: saved?.port ?? { name: 'the new port call' },
            actualArrival: toDate(call.actualArrival, saved?.actualArrival ?? null) || null,
            actualDeparture: toDate(call.actualDeparture, saved?.actualDeparture ?? null) || null,
          };
        }),
    );
    return current.filter((call) => !ids.includes(call.id));
  }

  /** Port calls have their own place in the order, and planned times that follow it. */
  private assertPlanInOrder(calls: CreatePortCallDto[]) {
    const ordered = [...calls].sort((a, b) => a.sequence - b.sequence);
    if (ordered.some((call, i) => i > 0 && call.sequence === ordered[i - 1].sequence)) {
      throw new BadRequestException('Two port calls have the same sequence');
    }
    let previous = -Infinity;
    for (const { sequence, plannedArrival, plannedDeparture } of ordered) {
      for (const planned of [plannedArrival, plannedDeparture]) {
        if (!planned) continue;
        if (Date.parse(planned) < previous) {
          throw new BadRequestException(`Port call ${sequence} has a planned time before the previous one`);
        }
        previous = Date.parse(planned);
      }
    }
  }

  /** Turns the database's refusals into messages people can act on (409). */
  private explainConflict(error: unknown, dto: UpdateVoyageDto): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002' && String(error.meta?.target).includes('reference')) {
        throw new ConflictException(`Voyage ${dto.reference} already exists`);
      }
      // P2002: a sequence was taken. P2025: the voyage or a port call is no longer as it was read.
      if (error.code === 'P2002' || error.code === 'P2025') {
        throw new ConflictException(CHANGED_MEANWHILE);
      }
    }
    if (isMissingLink(error)) throw new ConflictException(MISSING_LINK);
    throw error;
  }

  /** Records, corrects (date) or removes (null) the actual times of one port call. */
  async recordPortCall(id: string, callId: string, dto: RecordPortCallDto, user: SignedInUser) {
    const voyage = await this.findOne(id); // 404 if it doesn't exist
    const call = voyage.portCalls.find((c) => c.id === callId);
    if (!call) {
      throw new NotFoundException(`Port call ${callId} not found in voyage ${id}`);
    }
    if (voyage.status === 'CANCELLED') {
      throw new BadRequestException('This voyage is cancelled');
    }
    if (dto.actualArrival === undefined && dto.actualDeparture === undefined) {
      throw new BadRequestException('Send actualArrival, actualDeparture or both');
    }

    // Only the times that were sent are saved, so two people can record the same call at once.
    const toDate = (value: string | null) => (value === null ? null : new Date(value));
    const changes = {
      ...(dto.actualArrival !== undefined && { actualArrival: toDate(dto.actualArrival) }),
      ...(dto.actualDeparture !== undefined && { actualDeparture: toDate(dto.actualDeparture) }),
    };
    const calls = voyage.portCalls.map((c) => (c.id === callId ? { ...c, ...changes } : c));
    this.assertTimesInOrder(calls);

    // The status follows what was recorded, and going back works too, to undo a mistake.
    const isLastCall = call === voyage.portCalls[voyage.portCalls.length - 1];
    const underWay = calls.some((c, i) => c.actualDeparture || (i > 0 && c.actualArrival));
    const finished = calls.length > 1 && calls[calls.length - 1].actualArrival !== null;
    let status = voyage.status;
    if (finished) status = 'COMPLETED';
    else if (status === 'COMPLETED' && isLastCall && dto.actualArrival === null) status = 'IN_PROGRESS';
    else if (status === 'PLANNED' && underWay) status = 'IN_PROGRESS';
    else if (status === 'IN_PROGRESS' && !underWay && dto.actualDeparture === null) status = 'PLANNED';

    return this.history.change(user, 'VOYAGE', id, (tx) =>
      tx.voyage.update({
        where: { id },
        data: {
          ...(status !== voyage.status && { status }),
          updatedAt: new Date(), // So that someone editing the plan notices.
          portCalls: { update: { where: { id: callId }, data: changes } },
        },
        include: { vessel: true, portCalls: { orderBy: { sequence: 'asc' }, include: { port: true } } },
      }),
    );
  }

  /** Recorded times must be in the past and follow the order of the voyage. */
  private assertTimesInOrder(
    calls: { actualArrival: Date | null; actualDeparture: Date | null; port: { name: string } }[],
  ) {
    const events = calls.flatMap(({ port, actualArrival, actualDeparture }) => [
      { name: `arrival at ${port.name}`, date: actualArrival },
      { name: `departure from ${port.name}`, date: actualDeparture },
    ]);
    let previous: { name: string; date: Date } | null = null;
    for (const { name, date } of events) {
      if (!date) continue;
      if (date.getTime() > Date.now() + CLOCK_TOLERANCE_MS) {
        throw new BadRequestException(`The ${name} is in the future`);
      }
      if (previous && date < previous.date) {
        throw new BadRequestException(`The ${name} is before the ${previous.name}`);
      }
      previous = { name, date };
    }
  }

  async remove(id: string, user: SignedInUser) {
    await this.findOne(id);
    await this.history.change(user, 'VOYAGE', id, (tx) => tx.voyage.delete({ where: { id } }));
    return { deleted: true, id };
  }
  private async assertRelationsExist(dto: UpdateVoyageDto) {
    if (dto.vesselId) {
      const vessel = await this.prisma.vessel.findUnique({ where: { id: dto.vesselId } });
      if (!vessel) {
        throw new BadRequestException(`Vessel ${dto.vesselId} does not exist`);
      }
    }

    for (const call of dto.portCalls ?? []) {
      const port = await this.prisma.port.findUnique({ where: { id: call.portId } });
      if (!port) {
        throw new BadRequestException(`Port ${call.portId} does not exist`);
      }
    }
    }
}