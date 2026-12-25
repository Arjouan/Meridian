import type { Metadata } from 'next';
import { FleetMap } from '@/components/FleetMap';
import { SiteNav } from '@/components/SiteNav';
import { getList } from '@/lib/read';
import { hasRoute, latestFirst } from '@/lib/course';
import type { Voyage } from '@/lib/types';

export const metadata: Metadata = { title: 'Fleet map | Meridian' };

export default async function MapPage() {
  const { items, error } = await getList<Voyage>('voyages');
  // Latest first, so the finished voyages end up at the bottom of the list.
  const voyages = items.filter(hasRoute).sort(latestFirst);
  if (voyages.length > 0) {
    return (
      <main className="fleet">
        <SiteNav current="/map" />
        <FleetMap voyages={voyages} />
      </main>
    );
  }
  return (
    <main className="sheet">
      <SiteNav current="/map" />
      <h1>Fleet map</h1>
      <p className="note-card" role={error ? 'alert' : undefined}>
        {error ?? 'No voyage to show yet. Add one with at least two port calls and it will appear here.'}
      </p>
    </main>
  );
}
