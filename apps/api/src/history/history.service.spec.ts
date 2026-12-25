import { ConflictException } from '@nestjs/common';
import { user } from './history.fake';
import { HistoryService } from './history.service';
import { compare, type Snapshot } from './snapshot';

const snapshot = (entries: [string, string | number | null, string?][]): Snapshot => ({
  name: 'X',
  entries: new Map(entries.map(([field, value, id]) => [field, { field, value, id }])),
});

describe('compare()', () => {
  it('keeps only what is different', () => {
    const before = snapshot([
      ['status', 'IN_YARD'],
      ['port', 'Rotterdam', 'p1'],
      ['type', 'TANK'],
    ]);
    const after = snapshot([
      ['status', 'IN_TRANSIT'],
      ['port', null],
      ['type', 'TANK'],
    ]);
    expect(compare(before, after)).toEqual([
      { field: 'status', from: 'IN_YARD', to: 'IN_TRANSIT' },
      { field: 'port', from: 'Rotterdam', to: null },
    ]);
  });

  it('notices another ship with the same name', () => {
    expect(
      compare(snapshot([['vessel', 'Aurora', 'v1']]), snapshot([['vessel', 'Aurora', 'v2']])),
    ).toEqual([{ field: 'vessel', from: 'Aurora', to: 'Aurora' }]);
  });

  it('gives everything a deleted record held, without its empty fields', () => {
    expect(
      compare(
        snapshot([
          ['name', 'Aurora'],
          ['flag', null],
        ]),
        null,
      ),
    ).toEqual([{ field: 'name', from: 'Aurora', to: null }]);
  });
});

describe('HistoryService', () => {
  const vessel = {
    id: 'v1',
    name: 'Aurora',
    imo: '1',
    type: 'TANKER',
    capacityTeu: 5,
    flag: null,
    status: 'LAID_UP',
  };
  const prisma = {
    $transaction: (run: (tx: unknown) => unknown): unknown => run(prisma),
    $queryRaw: jest.fn(),
    vessel: { findUnique: jest.fn() },
    change: { create: jest.fn() },
  };
  const history = new HistoryService(prisma as any);
  const saved = () => prisma.change.create.mock.calls[0]?.[0].data;

  beforeEach(() => jest.clearAllMocks());

  it('records who changed what', async () => {
    prisma.vessel.findUnique
      .mockResolvedValueOnce(vessel)
      .mockResolvedValueOnce({ ...vessel, flag: 'PA' });
    await expect(history.change(user, 'VESSEL', 'v1', async () => 'done')).resolves.toBe('done');
    expect(saved()).toMatchObject({
      kind: 'VESSEL',
      recordId: 'v1',
      recordName: 'Aurora',
      action: 'CHANGED',
      userId: 'u1',
      userName: 'Nina Field',
      details: [{ field: 'flag', from: null, to: 'PA' }],
    });
  });

  it('records nothing when nothing became different', async () => {
    prisma.vessel.findUnique.mockResolvedValue(vessel);
    await history.change(user, 'VESSEL', 'v1', async () => null);
    expect(saved()).toBeUndefined();
  });

  it('records a deletion under the last name', async () => {
    prisma.vessel.findUnique.mockResolvedValueOnce(vessel).mockResolvedValueOnce(null);
    await history.change(user, 'VESSEL', 'v1', async () => null);
    expect(saved()).toMatchObject({ action: 'DELETED', recordName: 'Aurora' });
  });

  it('does not touch a record that has just been deleted', async () => {
    prisma.vessel.findUnique.mockResolvedValue(null);
    const edit = jest.fn();
    await expect(history.change(user, 'VESSEL', 'v1', edit)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(edit).not.toHaveBeenCalled();
  });
});
