'use client';

import Link from 'next/link';
import { OVERVIEW } from '@/lib/demo';
import { setTheme } from './useTheme';

/** Opens the app from the demo's first page, in the look of your choice. */
export function ViewLinks() {
  return (
    <p className="view-links">
      <Link href={OVERVIEW} onClick={() => setTheme('work')}>
        <span className="visually-hidden">Open the </span>
        Work view
      </Link>
      <Link href={OVERVIEW} onClick={() => setTheme('chart')}>
        <span className="visually-hidden">Open the </span>
        Chart view
      </Link>
    </p>
  );
}
