import { notFound } from 'next/navigation';
import type { Resource } from '@/lib/api';
import { isDemo } from '@/lib/demo';
import { moment } from '@/lib/format';
import { DetailPage } from './DetailPage';
import { readHistory } from './History';

/** The page of a record that is not there: who deleted it, or "not found" if it never existed. */
export async function DeletedRecord({ resource, id }: { resource: Resource; id: string }) {
  if (isDemo) notFound();
  const { item: changes, error } = await readHistory(resource, id);
  if (error) return <DetailPage resource={resource} title="Not found" error={error} />;
  const last = changes?.[0];
  if (last?.action !== 'DELETED') notFound();
  return (
    <DetailPage
      resource={resource}
      id={id}
      title={last.recordName}
      facts={[
        ['Status', 'Deleted'],
        ['Deleted by', last.userName],
        ['Deleted (UTC)', moment(last.at)],
      ]}
    />
  );
}
