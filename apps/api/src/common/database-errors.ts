import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

const hasCode = (error: unknown, ...codes: string[]) =>
  error instanceof Prisma.PrismaClientKnownRequestError && codes.includes(error.code);

/** For `.catch()` on a create or update: a unique value that is already taken becomes a 409. */
export const explainDuplicate = (message: string) => (error: unknown): never => {
  if (hasCode(error, 'P2002')) throw new ConflictException(message);
  throw error;
};

/** True when the vessel or port that a record points at was deleted a moment ago. */
export const isMissingLink = (error: unknown) => hasCode(error, 'P2003');
export const MISSING_LINK = 'The vessel or port has just been deleted. Reload the page and choose another one';

/** "2 voyages and 1 container", or null when nothing uses the record. */
export function describeUse(voyages: number, containers: number) {
  const count = (n: number, noun: string) => (n > 0 ? [`${n} ${noun}${n === 1 ? '' : 's'}`] : []);
  return [...count(voyages, 'voyage'), ...count(containers, 'container')].join(' and ') || null;
}
