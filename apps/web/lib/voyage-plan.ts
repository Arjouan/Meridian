// A voyage as someone plans it in the form, and as the API wants it.
import { fromField, place, toField } from './format';
import type { Port, Voyage } from './types';

export type CallDraft = {
  key: string;
  /** Missing until the port call is saved. */
  id?: string;
  portId: string;
  /** What the date fields hold, in UTC. Empty when not known yet. */
  arrive: string;
  depart: string;
  /** Recorded calls keep their place and port: they already happened. */
  recorded: boolean;
};

let count = 0;
export const newCall = (): CallDraft => ({
  key: `new-${++count}`,
  portId: '',
  arrive: '',
  depart: '',
  recorded: false,
});

/** The voyage's port calls, with empty ones up to the two that a voyage needs. */
export function draftCalls(voyage?: Voyage): CallDraft[] {
  const calls: CallDraft[] = (voyage?.portCalls ?? []).map((call) => ({
    key: call.id,
    id: call.id,
    portId: call.port.id,
    arrive: call.plannedArrival ? toField(call.plannedArrival) : '',
    depart: call.plannedDeparture ? toField(call.plannedDeparture) : '',
    recorded: Boolean(call.actualArrival || call.actualDeparture),
  }));
  while (calls.length < 2) calls.push(newCall());
  return calls;
}

export const planBody = (calls: CallDraft[]) =>
  calls.map(({ id, portId, arrive, depart }, i) => ({
    ...(id && { id }),
    portId,
    sequence: i + 1,
    plannedArrival: arrive ? fromField(arrive) : null,
    plannedDeparture: depart ? fromField(depart) : null,
  }));

const times = (calls: CallDraft[]) =>
  calls.flatMap(({ arrive, depart }) => [arrive, depart].filter(Boolean).map((t) => Date.parse(fromField(t))));

/** What must be fixed before the plan can be saved. */
export function planProblem(calls: CallDraft[], ports: Port[]) {
  const nameOf = ({ portId }: CallDraft) => place(ports.find(({ id }) => id === portId)?.name ?? 'this port');
  let previous: { text: string; time: string } | null = null;
  for (const [i, call] of calls.entries()) {
    if (i > 0 && call.portId && call.portId === calls[i - 1].portId) {
      return `Port calls ${i} and ${i + 1} are both ${nameOf(call)}. Change one of them.`;
    }
    for (const [text, time] of [
      [`arrival at ${nameOf(call)}`, call.arrive],
      [`departure from ${nameOf(call)}`, call.depart],
    ]) {
      if (!time) continue;
      // Date fields sort like text: "2026-12-25T09:30".
      if (previous && time < previous.time) return `The ${text} is before the ${previous.text}.`;
      previous = { text, time };
    }
  }
  return null;
}

/** Dates that the map and the overview need. The plan can still be saved without them. */
export function missingDates(calls: CallDraft[]) {
  const isMissing = calls.some(
    ({ arrive, depart }, i) => (i > 0 && !arrive) || (i < calls.length - 1 && !depart),
  );
  return isMissing
    ? 'Some dates are missing. Until they are filled in, the ship cannot be placed on the map.'
    : null;
}

/** Another active voyage of the same ship at the same time. */
export function overlapping(voyages: Voyage[], vesselId: string, calls: CallDraft[], ownId?: string) {
  const planned = times(calls);
  if (!vesselId || planned.length < 2) return null;
  const clash = voyages.find((other) => {
    if (other.id === ownId || other.vessel.id !== vesselId) return false;
    if (other.status === 'COMPLETED' || other.status === 'CANCELLED') return false;
    const busy = other.portCalls
      .flatMap((call) => [
        call.actualArrival ?? call.plannedArrival,
        call.actualDeparture ?? call.plannedDeparture,
      ])
      .flatMap((time) => (time ? [Date.parse(time)] : []));
    return (
      busy.length > 1 &&
      Math.min(...planned) < Math.max(...busy) &&
      Math.max(...planned) > Math.min(...busy)
    );
  });
  return clash ? `${clash.vessel.name} is already on voyage ${clash.reference} during these dates.` : null;
}

/** The reference after the highest one in use: VY000005 gives VY000006. */
export function nextReference(voyages: Voyage[]) {
  const last = voyages
    .flatMap(({ reference }) => reference.match(/^VY(\d+)$/)?.[1] ?? [])
    .sort((a, b) => Number(b) - Number(a))[0];
  return last ? `VY${String(Number(last) + 1).padStart(last.length, '0')}` : '';
}
