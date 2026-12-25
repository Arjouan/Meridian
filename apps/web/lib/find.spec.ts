import {
  columnKey,
  matches,
  NONE,
  nextSort,
  normalize,
  optionsOf,
  passes,
  readView,
  sortRows,
  writeView,
  type Filter,
} from './find';

type Row = { id: string; status: string; ports: string[]; teu: number | null };
const rows: Row[] = [
  { id: 'Ship 10', status: 'AT_PORT', ports: ['a', 'b'], teu: 900 },
  { id: 'Ship 9', status: 'LAID_UP', ports: [], teu: null },
  { id: 'ship 1', status: 'AT_PORT', ports: ['b'], teu: 20000 },
];
const status: Filter<Row> = { id: 'status', name: 'Status', of: (r) => [[r.status, r.status]] };
const port: Filter<Row> = {
  id: 'port',
  name: 'Port',
  of: (r) => r.ports.map((p) => [p, `Port ${p}`]),
};
const columns = [
  { name: 'Name', sort: (r: Row) => r.id },
  { name: 'Capacity (TEU)', sort: (r: Row) => r.teu },
  { name: 'Position' },
];
const ids = (list: Row[]) => list.map((r) => r.id);

describe('search', () => {
  it.each([
    ['csqu 305438-3', true],
    ['3054', true],
    ['oscar csqu', true],
    ['MÆRSK', true],
    ['le hâvre', true],
    ['', true],
    ['  - ', true],
    ['csqu rotterdam', false],
  ])('%p → %p', (typed, expected) => {
    expect(matches(normalize('CSQU3054383 MSC Oscar, Emma Maersk Le Havre'), typed)).toBe(expected);
  });
});

describe('filters', () => {
  it('combines them, and finds rows with several values or none', () => {
    const found = (chosen: Record<string, string>) =>
      ids(rows.filter((r) => passes(r, [status, port], chosen)));
    expect(found({})).toHaveLength(3);
    expect(found({ port: 'b' })).toEqual(['Ship 10', 'ship 1']);
    expect(found({ status: 'AT_PORT', port: 'a' })).toEqual(['Ship 10']);
    expect(found({ port: NONE })).toEqual(['Ship 9']);
  });

  it('offers what is in the list, and keeps a choice that is no longer there', () => {
    expect(optionsOf(rows, port)).toEqual([
      ['a', 'Port a'],
      ['b', 'Port b'],
      [NONE, 'No port'],
    ]);
    expect(optionsOf(rows, status, 'IN_SERVICE')).toContainEqual(['IN_SERVICE', 'In service']);
    expect(optionsOf(rows, port, 'gone')).toContainEqual(['gone', 'No longer listed']);
  });
});

describe('sorting', () => {
  it('orders numbers as numbers, and leaves missing values last both ways', () => {
    expect(ids(sortRows(rows, columns, 'name'))).toEqual(['ship 1', 'Ship 9', 'Ship 10']);
    expect(ids(sortRows(rows, columns, 'capacity-teu'))).toEqual(['Ship 10', 'ship 1', 'Ship 9']);
    expect(ids(sortRows(rows, columns, '-capacity-teu'))).toEqual(['ship 1', 'Ship 10', 'Ship 9']);
    expect(ids(rows)).toEqual(['Ship 10', 'Ship 9', 'ship 1']);
  });

  it('turns around on the second click', () => {
    expect(nextSort('name', 'type')).toBe('type');
    expect(nextSort('type', 'type')).toBe('-type');
    expect(nextSort('-type', 'type')).toBe('type');
  });
});

describe('the address', () => {
  const read = (search: string) => readView(search, [status, port], columns, 'name');

  it('gives back the same view', () => {
    const view = { q: 'le havre & co', filters: { status: 'AT_PORT' }, sort: '-capacity-teu' };
    expect(read(writeView(view, 'name'))).toEqual(view);
    expect(columnKey('Capacity (TEU)')).toBe('capacity-teu');
  });

  it('stays clean by default, and ignores what it does not know', () => {
    expect(writeView(read(''), 'name')).toBe('');
    expect(read('sort=position&owner=x')).toEqual({ q: '', filters: {}, sort: 'name' });
    expect(read('sort=-nothing').sort).toBe('name');
  });
});
