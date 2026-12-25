'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  columnKey,
  matches,
  nextSort,
  normalize,
  optionsOf,
  passes,
  readView,
  sortRows,
  writeView,
  type Filter,
  type View,
} from '@/lib/find';
import { country, label, place } from '@/lib/format';
import type { Container, Port, Vessel, Voyage } from '@/lib/types';
import { containerColumns, portColumns, vesselColumns, voyageColumns } from './columns';
import { Register, type Column } from './Register';

/** Rows drawn at a time, so that a list of thousands stays quick. */
const PAGE = 100;

type List<T> = {
  /** "voyages" */
  noun: string;
  hint: string;
  columns: Column<T>[];
  sort: string;
  filters: Filter<T>[];
  /** Everything the search looks in, including what the table does not show. */
  words: (row: T) => (string | null | undefined)[];
};
type Props<T> = { items: T[]; list: List<T> };

const status = <T extends { status: string }>(): Filter<T> => ({
  id: 'status',
  name: 'Status',
  of: (row) => [[row.status, label(row.status)]],
});
const type = <T extends { type: string }>(): Filter<T> => ({
  id: 'type',
  name: 'Type',
  of: (row) => [[row.type, label(row.type)]],
});
const vesselWords = (v: Vessel | null) => (v ? [v.name, v.imo] : []);
const portWords = (p: Port | null) => (p ? [p.name, p.locode, country(p.country)] : []);

const voyageList: List<Voyage> = {
  noun: 'voyages',
  hint: 'Reference, vessel or port',
  columns: voyageColumns,
  sort: '-departs',
  filters: [
    status(),
    { id: 'vessel', name: 'Vessel', of: (v) => [[v.vessel.id, v.vessel.name]] },
    {
      id: 'port',
      name: 'Port',
      of: (v) => v.portCalls.map(({ port }) => [port.id, place(port.name)]),
    },
  ],
  words: (v) => [
    v.reference,
    label(v.status),
    ...vesselWords(v.vessel),
    ...v.portCalls.flatMap((call) => portWords(call.port)),
  ],
};

const vesselList: List<Vessel> = {
  noun: 'vessels',
  hint: 'Name, IMO number or flag',
  columns: vesselColumns,
  sort: 'name',
  filters: [status(), type()],
  words: (v) => [...vesselWords(v), label(v.type), label(v.status), v.flag, country(v.flag)],
};

const containerList: List<Container> = {
  noun: 'containers',
  hint: 'Number, owner, vessel or port',
  columns: containerColumns,
  sort: 'iso-number',
  filters: [
    status(),
    type(),
    { id: 'vessel', name: 'Vessel', of: ({ vessel: v }) => (v ? [[v.id, v.name]] : []) },
    { id: 'port', name: 'Port', of: ({ currentPort: p }) => (p ? [[p.id, place(p.name)]] : []) },
  ],
  words: (c) => [
    c.isoNumber,
    c.ownerCode,
    label(c.type),
    label(c.status),
    ...vesselWords(c.vessel),
    ...portWords(c.currentPort),
  ],
};

const portList: List<Port> = {
  noun: 'ports',
  hint: 'Name, LOCODE or country',
  columns: portColumns,
  sort: 'name',
  filters: [{ id: 'country', name: 'Country', of: (p) => [[p.country, p.country]] }],
  words: (p) => [...portWords(p), p.country],
};

export const VoyageList = ({ items }: { items: Voyage[] }) => (
  <RecordList items={items} list={voyageList} />
);
export const VesselList = ({ items }: { items: Vessel[] }) => (
  <RecordList items={items} list={vesselList} />
);
export const ContainerList = ({ items }: { items: Container[] }) => (
  <RecordList items={items} list={containerList} />
);
export const PortList = ({ items }: { items: Port[] }) => (
  <RecordList items={items} list={portList} />
);

function RecordList<T extends { id: string }>(props: Props<T>) {
  // The demo is built ahead of time, before any address is known: it starts from the whole list.
  return (
    <Suspense fallback={<Finder {...props} search="" />}>
      <FromAddress {...props} />
    </Suspense>
  );
}

function FromAddress<T extends { id: string }>(props: Props<T>) {
  return <Finder {...props} search={useSearchParams().toString()} />;
}

