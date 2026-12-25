import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { Attempts } from './attempts';
import { Needs, Public, ROLES } from './access';
import { AccessGuard } from './access.guard';
import { AuthService, MAX_AGE, MAX_IDLE } from './auth.service';
import { hashPassword, isPassword, temporaryPassword } from './password';
import { readSessionCookie } from './session-cookie';

describe('passwords', () => {
  it('recognises the right one only, and never stores it', async () => {
    const hash = await hashPassword('correct horsé');
    expect(hash).not.toContain('horse');
    expect(await hashPassword('correct horsé')).not.toBe(hash);
    await expect(isPassword('correct horse\u0301', hash)).resolves.toBe(true);
    await expect(isPassword('correct horse', hash)).resolves.toBe(false);
  });

  it('makes temporary ones that are easy to read out', () => {
    expect(temporaryPassword()).toMatch(/^([a-z2-9]{4}-){3}[a-z2-9]{4}$/);
    expect(temporaryPassword()).not.toBe(temporaryPassword());
  });
});

describe('Attempts', () => {
  it('pauses an address after ten tries, for 15 minutes', () => {
    const attempts = new Attempts();
    for (let i = 0; i < 10; i++) expect(attempts.start('a', 0)).toBe(true);
    expect(attempts.start('a', 1000)).toBe(false);
    expect(attempts.start('b', 1000)).toBe(true);
    expect(attempts.start('a', 15 * 60_000)).toBe(true);
  });

  it('starts again after a right password', () => {
    const attempts = new Attempts();
    for (let i = 0; i < 9; i++) attempts.start('a');
    attempts.succeed('a');
    for (let i = 0; i < 10; i++) expect(attempts.start('a')).toBe(true);
  });
});

describe('AccessGuard', () => {
  class Routes {
    plain() {}
    @Public() open() {}
    @Needs('ADMIN') admin() {}
  }
  const user = { id: '1', email: 'a@b.c', name: 'A', role: 'VIEWER', mustChangePassword: false };
  const run = (method: string, who: object | null, route: keyof Routes = 'plain', headers = {}) =>
    new AccessGuard(new Reflector(), { findUser: async () => who } as any).canActivate({
      switchToHttp: () => ({ getRequest: () => ({ method, headers }) }),
      getHandler: () => Routes.prototype[route],
      getClass: () => Routes,
    } as any);

  it('refuses everyone who is not signed in, except on public routes', async () => {
    await expect(run('GET', null)).rejects.toMatchObject({ status: 401 });
    await expect(run('GET', null, 'open')).resolves.toBe(true);
  });

  it.each([
    ['GET', 4],
    ['POST', 3],
    ['PATCH', 3],
    ['DELETE', 2],
    ['SOMETHING', 1],
  ])('lets the right roles use %s', async (method, expected) => {
    const results = await Promise.allSettled(ROLES.map((role) => run(method, { ...user, role })));
    const allowed = results.map((r) => r.status === 'fulfilled');
    expect(allowed).toEqual(ROLES.map((_, i) => i >= ROLES.length - expected));
  });

  it('keeps administration for administrators', async () => {
    await expect(run('GET', { ...user, role: 'MANAGER' }, 'admin')).rejects.toMatchObject({
      status: 403,
    });
    await expect(run('GET', { ...user, role: 'ADMIN' }, 'admin')).resolves.toBe(true);
  });

  it('asks for a new password first, and refuses other websites', async () => {
    const admin = { ...user, role: 'ADMIN' };
    await expect(run('GET', { ...admin, mustChangePassword: true })).rejects.toMatchObject({
      status: 403,
    });
    const from = (site: string) => run('POST', admin, 'open', { 'sec-fetch-site': site });
    await expect(from('cross-site')).rejects.toMatchObject({ status: 403 });
    await expect(from('same-origin')).resolves.toBe(true);
  });
});

describe('AuthService.findUser()', () => {
  const at = (ago: number) => new Date(Date.now() - ago);
  const find = (session: object | null) =>
    new AuthService({
      session: { findUnique: async () => session, updateMany: jest.fn() },
    } as any).findUser('token');
  const person = { id: '1', isActive: true, passwordHash: 'secret' };

  it('ends sessions that are idle, too old or switched off, and hides the password hash', async () => {
    const fresh = { id: 's', user: person, createdAt: at(1000), lastSeenAt: at(1000) };
    expect(await find(fresh)).toMatchObject({ id: '1' });
    expect(await find(fresh)).not.toHaveProperty('passwordHash');
    expect(await find(null)).toBeNull();
    expect(await find({ ...fresh, lastSeenAt: at(MAX_IDLE + 1000) })).toBeNull();
    expect(await find({ ...fresh, createdAt: at(MAX_AGE + 1000) })).toBeNull();
    expect(await find({ ...fresh, user: { ...person, isActive: false } })).toBeNull();
  });
});

it('finds the session among other cookies', () => {
  expect(readSessionCookie('a=1; meridian_session=x-y_z; b=2')).toBe('x-y_z');
  expect(readSessionCookie('xmeridian_session=1')).toBeUndefined();
  expect(readSessionCookie(undefined)).toBeUndefined();
});
