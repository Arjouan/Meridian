import type { Port, Voyage } from './types';
import { draftCalls, missingDates, nextReference, overlapping, planBody, planProblem, type CallDraft } from './voyage-plan';

const ports = [
  { id: 's', name: 'Port of Singapore' },
  { id: 'r', name: 'Port of Rotterdam' },
] as Port[];
const call = (portId: string, arrive = '', depart = '', more = {}): CallDraft => ({
  key: portId + arrive,
  portId,
  arrive,
  depart,
  recorded: false,
  ...more,
});
const saved = {
  id: 'v',
  reference: 'VY000009',
  status: 'IN_PROGRESS',
  vessel: { id: 'ship', name: 'Ever Given' },
  portCalls: [
    { id: 'a', port: ports[0], plannedArrival: null, plannedDeparture: '2026-01-02T06:00:00.000Z', actualDeparture: '2026-01-02T07:00:00.000Z' },
    { id: 'b', port: ports[1], plannedArrival: '2026-01-20T06:00:00.000Z', plannedDeparture: null },
  ],
} as unknown as Voyage;

describe('voyage plan', () => {
  it('starts a new voyage with two empty port calls', () => {
    expect(draftCalls().map((c) => c.portId)).toEqual(['', '']);
  });

  it('sends a saved voyage back unchanged, in UTC, with its ids', () => {
    expect(planBody(draftCalls(saved))).toEqual([
      { id: 'a', portId: 's', sequence: 1, plannedArrival: null, plannedDeparture: '2026-01-02T06:00:00Z' },
      { id: 'b', portId: 'r', sequence: 2, plannedArrival: '2026-01-20T06:00:00Z', plannedDeparture: null },
    ]);
    expect(draftCalls(saved).map((c) => c.recorded)).toEqual([true, false]);
  });

  it('finds times out of order and the same port twice in a row', () => {
    const start = call('s', '', '2026-01-02T06:00');
    expect(planProblem([start, call('r', '2026-01-20T06:00')], ports)).toBeNull();
    expect(planProblem([start, call('r', '2026-01-01T06:00')], ports)).toBe(
      'The arrival at Rotterdam is before the departure from Singapore.',
    );
    expect(planProblem([start, call('s')], ports)).toMatch(/both Singapore/);
  });

  it('asks only for the dates the map needs', () => {
    expect(missingDates([call('s', '', '2026-01-02T06:00'), call('r', '2026-01-20T06:00')])).toBeNull();
    expect(missingDates([call('s'), call('r', '2026-01-20T06:00')])).toMatch(/missing/);
  });

  it('warns when the ship is already on another voyage', () => {
    const during = [call('s', '', '2026-01-10T06:00'), call('r', '2026-01-25T06:00')];
    const after = [call('s', '', '2026-01-21T06:00'), call('r', '2026-01-25T06:00')];
    expect(overlapping([saved], 'ship', during)).toMatch(/Ever Given is already on voyage VY000009/);
    expect(overlapping([saved], 'ship', after)).toBeNull();
    expect(overlapping([saved], 'other', during)).toBeNull();
    expect(overlapping([saved], 'ship', during, 'v')).toBeNull();
    expect(overlapping([{ ...saved, status: 'CANCELLED' }], 'ship', during)).toBeNull();
  });

  it('suggests the next reference', () => {
    expect(nextReference([saved, { ...saved, reference: 'MSC-14' }])).toBe('VY000010');
    expect(nextReference([])).toBe('');
  });
});
