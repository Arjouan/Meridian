import { Prisma, RecordKind } from '@prisma/client';

type Value = string | number | null;

/** One line of a change, for example the status going from "IN_YARD" to "IN_TRANSIT". */
export type Detail = {
  field: string;
  /** The port call a time belongs to, as the voyage page writes it: "2. Rotterdam". */
  call?: string;
  from: Value;
  to: Value;
};

type Entry = {
  field: string;
  call?: string;
  value: Value;
  /** What to compare when the value is a name, because two ships can have the same one. */
  id?: string | null;
};
/** What a record holds at one moment, in words that still make sense after its links are gone. */
export type Snapshot = { name: string; entries: Map<string, Entry> };

const take = (name: string, values: Record<string, Value>, more: [string, Entry][] = []) => ({
  name,
  entries: new Map([
    ...Object.entries(values).map(([field, value]): [string, Entry] => [field, { field, value }]),
    ...more,
  ]),
});
const link = (field: string, target: { id: string; name: string } | null): [string, Entry] => [
  field,
  { field, value: target?.name ?? null, id: target?.id ?? null },
];

/** Reads a record as it is inside the transaction. Null when it does not exist. */
export const readSnapshot: Record<
  RecordKind,
  (tx: Prisma.TransactionClient, id: string) => Promise<Snapshot | null>
> = {
  async VESSEL(tx, id) {
    const vessel = await tx.vessel.findUnique({ where: { id } });
    if (!vessel) return null;
    const { name, imo, type, capacityTeu, flag, status } = vessel;
    return take(name, { name, imo, type, capacityTeu, flag, status });
  },

  async PORT(tx, id) {
    const port = await tx.port.findUnique({ where: { id } });
    if (!port) return null;
    const { name, locode, country, latitude, longitude } = port;
    return take(name, { name, locode, country, latitude, longitude });
  },

  async CONTAINER(tx, id) {
    const container = await tx.container.findUnique({
      where: { id },
      include: { vessel: true, currentPort: true },
    });
    if (!container) return null;
    const { isoNumber, type, ownerCode, status, vessel, currentPort } = container;
    return take(isoNumber, { isoNumber, type, ownerCode, status }, [
      link('vessel', vessel),
      link('port', currentPort),
    ]);
  },

  async VOYAGE(tx, id) {
    const voyage = await tx.voyage.findUnique({
      where: { id },
      include: {
        vessel: true,
        portCalls: { orderBy: { sequence: 'asc' }, include: { port: true } },
      },
    });
    if (!voyage) return null;
    const { reference, status, vessel, portCalls } = voyage;
    const times = portCalls.flatMap((call) =>
      (['plannedArrival', 'plannedDeparture', 'actualArrival', 'actualDeparture'] as const).map(
        (field): [string, Entry] => [
          `${call.id} ${field}`,
          {
            field,
            call: `${call.sequence}. ${call.port.name}`,
            value: call[field]?.toISOString() ?? null,
          },
        ],
      ),
    );
    const route: Entry = {
      field: 'route',
      value: portCalls.map(({ port }) => port.name).join(', ') || null,
      id: portCalls.map(({ portId }) => portId).join(),
    };
    return take(reference, { reference, status }, [
      link('vessel', vessel),
      ['route', route],
      ...times,
    ]);
  },
};

/** What is different between two moments. Before a record is added, and after it is deleted: null. */
export function compare(before: Snapshot | null, after: Snapshot | null): Detail[] {
  const keys = new Set([...(before?.entries.keys() ?? []), ...(after?.entries.keys() ?? [])]);
  return [...keys].flatMap((key) => {
    const old = before?.entries.get(key);
    const now = after?.entries.get(key);
    const { field, call } = (now ?? old) as Entry;
    const from = old?.value ?? null;
    const to = now?.value ?? null;
    const same = from === to && (old?.id ?? null) === (now?.id ?? null);
    return same ? [] : [{ field, ...(call && { call }), from, to }];
  });
}
