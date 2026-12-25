import { getList } from '@/lib/read';
import { currentTime, isDemo } from '@/lib/demo';
import { duration, moment, place } from '@/lib/format';
import { operations, type Late } from '@/lib/operations';
import type { Voyage } from '@/lib/types';
import { PortLink, VesselLink, voyageColumns } from './columns';
import { Related } from './DetailPage';
import { LiveData } from './LiveData';
import type { Column } from './Register';
import { RouteChart } from './RouteChart';
import { OVERVIEW, SiteNav } from './SiteNav';

const WEEK = 7 * 24 * 3_600_000;

function explain({ kind, event, port, planned }: Late) {
  const name = place(port.name);
  if (kind === 'recorded') return `${event === 'arrival' ? 'Arrived in' : 'Left'} ${name} late`;
  return (
    <span className="missing">
      {event === 'arrival' ? 'Due in' : 'Due to leave'} {name} {moment(planned)}, no {event} recorded
    </span>
  );
}

const vessel: Column<{ id: string; voyage: Voyage }> = {
  name: 'Vessel',
  value: ({ voyage }) => <VesselLink vessel={voyage.vessel} />,
  code: true,
};
const reference: Column<{ id: string; voyage: Voyage }> = {
  name: 'Voyage',
  value: ({ voyage }) => voyageColumns[0].value(voyage),
  code: true,
};

/** The first screen of the app: what needs attention, then what is coming, then who is where. */
export async function Overview() {
  const { items: voyages, error } = await getList<Voyage>('voyages');
  const now = currentTime();
  const { late, atSea, inPort, arrivals, incomplete } = operations(voyages, now);
  const soon = arrivals.filter((arrival) => arrival.due - now <= WEEK);

  return (
    <main className="sheet">
      <SiteNav current={OVERVIEW} />
      <h1>Overview</h1>
      {!isDemo && <LiveData readAt={moment(now)} />}
      {error ? (
        <p className="note-card" role="alert">
          {error}
        </p>
      ) : (
        <>
          <dl className="counts">
            <div className={late.length ? 'alert' : undefined}>
              <dt>Late</dt>
              <dd>{late.length}</dd>
            </div>
            <div>
              <dt>Due in 7 days</dt>
              <dd>{soon.length}</dd>
            </div>
            <div>
              <dt>At sea</dt>
              <dd>{atSea.length}</dd>
            </div>
            <div>
              <dt>In port</dt>
              <dd>{inPort.length}</dd>
            </div>
          </dl>
          <div className={atSea.length ? 'detail with-chart' : 'detail'}>
            <div>
              <Related
                title="Late"
                items={late}
                columns={[
                  vessel,
                  { name: 'Event', value: explain },
                  { name: 'Late by', value: ({ by }) => <b className="late">{duration(by)}</b>, code: true },
                  reference,
                ]}
                empty="Nothing is late."
              />
              <Related
                title="Arriving next"
                items={arrivals.slice(0, 10)}
                columns={[
                  vessel,
                  { name: 'Port', value: ({ port }) => <PortLink port={port} /> },
                  { name: 'Planned (UTC)', value: ({ due }) => moment(due), code: true },
                  { name: 'In', value: ({ due }) => <b>{duration(due - now)}</b>, code: true },
                  reference,
                ]}
                empty="No arrivals planned."
              />
              <Related
                title="At sea"
                items={atSea}
                columns={[
                  vessel,
                  { name: 'From', value: ({ from }) => <PortLink port={from} /> },
                  { name: 'To', value: ({ to }) => <PortLink port={to} /> },
                  {
                    name: 'Progress (est.)',
                    value: ({ progress }) => `${Math.floor(progress * 100)}%`,
                    code: true,
                  },
                  reference,
                ]}
                empty="No ship is at sea."
              />
              {incomplete.length > 0 && (
                <Related
                  title="Missing dates or port calls"
                  items={incomplete.map((voyage) => ({ id: voyage.id, voyage }))}
                  columns={[vessel, reference]}
                  empty=""
                />
              )}
            </div>
            {atSea.length > 0 && (
              <RouteChart
                voyages={atSea.map(({ voyage }) => voyage)}
                title={`${atSea.length} ${atSea.length === 1 ? 'ship' : 'ships'} at sea`}
              />
            )}
          </div>
        </>
      )}
    </main>
  );
}
