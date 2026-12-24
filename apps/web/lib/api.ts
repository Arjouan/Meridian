import { unstable_noStore as noStore } from 'next/cache';
import { demoData } from './demo-data';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

// The public demo is a static copy of the site: it shows the sample data and has no API behind it.
export const isDemo = process.env.NEXT_PUBLIC_DEMO === '1';

type Resource = 'vessels' | 'ports' | 'containers' | 'voyages';

/** Lists a resource from the API, fresh on every request. */
export async function getList<T>(resource: Resource): Promise<{ items: T[]; error?: string }> {
  if (isDemo) return { items: demoData[resource] as unknown as T[] };
  noStore();
  try {
    const res = await fetch(`${API_URL}/${resource}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`API responded ${res.status}`);
    return { items: await res.json() };
  } catch {
    return { items: [], error: 'Could not reach the API. Is it running on :3001?' };
  }
}
