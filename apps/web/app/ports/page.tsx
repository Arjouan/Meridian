import { ListPage } from '@/components/ListPage';
import { AddPort } from '@/components/PortForms';
import { PortList } from '@/components/RecordList';
import { getList, permissions } from '@/lib/read';
import type { Port } from '@/lib/types';

export const metadata = { title: 'Ports | Meridian' };

export default async function PortsPage() {
  const ports = await getList<Port>('ports');
  const can = await permissions();
  return (
    <ListPage
      isEmpty={ports.items.length === 0}
      error={ports.error}
      path="/ports"
      title="Ports"
      intro="The ports your voyages call at, with their UN/LOCODE and position."
      action={can.edit && <AddPort />}
    >
      <PortList items={ports.items} />
    </ListPage>
  );
}
