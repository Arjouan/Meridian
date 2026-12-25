import * as sample from '../../../prisma/sample-data';

// The sample data in the shape the API returns it: linked records included, lists in the API's order.
const vessels = sample.vessels.map((v) => ({ id: v.imo, ...v }));
const ports = sample.ports.map((p) => ({ id: p.locode, ...p }));
const port = (locode: string | null) => ports.find((p) => p.locode === locode) ?? null;
const vessel = (imo: string | null) => vessels.find((v) => v.imo === imo) ?? null;

const by =
  <K extends string>(key: K) =>
  (a: Record<K, string>, b: Record<K, string>) =>
    a[key].localeCompare(b[key]);

export const demoData = {
  vessels: [...vessels].sort(by('name')),
  ports: [...ports].sort(by('name')),
  containers: sample.containers
    .map((c) => ({
      id: c.isoNumber,
      ...c,
      vessel: vessel(c.vesselImo),
      currentPort: port(c.portLocode),
    }))
    .sort(by('isoNumber')),
  voyages: sample.voyages.map((v) => ({
    id: v.reference,
    ...v,
    vessel: vessel(v.vesselImo),
    portCalls: v.portCalls.map((pc) => ({ id: `${v.reference}-${pc.sequence}`, ...pc, port: port(pc.portLocode) })),
  })),
};
