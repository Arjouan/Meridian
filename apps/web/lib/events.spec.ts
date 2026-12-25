import { events, expected } from './events';
import type { PortCall, Voyage } from './types';

const at = (day: number) => new Date(Date.UTC(2026, 0, day)).toISOString();
const voyage = (first: Partial<PortCall> = {}, second: Partial<PortCall> = {}) =>
  ({
    portCalls: [
      { id: 'a', port: { name: 'Port of Singapore' }, plannedArrival: at(1), plannedDeparture: at(2), ...first },
      { id: 'b', port: { name: 'Port of Rotterdam' }, plannedArrival: at(20), plannedDeparture: at(21), ...second },
    ],
  }) as Voyage;
const next = (v: Voyage, day: number) => expected(events(v), Date.parse(at(day))).name;

describe('events', () => {
  it('lists arrivals and departures in order, ending with the last arrival', () => {
    expect(events(voyage()).map((event) => event.name)).toEqual([
      'Arrival at Singapore',
      'Departure from Singapore',
      'Arrival at Rotterdam',
    ]);
  });

  it('keeps a recorded departure from the last port, so it can be corrected', () => {
    expect(events(voyage({}, { actualDeparture: at(21) }))).toHaveLength(4);
  });

  it('suggests the event after the last recorded one', () => {
    expect(next(voyage({ actualArrival: at(1) }), 30)).toBe('Departure from Singapore');
    expect(next(voyage({ actualDeparture: at(2) }), 3)).toBe('Arrival at Rotterdam');
  });

  it('suggests what was due when nothing is recorded', () => {
    expect(next(voyage(), 0)).toBe('Arrival at Singapore');
    expect(next(voyage(), 5)).toBe('Departure from Singapore');
    expect(next(voyage(), 20)).toBe('Arrival at Rotterdam');
  });

  it('suggests the last event when everything is recorded', () => {
    expect(next(voyage({}, { actualArrival: at(20) }), 22)).toBe('Arrival at Rotterdam');
  });
});
