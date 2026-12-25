import { containerColumns, VesselLink, voyageColumns, without } from '@/components/columns';
import { DeletedRecord } from '@/components/DeletedRecord';
import { DetailPage, Related } from '@/components/DetailPage';
import { PortActions } from '@/components/PortForms';
import { RouteChart } from '@/components/RouteChart';
import { demoParams, getList, getOne, permissions } from '@/lib/read';
import { describeUse } from '@/lib/fleet-rules';
import { label, moment, place, position } from '@/lib/format';
import type { Container, Port, Voyage } from '@/lib/types';

type Props = { params: { id: string } };
export const generateStaticParams = demoParams('ports');
export async function generateMetadata({ params }: Props) {
  const { item } = await getOne<Port>('ports', params.id);
  return { title: `${item ? place(item.name) : 'Port'} | Meridian` };
}

export default async function PortPage({ params }: Props) {
  const [{ item: port, error }, voyages, containers] = await Promise.all([
    getOne<Port>('ports', params.id),
    getList<Voyage>('voyages'),
    getList<Container>('containers'),
  ]);
  if (error) return <DetailPage resource="ports" title="Port" error={error} />;
  if (!port) return <DeletedRecord resource="ports" id={params.id} />;
  const can = await permissions();

  const containersHere = containers.items.filter((c) => c.currentPort?.id === port.id);
  const usedBy = describeUse(
    voyages.items.filter((v) => v.portCalls.some((call) => call.port.id === port.id)).length,
    containersHere.length,
  );
  // Each time a ship calls here, latest first.
  const calls = voyages.items
    .flatMap((voyage) =>
      voyage.portCalls
        .filter((call) => call.port.id === port.id)
        .map((call) => ({
          id: call.id,
          voyage,
          arrival: call.actualArrival ?? call.plannedArrival,
          departure: call.actualDeparture ?? call.plannedDeparture,
        })),
    )
    .sort((a, b) => (b.arrival ?? b.departure ?? '').localeCompare(a.arrival ?? a.departure ?? ''));
  return (
    <DetailPage
      resource="ports"
      id={port.id}
      title={place(port.name)}
      facts={[
        ['LOCODE', port.locode],
        ['Country', port.country],
        ['Position', position(port.latitude, port.longitude)],
      ]}
      chart={<RouteChart port={port} />}
    >
      {can.edit && <PortActions canDelete={can.delete} port={port} usedBy={usedBy} />}
      <Related
        title="Vessel calls (UTC)"
        items={calls}
        error={voyages.error}
        columns={[
          { name: 'Vessel', value: ({ voyage }) => <VesselLink vessel={voyage.vessel} /> },
          { name: 'Voyage', value: ({ voyage }) => voyageColumns[0].value(voyage), code: true },
          { name: 'Status', value: ({ voyage }) => label(voyage.status) },
          { name: 'Arrival', value: (call) => moment(call.arrival), code: true },
          { name: 'Departure', value: (call) => moment(call.departure), code: true },
        ]}
        empty="No voyage calls at this port."
      />
      <Related
        title="Containers here"
        items={containersHere}
        error={containers.error}
        columns={without(containerColumns, 'Port')}
        empty="No containers at this port."
      />
    </DetailPage>
  );
}
