import type { ReactNode } from 'react';
import { columnKey } from '@/lib/find';

export type Column<T> = {
  name: string;
  value: (row: T) => ReactNode;
  /** Codes and figures: digits line up between rows. */
  code?: boolean;
  /** What the column sorts on. Left out when an order would mean nothing. */
  sort?: (row: T) => string | number | null | undefined;
  /** How the two orders read in a menu. "A to Z" and "Z to A" when left out. */
  order?: [string, string];
};

/**
 * A ruled table; the first column names the row. On narrow screens CSS stacks each row, which makes
 * browsers drop the table semantics, so the roles are written out.
 */
export function Register<T extends { id: string }>({
  name,
  rows,
  columns,
  sort,
  onSort,
}: {
  name: string;
  rows: T[];
  columns: Column<T>[];
  /** The column sorted on, see lib/find.ts. */
  sort?: string;
  onSort?: (key: string) => void;
}) {
  const [first, ...rest] = columns;
  return (
    <div className="register">
      <table role="table" aria-label={name}>
        <thead role="rowgroup">
          <tr role="row">
            {columns.map((column) => (
              <th
                key={column.name}
                role="columnheader"
                scope="col"
                aria-sort={onSort && direction(sort, column.name)}
              >
                {onSort && column.sort ? (
                  <button
                    type="button"
                    title="Sort"
                    onClick={() => onSort(columnKey(column.name))}
                  >
                    {column.name}
                    <svg viewBox="0 0 10 14" aria-hidden="true">
                      <path className="up" d="M5 1 9 6H1Z" />
                      <path className="down" d="M5 13 1 8h8Z" />
                    </svg>
                  </button>
                ) : (
                  column.name
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => (
            <tr key={row.id} role="row">
              <th role="rowheader" scope="row" className={first.code ? 'code' : undefined}>
                {first.value(row)}
              </th>
              {rest.map((column) => (
                <td
                  key={column.name}
                  role="cell"
                  data-label={column.name}
                  className={column.code ? 'code' : undefined}
                >
                  {column.value(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function direction(sort: string | undefined, name: string) {
  if (sort === columnKey(name)) return 'ascending';
  return sort === `-${columnKey(name)}` ? 'descending' : undefined;
}

/** A status; the ones that mean "moving now" use the course colour. */
export function Status({ value, text }: { value: string; text: string }) {
  const active = ['IN_SERVICE', 'IN_TRANSIT', 'IN_PROGRESS'].includes(value);
  return (
    <span className={active ? 'status live' : 'status'} data-status={value}>
      {text}
    </span>
  );
}
