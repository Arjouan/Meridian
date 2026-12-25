// What a dispatcher needs to know now: which ships are late, at sea, in port, and due next.
import { hasRoute, locate, plotCourse, timetable } from './course';
import type { Port, Voyage } from './types';

const HOUR = 3_600_000;

export type Late = {
  id: string;
  voyage: Voyage;
  port: Port;
  /** Recorded: it happened late. Missing: it should have happened and nobody recorded it. */
  kind: 'recorded' | 'missing';
  event: 'arrival' | 'departure';
  planned: number;
  by: number;
};
export type AtSea = {
  id: string;
  voyage: Voyage;
  from: Port;
  to: Port;
  /** Share of this leg's sailing time that has passed, 0 to 1. */
  progress: number;
};
export type Arrival = { id: string; voyage: Voyage; port: Port; due: number };

const parse = (date?: string | null) => (date ? Date.parse(date) : null);

/** The first arrival or departure that should have happened and has not been recorded. */
function missingEvent(voyage: Voyage, now: number): Late | null {
  const calls = voyage.portCalls;
  // Everything before the last recorded event has happened, recorded or not.
  const lastRecorded = calls.reduce(
    (last, call, i) => (call.actualDeparture ? i * 2 + 1 : call.actualArrival ? i * 2 : last),
    -1,
  );
  const late = (i: number, event: Late['event'], planned: number): Late => ({
    id: `${voyage.id}-${event}`,
    voyage,
    port: calls[i].port,
    kind: 'missing',
    event,
    planned,
    by: now - planned,
  });

  for (let i = 0; i < calls.length; i++) {
    const { plannedArrival, plannedDeparture } = calls[i];
    const arrival = parse(plannedArrival);
    const departure = parse(plannedDeparture);
    const isLast = i === calls.length - 1;

    // Arrivals: only while the ship should still be there. Once it was also due to leave, it has
    // most likely moved on without anyone recording the call. The first call is the ship loading.
    if (i > 0 && i * 2 > lastRecorded && arrival !== null && now - arrival >= HOUR) {
      if (isLast || departure === null || now < departure) return late(i, 'arrival', arrival);
    }
    // Departures: when the ship is known to be there, or the voyage is still marked as planned.
    const isThere = lastRecorded === i * 2 || (i === 0 && voyage.status === 'PLANNED');
    if (!isLast && isThere && lastRecorded < i * 2 + 1 && departure !== null && now - departure >= HOUR) {
      return late(i, 'departure', departure);
    }
  }
  return null;
}

/** The last recorded arrival or departure, if it was at least an hour late. */
function recordedDelay(voyage: Voyage): Late | null {
  for (const call of [...voyage.portCalls].reverse()) {
    const event = call.actualDeparture ? 'departure' : call.actualArrival ? 'arrival' : null;
    if (!event) continue;
    const planned = parse(event === 'departure' ? call.plannedDeparture : call.plannedArrival);
    const actual = parse(event === 'departure' ? call.actualDeparture : call.actualArrival);
    if (planned === null || actual === null || actual - planned < HOUR) return null;
    return {
      id: `${voyage.id}-${event}`,
      voyage,
      port: call.port,
      kind: 'recorded',
      event,
      planned,
      by: actual - planned,
    };
  }
  return null;
}

export function operations(voyages: Voyage[], now: number) {
  const late: Late[] = [];
  const atSea: AtSea[] = [];
  const inPort: Voyage[] = [];
  const arrivals: Arrival[] = [];
  /** Active voyages that cannot be followed: fewer than two port calls, or dates missing. */
  const incomplete: Voyage[] = [];

  const active = voyages.filter((v) => v.status === 'PLANNED' || v.status === 'IN_PROGRESS');
  for (const voyage of active) {
    if (!hasRoute(voyage)) {
      incomplete.push(voyage);
      continue;
    }
    const missing = missingEvent(voyage, now);
    const problem = missing ?? recordedDelay(voyage);
    if (problem) late.push(problem);

    const calls = timetable(voyage);
    const next = voyage.portCalls.findIndex(
      (call, i) => i > 0 && !call.actualArrival && (parse(call.plannedArrival) ?? 0) > now,
    );
    if (next > 0) {
      arrivals.push({
        id: voyage.id,
        voyage,
        port: calls[next].port,
        due: calls[next].arrive as number,
      });
    }

    // With an event missing, the timetable no longer says where the ship is.
    if (missing) continue;
    const where = locate(voyage, plotCourse(voyage, String), now);
    if (where.state === 'undated') incomplete.push(voyage);
    if (where.state === 'port') inPort.push(voyage);
    if (where.state === 'sea') {
      const to = calls.findIndex((call) => call.arrive === where.date && call.port === where.port);
      const depart = calls[to - 1].depart as number;
      atSea.push({
        id: voyage.id,
        voyage,
        from: calls[to - 1].port,
        to: where.port,
        progress: (now - depart) / (where.date - depart),
      });
    }
  }

  late.sort((a, b) => b.by - a.by);
  arrivals.sort((a, b) => a.due - b.due);
  return { late, atSea, inPort, arrivals, incomplete };
}
