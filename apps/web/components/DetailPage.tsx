import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Resource } from '@/lib/api';
import { AsOf } from './AsOf';
import { History } from './History';
import { Register, type Column } from './Register';
import { SiteNav } from './SiteNav';
import { ViewOnly } from './ViewOnly';

/**
 * The layout shared by the four detail pages: the facts first, then related records and a chart, and
 * who changed what at the end.
 */
export function DetailPage({
  resource,
  id,
  title,
  facts = [],
  error,
  chart,
  children,
}: {
  resource: Resource;
  /** The record on the page. Left out when it could not be read. */
  id?: string;
  title: string;
  facts?: [name: string, value: ReactNode][];
  error?: string;
  chart?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <main className="sheet">
      <SiteNav current={`/${resource}`} />
      <Link className="back" href={`/${resource}`}>
        ← All {resource}
      </Link>
      <h1>{title}</h1>
      {error ? (
        <p className="note-card" role="alert">
          {error}
        </p>
      ) : (
        <>
          <dl className="facts">
            {facts.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <ViewOnly />
          <div className={chart ? 'detail with-chart' : 'detail'}>
            {chart}
            <div>{children}</div>
          </div>
          {id && <History resource={resource} id={id} />}
          <AsOf />
        </>
      )}
    </main>
  );
}

/** A table of records linked to the one on the page. */
export function Related<T extends { id: string }>({
  title,
  items,
  error,
  columns,
  empty,
}: {
  title: string;
  items: T[];
  error?: string;
  columns: Column<T>[];
  empty: string;
}) {
  return (
    <section className="related">
      <h2>{title}</h2>
      {error ? (
        <p role="alert">{error}</p>
      ) : items.length ? (
        <Register name={title} rows={items} columns={columns} />
      ) : (
        <p>{empty}</p>
      )}
    </section>
  );
}
