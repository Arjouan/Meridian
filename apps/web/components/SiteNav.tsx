import Link from 'next/link';
import { isDemo } from '@/lib/demo';
import { currentUser } from '@/lib/read';
import { ThemeSwitch } from './ThemeSwitch';

const PAGES = [
  ['/map', 'Map'],
  ['/voyages', 'Voyages'],
  ['/vessels', 'Vessels'],
  ['/containers', 'Containers'],
  ['/ports', 'Ports'],
] as const;

/** The overview is the app's first screen. The public demo opens on the showcase instead. */
export const OVERVIEW = isDemo ? '/overview' : '/';

export const Mark = () => (
  <Link href="/" className="mark" aria-label="Meridian home">
    <svg viewBox="0 0 64 64" width="40" height="40" aria-hidden="true">
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M9 41 C 17 30, 26 30, 32 40 C 38 50, 47 50, 55 40"
          stroke="#15294C"
          strokeWidth="5"
        />
        <path d="M33 29 C 41 22, 50 23, 56 30" stroke="#A3195B" strokeWidth="4.2" />
      </g>
      <path d="M26 44 Q 32 58 38 44 Z" fill="#15294C" />
    </svg>
  </Link>
);

export async function SiteNav({ current }: { current: string }) {
  const user = await currentUser();
  return (
    <header className="bar">
      <Mark />
      <nav aria-label="Main">
        <Link href={OVERVIEW} aria-current={current === OVERVIEW ? 'page' : undefined}>
          Overview
        </Link>
        {PAGES.map(([href, name]) => (
          <Link key={href} href={href} aria-current={href === current ? 'page' : undefined}>
            {name}
          </Link>
        ))}
      </nav>
      <ThemeSwitch />
      {isDemo ? (
        <a href="https://github.com/Arjouan/Meridian">Source code</a>
      ) : (
        <Link
          className="who"
          href={user ? '/account' : '/login'}
          aria-current={current === '/account' ? 'page' : undefined}
        >
          {user?.name ?? 'Sign in'}
        </Link>
      )}
    </header>
  );
}
