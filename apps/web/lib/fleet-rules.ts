import type { VesselStatus, VesselType } from '@app/shared';

export const VESSEL_TYPES: VesselType[] = ['CONTAINER_SHIP', 'BULK_CARRIER', 'TANKER', 'GENERAL_CARGO', 'OTHER'];
export const VESSEL_STATUSES: VesselStatus[] = ['IN_SERVICE', 'AT_PORT', 'UNDER_MAINTENANCE', 'LAID_UP'];

/** "IMO 9703291" → "9703291" */
export const cleanImo = (typed: string) => typed.replace(/\D/g, '');

/** A likely typing mistake: the last digit of an IMO number is worked out from the others. */
export function imoWarning(imo: string) {
  if (!/^\d{7}$/.test(imo)) return null;
  const expected = [...imo.slice(0, 6)].reduce((sum, digit, i) => sum + Number(digit) * (7 - i), 0) % 10;
  if (Number(imo[6]) === expected) return null;
  return `Check the number: ${imo.slice(0, 6)} normally ends in ${expected}, not ${imo[6]}.`;
}

export const isLocode = (code: string) => /^[A-Z]{2}[A-Z2-9]{3}$/.test(code);

/**
 * Reads a latitude or longitude the way people write it: 51.95, -33,9, 51°57′ N or 51 57 0 N.
 * Gives null when it makes no sense.
 */
export function parseAngle(typed: string, kind: 'latitude' | 'longitude') {
  const [positive, negative, max] = kind === 'latitude' ? ['N', 'S', 90] : ['E', 'W', 180];
  let text = typed.trim().toUpperCase().replace(/,/g, '.').replace(/[−–]/g, '-');

  const side = text.match(/[A-Z]$/)?.[0];
  if (side && side !== positive && side !== negative) return null;
  if (side) text = text.slice(0, -1).trim();
  const minus = text.startsWith('-');
  if (minus && side) return null;
  if (minus) text = text.slice(1).trim();

  const parts = text.match(/^(\d+(?:\.\d+)?)(?:[°º\s]+(\d+(?:\.\d+)?))?(?:['′’\s]+(\d+(?:\.\d+)?))?[°º'′’"″”\s]*$/);
  if (!parts) return null;
  const [degrees, minutes, seconds] = parts.slice(1).map((part) => Number(part ?? 0));
  if (minutes >= 60 || seconds >= 60) return null;
  const angle = degrees + minutes / 60 + seconds / 3600;
  if (angle > max) return null;
  const rounded = Math.round(angle * 1e6) / 1e6;
  return (minus || side === negative) && rounded !== 0 ? -rounded : rounded;
}

/** "2 voyages and 1 container", or null when nothing uses the record. */
export function describeUse(voyages: number, containers: number) {
  const count = (n: number, noun: string) => (n > 0 ? [`${n} ${noun}${n === 1 ? '' : 's'}`] : []);
  return [...count(voyages, 'voyage'), ...count(containers, 'container')].join(' and ') || null;
}
