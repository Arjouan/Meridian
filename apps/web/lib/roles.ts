import type { Role } from '@app/shared';

export type User = {
  id: string;
  email: string;
  name: string;
  role: Role;
  mustChangePassword: boolean;
};
export type Account = User & { isActive: boolean; lastSignInAt: string | null };

/** From the least to the most: each role can do everything the ones before it can. */
export const ROLES: Record<Role, { name: string; can: string }> = {
  VIEWER: { name: 'Viewer', can: 'Sees everything, changes nothing.' },
  EDITOR: { name: 'Editor', can: 'Also adds and changes records.' },
  MANAGER: { name: 'Manager', can: 'Also deletes records.' },
  ADMIN: { name: 'Administrator', can: 'Also manages accounts.' },
};
const ORDER = Object.keys(ROLES) as Role[];

/** What to show someone. The API checks every request itself, whatever the screen shows. */
export const permissionsOf = (role?: Role) => {
  const reaches = (needed: Role) =>
    role !== undefined && ORDER.indexOf(role) >= ORDER.indexOf(needed);
  return { edit: reaches('EDITOR'), delete: reaches('MANAGER'), manageAccounts: reaches('ADMIN') };
};

/** Where to go after signing in: only ever a page of this app. */
export function safePath(path: unknown) {
  if (typeof path !== 'string') return '/';
  const base = 'http://app.invalid';
  try {
    const url = new URL(path, base);
    const isOurs =
      path.startsWith('/') && url.origin === base && !/^\/(login|api)(\/|$)/.test(url.pathname);
    return isOurs ? url.pathname + url.search : '/';
  } catch {
    return '/';
  }
}
