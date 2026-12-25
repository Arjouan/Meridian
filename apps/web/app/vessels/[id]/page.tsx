import { containerColumns, voyageColumns, without } from '@/components/columns';
import { DeletedRecord } from '@/components/DeletedRecord';
import { DetailPage, Related } from '@/components/DetailPage';
import { Status } from '@/components/Register';
import { RouteChart } from '@/components/RouteChart';
import { VesselActions } from '@/components/VesselForms';
import { demoParams, getList, getOne, permissions } from '@/lib/read';
import { latestFirst } from '@/lib/course';
import { describeUse } from '@/lib/fleet-rules';
import { label } from '@/lib/format';
import type { Container, Vessel, Voyage } from '@/lib/types';

type Props = { params: { id: string } };
export const generateStaticParams = demoParams('vessels');
export async function generateMetadata({ params }: Props) {
  const { item } = await getOne<Vessel>('vessels', params.id);
  return { title: `${item?.name ?? 'Vessel'} | Meridian` };
}

export default async function VesselPage({ params }: Props) {
  const [{ item: vessel, error }, allVoyages, allContainers] = await Promise.all([
    getOne<Vessel>('vessels', params.id),
    getList<Voyage>('voyages'),
    getList<Container>('containers'),
  ]);
  if (error) return <DetailPage resource="vessels" title="Vessel" error={error} />;
  if (!vessel) return <DeletedRecord resource="vessels" id={params.id} />;
  const can = await permissions();

  const voyages = allVoyages.items.filter((v) => v.vessel.id === vessel.id).sort(latestFirst);
  const containers = allContainers.items.filter((c) => c.vessel?.id === vessel.id);
  return (
    <DetailPage
      resource="vessels"
      id={vessel.id}
      title={vessel.name}
      facts={[
        ['Status', <Status key="status" value={vessel.status} text={label(vessel.status)} />],
        ['IMO', vessel.imo],
        ['Type', label(vessel.type)],
        [
          'Capacity',
          vessel.capacityTeu ? `${vessel.capacityTeu.toLocaleString('en-GB')} TEU` : '—',
        ],
        ['Flag', vessel.flag ?? '—'],
      ]}
      chart={voyages.length > 0 && <RouteChart voyages={voyages} />}
    >
      {can.edit && (
        <VesselActions
          canDelete={can.delete}
          vessel={vessel}
          usedBy={describeUse(voyages.length, containers.length)}
        />
      )}
      <Related
        title="Voyages"
        items={voyages}
        error={allVoyages.error}
        columns={without(voyageColumns, 'Vessel')}
        empty="No voyages for this vessel."
      />
      <Related
        title="Containers"
        items={containers}
        error={allContainers.error}
        columns={without(containerColumns, 'Vessel')}
        empty="No containers assigned to this vessel."
      />
    </DetailPage>
  );
}
