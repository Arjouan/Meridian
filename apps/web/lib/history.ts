import { label, moment } from './format';

type Value = string | number | null;
export type Detail = { field: string; call?: string; from: Value; to: Value };

/** GET /vessels/:id/history, and the same for the other records. Latest first. */
export type Change = {
  id: string;
  at: string;
  action: 'ADDED' | 'CHANGED' | 'DELETED';
  userName: string;
  recordName: string;
  details: Detail[];
};

const NAMES: Record<string, string> = {
  imo: 'IMO',
  capacityTeu: 'Capacity (TEU)',
  locode: 'LOCODE',
  isoNumber: 'ISO number',
  ownerCode: 'Owner',
  plannedArrival: 'planned arrival',
  plannedDeparture: 'planned departure',
  actualArrival: 'actual arrival',
  actualDeparture: 'actual departure',
};

/** "2. Port of Singapore" → "2. Singapore", and the same for each port of a route. */
const places = (text: string) => text.replace(/(^|, |\d\. )Port of /g, '$1');

function show(field: string, value: Value) {
  if (value === null) return 'none';
  if (field === 'capacityTeu') return value.toLocaleString('en-GB');
  if (typeof value === 'number') return String(value);
  if (/(Arrival|Departure)$/.test(field)) return moment(value);
  if (field === 'status' || field === 'type') return label(value);
  return field === 'port' || field === 'route' ? places(value) : value;
}

/** One line of a change: what it is about, and its value before and after. */
export function describeDetail({ field, call, from, to }: Detail) {
  const what = NAMES[field] ?? label(field);
  return {
    name: call ? `${places(call)}, ${what}` : what,
    from: show(field, from),
    to: show(field, to),
  };
}
