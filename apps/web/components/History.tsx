import type { Resource } from '@/lib/api';
import { isDemo } from '@/lib/demo';
import { moment } from '@/lib/format';
import { type Change, describeDetail } from '@/lib/history';
import { read } from '@/lib/read';
import { type Column, Register } from './Register';

const FIRST = 5;
/** The most the API sends, see history.service.ts. */
const LATEST = 200;

const columns: Column<Change>[] = [
  { name: 'When (UTC)', value: (change) => moment(change.at), code: true },
  { name: 'Who', value: (change) => change.userName },
  { name: 'What', value: (change) => <What change={change} /> },
];

function What({ change: { action, details } }: { change: Change }) {
  if (action === 'ADDED') return 'Added';
  return (
    <div>
      {action === 'DELETED' && 'Deleted. It held:'}
      <ul>
        {details.map((detail) => {
          const { name, from, to } = describeDetail(detail);
          return (
            <li key={`${detail.call} ${detail.field}`}>
              {name}: {from}
              {action === 'CHANGED' && (
                <>
                  {' → '}
                  <strong>{to}</strong>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export const readHistory = (resource: Resource, id: string) =>
  read<Change[]>(`${resource}/${encodeURIComponent(id)}/history`);

/** Who changed this record, and what. The demo has no accounts, so no history either. */
export async function History({ resource, id }: { resource: Resource; id: string }) {
  if (isDemo) return null;
  const { item: changes, error } = await readHistory(resource, id);
  const older = changes?.slice(FIRST) ?? [];
  return (
    <section className="related history">
      <h2>Change history</h2>
      {!changes ? (
        <p role="alert">{error ?? 'The change history could not be read.'}</p>
      ) : changes.length === 0 ? (
        <p>No changes recorded yet.</p>
      ) : (
        <Register name="Change history" rows={changes.slice(0, FIRST)} columns={columns} />
      )}
      {older.length > 0 && (
        <details>
          <summary>Older changes ({older.length})</summary>
          <Register name="Older changes" rows={older} columns={columns} />
          {changes?.length === LATEST && <p>Only the latest {LATEST} changes are shown.</p>}
        </details>
      )}
    </section>
  );
}
