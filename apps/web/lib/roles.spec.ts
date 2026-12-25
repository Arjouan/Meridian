import { permissionsOf, safePath } from './roles';

it('gives each role what it can do', () => {
  const can = (role?: Parameters<typeof permissionsOf>[0]) => Object.values(permissionsOf(role));
  expect(can()).toEqual([false, false, false]);
  expect(can('VIEWER')).toEqual([false, false, false]);
  expect(can('EDITOR')).toEqual([true, false, false]);
  expect(can('MANAGER')).toEqual([true, true, false]);
  expect(can('ADMIN')).toEqual([true, true, true]);
});

it.each([
  ['/vessels/1?q=le%20havre', '/vessels/1?q=le%20havre'],
  ['/login?next=/map', '/'],
  ['//evil.example', '/'],
  ['/\\evil.example', '/'],
  ['/\t/evil.example', '/'],
  ['https://evil.example/', '/'],
  ['javascript:alert(1)', '/'],
  [undefined, '/'],
  [['/map'], '/'],
])('after signing in, %p leads to %p', (path, expected) => {
  expect(safePath(path)).toBe(expected);
});
