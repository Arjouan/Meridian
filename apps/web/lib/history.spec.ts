import { describeDetail } from './history';

describe('describeDetail()', () => {
  it.each([
    [{ field: 'status', from: 'IN_YARD', to: 'IN_TRANSIT' }, 'Status', 'In yard', 'In transit'],
    [{ field: 'type', from: 'DRY_40', to: 'TANK' }, 'Type', 'Dry, 40 ft', 'Tank'],
    [{ field: 'port', from: 'Port of Rotterdam', to: null }, 'Port', 'Rotterdam', 'none'],
    [
      { field: 'route', from: 'Port of Singapore, Rotterdam', to: 'Singapore, Port of Le Havre' },
      'Route',
      'Singapore, Rotterdam',
      'Singapore, Le Havre',
    ],
    [
      {
        field: 'actualArrival',
        call: '2. Port of Rotterdam',
        from: null,
        to: '2026-12-25T09:30:00.000Z',
      },
      '2. Rotterdam, actual arrival',
      'none',
      '25 Dec 2026, 09:30',
    ],
    [{ field: 'capacityTeu', from: 0, to: 23992 }, 'Capacity (TEU)', '0', '23,992'],
    [{ field: 'latitude', from: 51.95, to: -33.9 }, 'Latitude', '51.95', '-33.9'],
    // A name is what someone typed, so it stays as it is.
    [{ field: 'name', from: 'Port of Ghent', to: 'Ghent' }, 'Name', 'Port of Ghent', 'Ghent'],
  ])('%j', (detail, name, from, to) => {
    expect(describeDetail(detail)).toEqual({ name, from, to });
  });
});
