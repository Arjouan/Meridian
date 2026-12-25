import { operations } from './operations';
import type { PortCall, Voyage } from './types';

const port = (locode: string, longitude: number) => ({
  id: locode,
  locode,
  name: locode,
  country: 'XX',
  latitude: 10,
  longitude,
});
const [A, B, C] = [port('AAAAA', 0), port('BBBBB', 20), port('CCCCC', 40)];
const at = (day: number, hour = 0) => new Date(Date.UTC(2026, 0, day, hour)).toISOString();
const time = (day: number, hour = 0) => Date.UTC(2026, 0, day, hour);

/** A to B to C: in A on the 1st and 2nd, in B on the 10th and 11th, in C from the 20th. */
function voyage(status: Voyage['status'], actual: Partial<PortCall>[] = []): Voyage {
  const calls = [
    { port: A, plannedArrival: at(1), plannedDeparture: at(2) },
    { port: B, plannedArrival: at(10), plannedDeparture: at(11) },
    { port: C, plannedArrival: at(20), plannedDeparture: at(21) },
  ];
  return {
    id: 'v',
    reference: 'V1',
    status,
    vessel: { id: 's', imo: '1', name: 'Ship', type: 'CONTAINER_SHIP', status: 'IN_SERVICE' },
    portCalls: calls.map((call, i) => ({ id: String(i), sequence: i + 1, ...call, ...actual[i] })),
  };
}

describe('operations', () => {
  it('shows a ship between two ports as at sea, with its next arrival', () => {
    const { late, atSea, inPort, arrivals } = operations([voyage('IN_PROGRESS')], time(6));
    expect(late).toEqual([]);
    expect(inPort).toEqual([]);
    expect(atSea).toMatchObject([{ from: A, to: B, progress: 0.5 }]);
    expect(arrivals).toMatchObject([{ port: B, due: time(10) }]);
  });

  it('ignores finished and cancelled voyages', () => {
    const result = operations([voyage('COMPLETED'), voyage('CANCELLED')], time(6));
    expect(result).toEqual({ late: [], atSea: [], inPort: [], arrivals: [], incomplete: [] });
  });

  it('lists active voyages it cannot follow instead of hiding them', () => {
    const undated = voyage('IN_PROGRESS', [{}, {}, { plannedArrival: null }]);
    const short = { ...voyage('PLANNED'), portCalls: [] };
    expect(operations([undated, short], time(6)).incomplete).toEqual([undated, short]);
  });

  it('reports a late departure once it is recorded, and keeps the ship at sea', () => {
    const { late, atSea } = operations(
      [voyage('IN_PROGRESS', [{ actualArrival: at(1), actualDeparture: at(2, 6) }])],
      time(6),
    );
    expect(late).toMatchObject([{ kind: 'recorded', event: 'departure', port: A, by: 6 * 3_600_000 }]);
    expect(atSea).toHaveLength(1);
  });

  it('stops reporting a delay after a later event was on time', () => {
    const actual = [{ actualDeparture: at(2, 6) }, { actualArrival: at(10) }];
    expect(operations([voyage('IN_PROGRESS', actual)], time(10, 12)).late).toEqual([]);
  });

  it('reports an arrival that nobody recorded, and does not claim the ship is in port', () => {
    const { late, inPort, atSea } = operations([voyage('IN_PROGRESS')], time(10, 5));
    expect(late).toMatchObject([{ kind: 'missing', event: 'arrival', port: B, by: 5 * 3_600_000 }]);
    expect(inPort).toEqual([]);
    expect(atSea).toEqual([]);
  });

  it('assumes an unrecorded stop happened once the ship was due to leave it', () => {
    const { late, atSea } = operations([voyage('IN_PROGRESS')], time(15));
    expect(late).toEqual([]);
    expect(atSea).toMatchObject([{ from: B, to: C }]);
  });

  it('keeps reporting a missing final arrival', () => {
    expect(operations([voyage('IN_PROGRESS')], time(30)).late).toMatchObject([
      { kind: 'missing', event: 'arrival', port: C },
    ]);
  });

  it('reports a ship known to be in port that has not left on time', () => {
    const actual = [{ actualDeparture: at(2) }, { actualArrival: at(10) }];
    const { late, atSea } = operations([voyage('IN_PROGRESS', actual)], time(12));
    expect(late).toMatchObject([{ kind: 'missing', event: 'departure', port: B }]);
    expect(atSea).toEqual([]);
  });

  it('reports a voyage still marked as planned after its departure time', () => {
    const { late, atSea } = operations([voyage('PLANNED')], time(3));
    expect(late).toMatchObject([{ kind: 'missing', event: 'departure', port: A }]);
    expect(atSea).toEqual([]);
  });

  it('allows an hour before calling anything late', () => {
    expect(operations([voyage('PLANNED')], time(2, 0) + 59 * 60_000).late).toEqual([]);
  });

  it('puts the soonest arrival and the longest delay first', () => {
    const soon = { ...voyage('IN_PROGRESS'), id: 'soon' };
    const later = { ...voyage('IN_PROGRESS', [{}, { plannedArrival: at(9) }]), id: 'later' };
    expect(operations([soon, later], time(6)).arrivals.map((a) => a.id)).toEqual(['later', 'soon']);
    expect(operations([soon, later], time(10, 5)).late.map((l) => l.voyage.id)).toEqual(['later', 'soon']);
  });
});