function Finder<T extends { id: string }>({ items, list, search }: Props<T> & { search: string }) {
  const { noun, hint, columns, filters, words } = list;
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [view, setView] = useState(() => readView(search, filters, columns, list.sort));
  const [limit, setLimit] = useState(PAGE);
  const [isOpen, setOpen] = useState(false);

  // The address also changes from outside, for example when "Vessels" is clicked in the menu. Read it
  // from the browser: `search` can be a few keystrokes behind.
  useEffect(() => {
    const current = readView(location.search, filters, columns, list.sort);
    setView((old) => (writeView(old, list.sort) === writeView(current, list.sort) ? old : current));
  }, [search, filters, columns, list.sort]);

  const change = (next: Partial<View>) => {
    const changed = { ...view, ...next };
    setView(changed);
    setLimit(PAGE);
    const query = writeView(changed, list.sort);
    try {
      history.replaceState(null, '', location.pathname + (query && `?${query}`));
    } catch {
      // Safari allows a limited number of changes per second. The list itself still follows.
    }
  };
  const clear = () => {
    change({ q: '', filters: {} });
    field.current?.focus();
  };

  const texts = useMemo(
    () => new Map(items.map((row) => [row, normalize(words(row).filter(Boolean).join(' '))])),
    [items, words],
  );
  const found = useMemo(() => {
    const rows = items.filter(
      (row) => passes(row, filters, view.filters) && matches(texts.get(row) ?? '', view.q),
    );
    return sortRows(rows, columns, view.sort);
  }, [items, filters, columns, texts, view]);

  const chosen = Object.values(view.filters).filter(Boolean).length;
  const isNarrowed = chosen > 0 || view.q.trim() !== '';
  const sortable = columns.filter((column) => column.sort);
  const sortedBy = sortable.find(
    (column) => columnKey(column.name) === view.sort.replace(/^-/, ''),
  );
  const count = (n: number) => n.toLocaleString('en-GB');

  return (
    <div className="record-list">
      <form
        className="finder"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          // Puts the phone's keyboard away, so the results can be seen.
          field.current?.blur();
        }}
      >
        <div className="search">
          <label htmlFor={`${id}q`}>Search {noun}</label>
          <input
            id={`${id}q`}
            ref={field}
            type="search"
            name="q"
            value={view.q}
            placeholder={hint}
            enterKeyHint="search"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => change({ q: e.target.value })}
          />
        </div>
        <button
          type="button"
          className="toggle"
          aria-expanded={isOpen}
          aria-controls={`${id}filters`}
          onClick={() => setOpen(!isOpen)}
        >
          Filter and sort{chosen > 0 && ` (${chosen})`}
        </button>
        <div id={`${id}filters`} className={isOpen ? 'filters open' : 'filters'}>
          {filters.map((filter) => (
            <div key={filter.id}>
              <label htmlFor={id + filter.id}>{filter.name}</label>
              <select
                id={id + filter.id}
                name={filter.id}
                value={view.filters[filter.id] ?? ''}
                onChange={(e) =>
                  change({ filters: { ...view.filters, [filter.id]: e.target.value } })
                }
              >
                <option value="">All</option>
                {optionsOf(items, filter, view.filters[filter.id]).map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </div>
          ))}
          {/* Stacked rows have no column headings to click. */}
          <div className="sort">
            <label htmlFor={`${id}sort`}>Sort by</label>
            <select
              id={`${id}sort`}
              value={view.sort}
              onChange={(e) => change({ sort: e.target.value })}
            >
              {sortable.flatMap(({ name, order = ['A to Z', 'Z to A'] }) =>
                order.map((text, i) => (
                  <option key={name + text} value={(i ? '-' : '') + columnKey(name)}>
                    {name}, {text}
                  </option>
                )),
              )}
            </select>
          </div>
        </div>
      </form>
      <div className="found">
        <p role="status">
          {isNarrowed ? `${count(found.length)} of ${count(items.length)}` : count(items.length)}{' '}
          {noun}
          <span className="visually-hidden">
            , sorted by {sortedBy?.name}, {view.sort.startsWith('-') ? 'descending' : 'ascending'}
          </span>
        </p>
        {isNarrowed && (
          <button type="button" onClick={clear}>
            Clear
          </button>
        )}
      </div>
      {found.length === 0 ? (
        <p className="note-card">
          No {noun} match. Check the spelling, or clear the search and filters.
        </p>
      ) : (
        <Register
          name={noun.charAt(0).toUpperCase() + noun.slice(1)}
          rows={found.slice(0, limit)}
          columns={columns}
          sort={view.sort}
          onSort={(key) => change({ sort: nextSort(view.sort, key) })}
        />
      )}
      {found.length > limit && (
        <button type="button" className="more" onClick={() => setLimit(limit + PAGE)}>
          Show {Math.min(PAGE, found.length - limit)} more of {count(found.length - limit)}
        </button>
      )}
    </div>
  );
}
