import { ListPage } from '@/components/ListPage';
import { AddVoyage } from '@/components/VoyageForms';
import { VoyageList } from '@/components/RecordList';
import { getList, permissions } from '@/lib/read';
import type { Port, Vessel, Voyage } from '@/lib/types';

export const metadata = { title: 'Voyages | Meridian' };

export default async function VoyagesPage() {
  const [{ items, error }, vessels, ports] = await Promise.all([
    getList<Voyage>('voyages'),
    getList<Vessel>('vessels'),
    getList<Port>('ports'),
  ]);
  const can = await permissions();
  return (
    <ListPage
      isEmpty={items.length === 0}
      error={error}
      path="/voyages"
      title="Voyages"
      intro="Each voyage, the ports it calls at in order, and its planned dates."
      action={can.edit && <AddVoyage voyages={items} vessels={vessels.items} ports={ports.items} />}
    >
      <VoyageList items={items} />
    </ListPage>
  );
}
