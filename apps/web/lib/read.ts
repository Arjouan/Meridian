// Reading data on the server, for the pages. What browsers send is in api.ts.
import { unstable_noStore as noStore } from 'next/cache';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { Resource } from './api';
import { isDemo } from './demo';
import { demoData } from './demo-data';
import { PATH_HEADER } from './path-header';
import { permissionsOf, type User } from './roles';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
const SESSION = 'meridian_session';
const UNREACHABLE = 'Could not reach the API. Is it running on :3001?';

type Answer<T> = { item?: T; error?: string };

/** Asks the API on behalf of whoever is reading the page. */
async function ask(path: string) {
  noStore();
  const session = cookies().get(SESSION)?.value;
  try {
    const res = await fetch(`${API_URL}/${path}`, {
      cache: 'no-store',
      headers: session ? { cookie: `${SESSION}=${session}` } : undefined,
    });
    return { status: res.status, body: await res.json().catch(() => undefined) };
  } catch {
    return { status: 0, body: undefined };
  }
}

/** Reads from the API. Someone who is not signed in goes to the login page, and comes back after. */
export async function read<T>(path: string): Promise<Answer<T>> {
  const { status, body } = await ask(path);
  if (status === 200) return { item: body };
  if (status === 401)
    redirect(`/login?next=${encodeURIComponent(headers().get(PATH_HEADER) ?? '/')}`);
  if (status === 403) {
    if (body?.code === 'PASSWORD_CHANGE_NEEDED') redirect('/account');
    return { error: `${body?.message ?? 'Your account cannot open this'}.` };
  }
  return status === 404 ? {} : { error: UNREACHABLE };
}

/** Lists a resource from the API, fresh on every request. */
export async function getList<T>(resource: Resource): Promise<{ items: T[]; error?: string }> {
  if (isDemo) return { items: demoData[resource] as unknown as T[] };
  const { item, error } = await read<T[]>(resource);
  return { items: item ?? [], error: item ? undefined : (error ?? UNREACHABLE) };
}

/** Reads one record. A record that does not exist gives neither an item nor an error. */
export async function getOne<T>(resource: Resource, id: string): Promise<Answer<T>> {
  if (isDemo) {
    const records = demoData[resource] as unknown as (T & { id: string })[];
    return { item: records.find((record) => record.id === id) };
  }
  return read<T>(`${resource}/${encodeURIComponent(id)}`);
}

/** Who is signed in, if anyone. Asked once per page, however many parts of it need to know. */
export const currentUser = cache(async (): Promise<User | null> => {
  if (isDemo) return null;
  const { status, body } = await ask('auth/me');
  return status === 200 ? body : null;
});

/** What the person reading the page can do. Nothing, in the demo. */
export const permissions = async () => permissionsOf((await currentUser())?.role);

/**
 * For `generateStaticParams`. The demo builds every detail page ahead of time. The real app must not
 * export a function at all, even an empty one, or Next.js refuses to read live data in the page.
 */
export const demoParams = (resource: Resource) =>
  isDemo ? () => demoData[resource].map(({ id }) => ({ id })) : undefined;
