import type { SignedInUser } from '../auth/access';
import type { HistoryService } from './history.service';

// For the unit tests of the other services: runs each change on their fake Prisma client.
export const user = { id: 'u1', name: 'Nina Field', role: 'ADMIN' } as SignedInUser;

export const passThrough = (prisma: unknown) =>
  ({
    add: (_user: unknown, _kind: unknown, create: (tx: unknown) => unknown) => create(prisma),
    change: (_user: unknown, _kind: unknown, _id: unknown, edit: (tx: unknown) => unknown) =>
      edit(prisma),
  }) as unknown as HistoryService;
