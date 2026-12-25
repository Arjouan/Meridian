import { containerColumns, PortLink, VesselLink, without } from '@/components/columns';
import { DeletedRecord } from '@/components/DeletedRecord';
import { DetailPage, Related } from '@/components/DetailPage';
import { RecordTime } from '@/components/RecordTime';
import { Status } from '@/components/Register';
import { RouteChart } from '@/components/RouteChart';
import { VoyageActions } from '@/components/VoyageForms';
import { demoParams, getList, getOne, permissions } from '@/lib/read';
import { hasRoute } from '@/lib/course';
import { delay, label, moment } from '@/lib/format';
import type { Container, Port, Vessel, Voyage } from '@/lib/types';

type Props = { params: { id: string } };
export const generateStaticParams = demoParams('voyages');
export async function generateMetadata({ params }: Props) {
  const { item } = await getOne<Voyage>('voyages', params.id);
  return { title: `${item?.reference ?? 'Voyage'} | Meridian` };
}

/** A planned time, with the actual one and the delay under it once they are known. */
function Time({ planned, actual }: { planned?: string | null; actual?: string | null }) {
  if (!actual) return moment(planned);
  return (
    <span>
      {moment(planned)}
      <b className="actual">
        Actual {moment(actual)}
        {planned && ` (${delay(planned, actual)})`}
      </b>
    </span>
  );
}

export default async function VoyagePage({ params }: Props) {
  const [{ item: voyage, error }, containers, voyages, vessels, ports] = await Promise.all([
    getOne<Voyage>('voyages', params.id),
    getList<Container>('containers'),
    getList<Voyage>('voyages'),
    getList<Vessel>('vessels'),
    getList<Port>('ports'),
  ]);
  if (error) return <DetailPage resource="voyages" title="Voyage" error={error} />;
  if (!voyage) return <DeletedRecord resource="voyages" id={params.id} />;
  const can = await permissions();

  const calls = voyage.portCalls;
  return (
    <DetailPage
      resource="voyages"
      id={voyage.id}
      title={voyage.reference}
      facts={[
        ['Status', <Status key="status" value={voyage.status} text={label(voyage.status)} />],
        ['Vessel', <VesselLink key="vessel" vessel={voyage.vessel} />],
        ['From', <PortLink key="from" port={calls[0]?.port ?? null} />],
        ['To', <PortLink key="to" port={calls[calls.length - 1]?.port ?? null} />],
      ]}
      chart={hasRoute(voyage) && <RouteChart voyages={[voyage]} />}
    >
      <Related
        title="Port calls (UTC)"
        items={calls}
        columns={[
          {
            name: 'Port',
            value: (call) => (
              <>
                {call.sequence}. <PortLink port={call.port} />
              </>
            ),
            code: true,
          },
          {
            name: 'Planned arrival',
            value: (call) => <Time planned={call.plannedArrival} actual={call.actualArrival} />,
            code: true,
          },
          {
            name: 'Planned departure',
            value: (call) => <Time planned={call.plannedDeparture} actual={call.actualDeparture} />,
            code: true,
          },
        ]}
        empty="No port calls yet."
      />
      {can.edit && voyage.status !== 'CANCELLED' && calls.length > 0 && (
        <RecordTime voyage={voyage} />
      )}
      {can.edit && (
        <VoyageActions
          canDelete={can.delete}
          voyage={voyage}
          voyages={voyages.items}
          vessels={vessels.items}
          ports={ports.items}
        />
      )}
      {voyage.status !== 'COMPLETED' && voyage.status !== 'CANCELLED' && (
        <Related
          title={`Containers on ${voyage.vessel.name}`}
          items={containers.items.filter((c) => c.vessel?.id === voyage.vessel.id)}
          error={containers.error}
          columns={without(containerColumns, 'Vessel')}
          empty="No containers assigned to this vessel."
        />
      )}
    </DetailPage>
  );
}
