import { AddContainer } from '@/components/ContainerForms';
import { ListPage } from '@/components/ListPage';
import { ContainerList } from '@/components/RecordList';
import { getList, permissions } from '@/lib/read';
import type { Container, Port, Vessel } from '@/lib/types';

export const metadata = { title: 'Containers | Meridian' };

export default async function ContainersPage() {
  const [containers, vessels, ports] = await Promise.all([
    getList<Container>('containers'),
    getList<Vessel>('vessels'),
    getList<Port>('ports'),
  ]);
  const can = await permissions();
  return (
    <ListPage
      isEmpty={containers.items.length === 0}
      error={containers.error}
      path="/containers"
      title="Containers"
      intro="Each container, its status, and the vessel or port it is assigned to."
      action={can.edit && <AddContainer vessels={vessels.items} ports={ports.items} />}
    >
      <ContainerList items={containers.items} />
    </ListPage>
  );
}
