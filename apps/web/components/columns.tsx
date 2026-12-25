// The columns of each kind of record, shared by the list pages and the detail pages.
import Link from 'next/link';
import { day, label, place, position } from '@/lib/format';
import type { Container, Port, Vessel, Voyage } from '@/lib/types';
import { Status, type Column } from './Register';

export const VesselLink = ({ vessel }: { vessel: Vessel | null }) =>
  vessel ? <Link href={`/vessels/${vessel.id}`}>{vessel.name}</Link> : '—';
export const PortLink = ({ port }: { port: Port | null }) =>
  port ? <Link href={`/ports/${port.id}`}>{place(port.name)}</Link> : '—';

export const vesselColumns: Column<Vessel>[] = [
  { name: 'Name', value: (v) => <VesselLink vessel={v} />, sort: (v) => v.name },
  {
    name: 'IMO',
    value: (v) => v.imo,
    code: true,
    sort: (v) => v.imo,
    order: ['lowest first', 'highest first'],
  },
  { name: 'Type', value: (v) => label(v.type), sort: (v) => label(v.type) },
  {
    name: 'Capacity (TEU)',
    value: (v) => v.capacityTeu?.toLocaleString('en-GB') ?? '—',
    code: true,
    sort: (v) => v.capacityTeu,
    order: ['smallest first', 'largest first'],
  },
  { name: 'Flag', value: (v) => v.flag ?? '—', sort: (v) => v.flag },
  {
    name: 'Status',
    value: (v) => <Status value={v.status} text={label(v.status)} />,
    sort: (v) => label(v.status),
  },
];

export const portColumns: Column<Port>[] = [
  { name: 'Name', value: (p) => <PortLink port={p} />, sort: (p) => place(p.name) },
  { name: 'LOCODE', value: (p) => p.locode, code: true, sort: (p) => p.locode },
  { name: 'Country', value: (p) => p.country, sort: (p) => p.country },
  { name: 'Position', value: (p) => position(p.latitude, p.longitude), code: true },
];

export const containerColumns: Column<Container>[] = [
  {
    name: 'ISO number',
    value: (c) => <Link href={`/containers/${c.id}`}>{c.isoNumber}</Link>,
    code: true,
    sort: (c) => c.isoNumber,
  },
  { name: 'Type', value: (c) => label(c.type), sort: (c) => label(c.type) },
  { name: 'Owner', value: (c) => c.ownerCode ?? '—', code: true, sort: (c) => c.ownerCode },
  {
    name: 'Status',
    value: (c) => <Status value={c.status} text={label(c.status)} />,
    sort: (c) => label(c.status),
  },
  { name: 'Vessel', value: (c) => <VesselLink vessel={c.vessel} />, sort: (c) => c.vessel?.name },
  {
    name: 'Port',
    value: (c) => <PortLink port={c.currentPort} />,
    sort: (c) => c.currentPort && place(c.currentPort.name),
  },
];

export const voyageColumns: Column<Voyage>[] = [
  {
    name: 'Reference',
    value: (v) => <Link href={`/voyages/${v.id}`}>{v.reference}</Link>,
    code: true,
    sort: (v) => v.reference,
  },
  { name: 'Vessel', value: (v) => <VesselLink vessel={v.vessel} />, sort: (v) => v.vessel.name },
  {
    name: 'Port calls',
    value: (v) => v.portCalls.map((call) => place(call.port.name)).join(' → ') || '—',
  },
  {
    name: 'Departs',
    value: (v) => day(v.portCalls[0]?.plannedDeparture),
    code: true,
    sort: (v) => v.portCalls[0]?.plannedDeparture,
    order: ['earliest first', 'latest first'],
  },
  {
    name: 'Arrives',
    value: (v) => day(v.portCalls[v.portCalls.length - 1]?.plannedArrival),
    code: true,
    sort: (v) => v.portCalls[v.portCalls.length - 1]?.plannedArrival,
    order: ['earliest first', 'latest first'],
  },
  {
    name: 'Status',
    value: (v) => <Status value={v.status} text={label(v.status)} />,
    sort: (v) => label(v.status),
  },
];

/** The same columns without some of them, for a page that already gives that information. */
export const without = <T,>(columns: Column<T>[], ...names: string[]) =>
  columns.filter((column) => !names.includes(column.name));
