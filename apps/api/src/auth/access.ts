import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Role, User } from '@prisma/client';

export type SignedInUser = Pick<User, 'id' | 'email' | 'name' | 'role' | 'mustChangePassword'>;
export type AppRequest = {
  method: string;
  headers: Record<string, string | undefined>;
  user?: SignedInUser;
};

/** From the least to the most: each role can do everything the ones before it can. */
export const ROLES: Role[] = ['VIEWER', 'EDITOR', 'MANAGER', 'ADMIN'];
export const reaches = (role: Role, needed: Role) => ROLES.indexOf(role) >= ROLES.indexOf(needed);

export const IS_PUBLIC = 'isPublic';
export const NEEDED_ROLE = 'neededRole';
export const BEFORE_PASSWORD_CHANGE = 'beforePasswordChange';

/** Opens a route to people who are not signed in. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** The role a route needs, when the one its method implies is not right. See access.guard.ts. */
export const Needs = (role: Role) => SetMetadata(NEEDED_ROLE, role);
/** Keeps a route open to someone who still has a temporary password. */
export const BeforePasswordChange = () => SetMetadata(BEFORE_PASSWORD_CHANGE, true);

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<AppRequest>().user,
);
