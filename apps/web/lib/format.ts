import type { Whereabouts } from './course';

const TYPES: Record<string, string> = {
  DRY_20: 'Dry, 20 ft',
  DRY_40: 'Dry, 40 ft',
  HIGH_CUBE_40: 'High cube, 40 ft',
  REEFER_40: 'Reefer, 40 ft',
};

/** "IN_TRANSIT" → "In transit" */
export function label(value: string) {
  const words = value.replace(/_/g, ' ').toLowerCase();
  return TYPES[value] ?? words.charAt(0).toUpperCase() + words.slice(1);
}

/** "Port of Rotterdam" → "Rotterdam" */
export const place = (name: string) => name.replace(/^Port of /, '');

const countries = new Intl.DisplayNames(['en'], { type: 'region' });
/** "NL" → "Netherlands" */
export function country(code?: string | null) {
  try {
    return code && countries.of(code);
  } catch {
    return code; // Not a country code.
  }
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
export const day = (value: string | number | null | undefined) =>
  value == null ? '—' : dateFormat.format(new Date(value)).replace('Sept ', 'Sep ');

/** 51.95 → 51°57′ N, the way charts write positions. */
function angle(value: number, positive: string, negative: string) {
  const minutes = Math.round(Math.abs(value) * 60);
  const rest = String(minutes % 60).padStart(2, '0');
  return `${Math.floor(minutes / 60)}°${rest}′ ${value < 0 ? negative : positive}`;
}
export const position = (latitude: number, longitude: number) =>
  `${angle(latitude, 'N', 'S')}, ${angle(longitude, 'E', 'W')}`;

const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
/** Date and time, always in UTC: ports and ships are in different time zones. */
export const moment = (value: string | number | null | undefined) =>
  value == null ? '—' : `${day(value)}, ${clock.format(new Date(value))}`;

/** What a date and time field holds: "2026-12-25T09:30". Always UTC in this app. */
export const toField = (time: string | number) => new Date(time).toISOString().slice(0, 16);
export const fromField = (field: string) => `${field}:00Z`;

const HOUR = 3_600_000;
/** "9 h", or "5 days" from two days up. Rounded down, so nothing looks later than it is. */
export function duration(ms: number) {
  const hours = Math.floor(ms / HOUR);
  if (hours < 1) return 'under 1 h';
  return hours < 48 ? `${hours} h` : `${Math.floor(hours / 24)} days`;
}

/** How far an actual date is from the planned one. */
export function delay(planned?: string | null, actual?: string | null) {
  if (!planned || !actual) return null;
  const by = Date.parse(actual) - Date.parse(planned);
  if (Math.abs(by) < HOUR) return 'On time';
  return `${duration(Math.abs(by))} ${by > 0 ? 'late' : 'early'}`;
}

/** One line on where a ship is. */
export function describe(where: Whereabouts) {
  switch (where.state) {
    case 'sea':
      return `At sea, due in ${place(where.port.name)} ${day(where.date)}`;
    case 'port':
      return `In port at ${place(where.port.name)}`;
    case 'waiting':
      return `Leaves ${place(where.port.name)} ${day(where.date)}`;
    case 'arrived':
      return `Arrived in ${place(where.port.name)} ${day(where.date)}`;
    case 'undated':
      return 'Dates missing, so not placed on the map';
  }
}
