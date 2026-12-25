// Searching, filtering and sorting a list. What someone asked for lives in the page's address, so it
// survives opening a record and coming back, and can be sent to a colleague.
import { label } from './format';

type SortValue = string | number | null | undefined;
export type SortableColumn<T> = { name: string; sort?: (row: T) => SortValue };

export type Filter<T> = {
  /** Its name in the address. */
  id: string;
  name: string;
  /** What the row counts as: [value, text]. Several for a voyage's ports, none when it has no value. */
  of: (row: T) => [string, string][];
};

export type View = {
  q: string;
  filters: Record<string, string>;
  /** The key of a column, with a minus sign in front for the highest or latest first. */
  sort: string;
};

/** Filters on the rows that have no value, such as containers on no vessel. */
export const NONE = 'none';

/** "Capacity (TEU)" → "capacity-teu" */
export const columnKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function readView<T>(
  search: string,
  filters: Filter<T>[],
  columns: SortableColumn<T>[],
  defaultSort: string,
): View {
  const params = new URLSearchParams(search);
  const sort = params.get('sort') ?? defaultSort;
  const isKnown = columns.some((c) => c.sort && columnKey(c.name) === sort.replace(/^-/, ''));
  return {
    q: params.get('q') ?? '',
    filters: Object.fromEntries(
      filters.flatMap(({ id }) => (params.get(id) ? [[id, params.get(id) as string]] : [])),
    ),
    sort: isKnown ? sort : defaultSort,
  };
}

/** The view as it goes in the address, without what is already the default. */
export function writeView({ q, filters, sort }: View, defaultSort: string) {
  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q);
  for (const [id, value] of Object.entries(filters)) if (value) params.set(id, value);
  if (sort !== defaultSort) params.set('sort', sort);
  return params.toString();
}

/** Lower case, no accents, and only spaces between words: "Mærsk-Møller" → "maersk moller" */
export const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .replace(/ø/g, 'o')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Every word typed has to be in the text, in any order. So "CSQU 305438 3" finds CSQU3054383. */
export function matches(normalizedText: string, typed: string) {
  return normalize(typed)
    .split(' ')
    .every((word) => normalizedText.includes(word));
}

export const passes = <T>(row: T, filters: Filter<T>[], chosen: View['filters']) =>
  filters.every(({ id, of }) => {
    if (!chosen[id]) return true;
    const values = of(row);
    return chosen[id] === NONE
      ? values.length === 0
      : values.some(([value]) => value === chosen[id]);
  });

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/** The choices a filter offers: only what is in the list, plus what is chosen now. */
export function optionsOf<T>(rows: T[], { name, of }: Filter<T>, chosen?: string) {
  const options = new Map<string, string>();
  let hasNone = chosen === NONE;
  for (const row of rows) {
    const values = of(row);
    if (values.length === 0) hasNone = true;
    for (const [value, text] of values) options.set(value, text);
  }
  if (chosen && chosen !== NONE && !options.has(chosen)) {
    options.set(chosen, /^[A-Z0-9_]+$/.test(chosen) ? label(chosen) : 'No longer listed');
  }
  const sorted = [...options].sort((a, b) => collator.compare(a[1], b[1]));
  return hasNone ? [...sorted, [NONE, `No ${name.toLowerCase()}`] as [string, string]] : sorted;
}

/** Rows without a value always come last. Equal rows keep their order. */
export function sortRows<T>(rows: T[], columns: SortableColumn<T>[], sort: string) {
  const down = sort.startsWith('-');
  const value = columns.find((c) => columnKey(c.name) === sort.replace(/^-/, ''))?.sort;
  if (!value) return rows;
  const isMissing = (v: SortValue) => v == null || v === '';
  return rows
    .map((row) => ({ row, by: value(row) }))
    .sort((a, b) => {
      if (isMissing(a.by) || isMissing(b.by))
        return Number(isMissing(a.by)) - Number(isMissing(b.by));
      const order =
        typeof a.by === 'number' && typeof b.by === 'number'
          ? a.by - b.by
          : collator.compare(String(a.by), String(b.by));
      return down ? -order : order;
    })
    .map(({ row }) => row);
}

/** A click on a column: lowest first, then highest first on the next click. */
export const nextSort = (sort: string, key: string) => (sort === key ? `-${key}` : key);
