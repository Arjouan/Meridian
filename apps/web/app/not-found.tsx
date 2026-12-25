import Link from 'next/link';
import { SiteNav } from '@/components/SiteNav';

export default function NotFound() {
  return (
    <main className="sheet">
      <SiteNav current="" />
      <h1>Not found</h1>
      <p className="note-card">
        This page or record does not exist. It may have been deleted.{' '}
        <Link href="/voyages">See all voyages</Link>
      </p>
    </main>
  );
}
