import { PortLink, VesselLink, voyageColumns, without } from '@/components/columns';
import { ContainerActions } from '@/components/ContainerForms';
import { DeletedRecord } from '@/components/DeletedRecord';
import { DetailPage, Related } from '@/components/DetailPage';
import { Status } from '@/components/Register';
import { demoParams, getList, getOne, permissions } from '@/lib/read';
import { latestFirst } from '@/lib/course';
import { label } from '@/lib/format';
import type { Container, Port, Vessel, Voyage } from '@/lib/types';

type Props = { params: { id: string } };
export const generateStaticParams = demoParams('containers');
export async function generateMetadata({ params }: Props) {
  const { item } = await getOne<Container>('containers', params.id);
  return { title: `${item?.isoNumber ?? 'Container'} | Meridian` };
}

export default async function ContainerPage({ params }: Props) {
  const [{ item: container, error }, voyages, vessels, ports] = await Promise.all([
    getOne<Container>('containers', params.id),
    getList<Voyage>('voyages'),
    getList<Vessel>('vessels'),
    getList<Port>('ports'),
  ]);
  if (error) return <DetailPage resource="containers" title="Container" error={error} />;
  if (!container) return <DeletedRecord resource="containers" id={params.id} />;
  const can = await permissions();

  const { vessel } = container;
  return (
    <DetailPage
      resource="containers"
      id={container.id}
      title={container.isoNumber}
      facts={[
        ['Status', <Status key="status" value={container.status} text={label(container.status)} />],
        ['Vessel', <VesselLink key="vessel" vessel={vessel} />],
        ['Port', <PortLink key="port" port={container.currentPort} />],
        ['Type', label(container.type)],
        ['Owner', container.ownerCode ?? '—'],
      ]}
    >
      {can.edit && (
        <ContainerActions
          canDelete={can.delete}
          container={container}
          vessels={vessels.items}
          ports={ports.items}
        />
      )}
      {vessel && (
        <Related
          title={`Voyages of ${vessel.name}`}
          items={voyages.items.filter((v) => v.vessel.id === vessel.id).sort(latestFirst)}
          error={voyages.error}
          columns={without(voyageColumns, 'Vessel')}
          empty="No voyages for this vessel."
        />
      )}
    </DetailPage>
  );
}
