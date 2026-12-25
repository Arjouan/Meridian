import type { ReactNode } from 'react';
import { AsOf } from './AsOf';
import { SiteNav } from './SiteNav';
import { ViewOnly } from './ViewOnly';

/** The layout shared by the four list pages, with their error and empty states. */
export function ListPage({
  path,
  title,
  intro,
  isEmpty,
  error,
  action,
  children,
}: {
  path: string;
  title: string;
  intro: string;
  isEmpty: boolean;
  error?: string;
  /** What can be done from the list, such as adding a record. */
  action?: ReactNode;
  /** The list itself. */
  children: ReactNode;
}) {
  return (
    <main className="sheet">
      <SiteNav current={path} />
      <h1>{title}</h1>
      <p className="intro">{intro}</p>
      {!error && action}
      {!error && <ViewOnly />}
      {error ? (
        <p className="note-card" role="alert">
          {error}
        </p>
      ) : isEmpty ? (
        <p className="note-card">
          No {title.toLowerCase()} yet. To add the sample fleet, run <code>npm run db:seed</code>.
        </p>
      ) : (
        children
      )}
      {!error && <AsOf />}
    </main>
  );
}
