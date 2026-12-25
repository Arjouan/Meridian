import type { ContainerStatus, ContainerType } from '@app/shared';

export const TYPES: ContainerType[] = ['DRY_20', 'DRY_40', 'HIGH_CUBE_40', 'REEFER_40', 'TANK', 'OPEN_TOP'];
export const STATUSES: ContainerStatus[] = [
  'EMPTY',
  'LOADED',
  'IN_YARD',
  'IN_TRANSIT',
  'DISCHARGED',
  'DELIVERED',
];

/** Container numbers are painted as "MSCU 704531 2", so spaces and dashes are fine when typing. */
export const cleanNumber = (typed: string) => typed.toUpperCase().replace(/[^A-Z0-9]/g, '');

export const isNumber = (number: string) => /^[A-Z]{3}[UJZ]\d{7}$/.test(number);

/** The last digit of a container number, worked out from the rest (ISO 6346). */
export function checkDigit(number: string) {
  const total = [...number.slice(0, 10)].reduce((sum, char, i) => {
    const place = char.charCodeAt(0) - 65;
    // A is 10, B is 12, and so on: the multiples of 11 are skipped.
    const value = place < 0 ? Number(char) : 10 + place + Math.floor((place + 9) / 10);
    return sum + value * 2 ** i;
  }, 0);
  return (total % 11) % 10;
}

/** A likely typing mistake. Only a warning: some real containers carry a wrong check digit. */
export function numberWarning(number: string) {
  if (!isNumber(number) || Number(number[10]) === checkDigit(number)) return null;
  return `Check the number: ${number.slice(0, 10)} normally ends in ${checkDigit(number)}, not ${number[10]}.`;
}

/** A status that does not fit the vessel or port. Only a warning: the person on site knows best. */
export function placeWarning(status: ContainerStatus, vesselId: string, portId: string) {
  if (status === 'IN_TRANSIT' && !vesselId) return 'In transit, but no vessel is chosen.';
  if (status === 'IN_YARD' && !portId) return 'In a yard, but no port is chosen.';
  if (['IN_YARD', 'DISCHARGED', 'DELIVERED'].includes(status) && vesselId) {
    return 'This status normally means the container is off the ship. Choose "No vessel" if it is.';
  }
  return null;
}

/** The fields that differ, so saving never overwrites what someone else changed meanwhile. */
export function changed<T extends object>(before: T, after: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(after).filter(([key, value]) => before[key as keyof T] !== value),
  ) as Partial<T>;
}
