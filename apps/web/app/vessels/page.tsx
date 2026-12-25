import { ListPage } from '@/components/ListPage';
import { AddVessel } from '@/components/VesselForms';
import { VesselList } from '@/components/RecordList';
import { getList, permissions } from '@/lib/read';
import type { Vessel } from '@/lib/types';

export const metadata = { title: 'Vessels | Meridian' };

export default async function VesselsPage() {
  const vessels = await getList<Vessel>('vessels');
  const can = await permissions();
  return (
    <ListPage
      isEmpty={vessels.items.length === 0}
      error={vessels.error}
      path="/vessels"
      title="Vessels"
      intro="Every ship in the fleet, its capacity and what it is doing now."
      action={can.edit && <AddVessel />}
    >
      <VesselList items={vessels.items} />
    </ListPage>
  );
}
