// A voyage as a list of arrivals and departures, in the order they happen.
import { place } from './format';
import type { Voyage } from './types';

export type CallEvent = {
  key: string;
  callId: string;
  field: 'actualArrival' | 'actualDeparture';
  /** "Arrival at Rotterdam" */
  name: string;
  planned: string | null;
  actual: string | null;
};

export function events(voyage: Voyage): CallEvent[] {
  return voyage.portCalls.flatMap((call, i) => {
    const port = place(call.port.name);
    const arrival: CallEvent = {
      key: `${call.id}-arrival`,
      callId: call.id,
      field: 'actualArrival',
      name: `Arrival at ${port}`,
      planned: call.plannedArrival,
      actual: call.actualArrival ?? null,
    };
    const departure: CallEvent = {
      key: `${call.id}-departure`,
      callId: call.id,
      field: 'actualDeparture',
      name: `Departure from ${port}`,
      planned: call.plannedDeparture,
      actual: call.actualDeparture ?? null,
    };
    // A voyage ends when the ship reaches its last port.
    const isEnd = i > 0 && i === voyage.portCalls.length - 1;
    return isEnd && !departure.actual ? [arrival] : [arrival, departure];
  });
}

/** The event someone most likely wants to record now. */
export function expected(list: CallEvent[], now: number): CallEvent {
  const lastRecorded = list.reduce((last, event, i) => (event.actual ? i : last), -1);
  if (lastRecorded >= 0) return list[Math.min(lastRecorded + 1, list.length - 1)];
  // Nothing recorded yet: the latest event that should have happened.
  const due = list.filter(({ planned }) => planned && Date.parse(planned) <= now);
  return due[due.length - 1] ?? list[0];
}
