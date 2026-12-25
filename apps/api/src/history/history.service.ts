import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma, RecordKind } from '@prisma/client';
import { SignedInUser } from '../auth/access';
import { PrismaService } from '../prisma/prisma.service';
import { compare, readSnapshot } from './snapshot';

type Transaction = Prisma.TransactionClient;

const TABLES: Record<RecordKind, Prisma.Sql> = {
  VESSEL: Prisma.sql`"Vessel"`,
  PORT: Prisma.sql`"Port"`,
  CONTAINER: Prisma.sql`"Container"`,
  VOYAGE: Prisma.sql`"Voyage"`,
};
// A busy moment may keep a change waiting for the one before it.
const PATIENCE = { maxWait: 5_000, timeout: 10_000 };
/** How many changes a page gets, latest first. */
export const LATEST = 200;

/**
 * Every service that adds, changes or deletes a record does it through `add()` or `change()`. The change
 * and the line that says who made it are saved together: either both are, or neither.
 */
@Injectable()
export class HistoryService {
  constructor(private readonly prisma: PrismaService) {}

  /** The changes of one record, latest first. They stay after the record is deleted. */
  find(kind: RecordKind, recordId: string) {
    return this.prisma.change.findMany({
      where: { kind, recordId },
      orderBy: [{ at: 'desc' }, { id: 'desc' }],
      take: LATEST,
      select: { id: true, at: true, action: true, userName: true, recordName: true, details: true },
    });
  }

  /** Runs `create`, which must use the transaction it is given, and records who added the record. */
  add<T extends { id: string }>(
    user: SignedInUser,
    kind: RecordKind,
    create: (tx: Transaction) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      const record = await create(tx);
      const after = await readSnapshot[kind](tx, record.id);
      await tx.change.create({
        data: {
          kind,
          recordId: record.id,
          recordName: after?.name ?? '',
          action: 'ADDED',
          details: compare(null, after),
          at: new Date(),
          userId: user.id,
          userName: user.name,
        },
      });
      return record;
    }, PATIENCE);
  }

  /**
   * Runs `edit`, which must use the transaction it is given, and records what became different. The
   * record is locked first, so that two changes at once are each compared with the right values.
   */
  change<T>(
    user: SignedInUser,
    kind: RecordKind,
    recordId: string,
    edit: (tx: Transaction) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM ${TABLES[kind]} WHERE "id" = ${recordId} FOR UPDATE`;
      const before = await readSnapshot[kind](tx, recordId);
      if (!before) throw new ConflictException('Someone else has just deleted this record');
      const result = await edit(tx);
      const after = await readSnapshot[kind](tx, recordId);
      const details = compare(before, after);
      if (details.length > 0) {
        await tx.change.create({
          data: {
            kind,
            recordId,
            recordName: (after ?? before).name,
            action: after ? 'CHANGED' : 'DELETED',
            details,
            at: new Date(),
            userId: user.id,
            userName: user.name,
          },
        });
      }
      return result;
    }, PATIENCE);
  }
}
