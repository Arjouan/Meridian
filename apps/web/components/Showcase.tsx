import Link from 'next/link';
import { getList } from '@/lib/read';
import { featured } from '@/lib/course';
import { label, place } from '@/lib/format';
import type { Container, Port, Vessel, Voyage } from '@/lib/types';
import { Register, Status } from './Register';
import { OVERVIEW, SiteNav } from './SiteNav';
import { VoyageStage } from './VoyageStage';

const pitch =
  'An open-source vessel, container and voyage management system for small and regional shipping carriers.';

/** The home page of the public demo: a voyage that sails as you scroll. */
export async function Showcase() {
  const [voyages, vessels, containers, ports] = await Promise.all([
    getList<Voyage>('voyages'),
    getList<Vessel>('vessels'),
    getList<Container>('containers'),
    getList<Port>('ports'),
  ]);
  const voyage = featured(voyages.items);
  const registers = [
    { href: '/voyages', name: 'Voyages', about: 'Routes with their port calls in order', ...voyages },
    { href: '/vessels', name: 'Vessels', about: 'The fleet, its capacity and its status', ...vessels },
    { href: '/containers', name: 'Containers', about: 'What each one is and where it is', ...containers },
    { href: '/ports', name: 'Ports', about: 'Ports of call and their positions', ...ports },
  ];

  return (
    <main className="home">
      <SiteNav current="/" />
      {voyage ? (
        <VoyageStage
          voyage={voyage}
          panel={
            containers.items.length > 0 && (
              <figure className="panel">
                <Register
                  name="Containers"
                  rows={containers.items.slice(0, 4)}
                  columns={[
                    { name: 'Container', value: (c) => <Link href={`/containers/${c.id}`}>{c.isoNumber}</Link>, code: true },
                    { name: 'Type', value: (c) => label(c.type) },
                    { name: 'Status', value: (c) => <Status value={c.status} text={label(c.status)} /> },
                    {
                      name: 'Where',
                      value: (c) =>
                        c.currentPort ? place(c.currentPort.name) : (c.vessel?.name ?? '—'),
                    },
                  ]}
                />
                <figcaption>
                  <Link href="/containers">See all containers</Link>
                </figcaption>
              </figure>
            )
          }
        >
          <p>{pitch}</p>
          <p>
            <Link href={OVERVIEW}>Open the operations overview</Link>
          </p>
        </VoyageStage>
      ) : (
        <section className="stage-empty" aria-label="Meridian">
          <h1>Meridian</h1>
          <div className="note-card">
            <p>{pitch}</p>
            <p role={voyages.error ? 'alert' : undefined}>
              {voyages.error ?? 'Add a voyage with two port calls and it will be charted here.'}
            </p>
          </div>
        </section>
      )}

      <section className="index" aria-label="Records">
        <ul>
          {registers.map(({ href, name, about, items, error }) => (
            <li key={href}>
              <Link href={href}>
                <b>{name}</b>
                <span>{about}</span>
                <span className="count">{error ? 'Unavailable' : items.length}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="foot">
          <a href="https://github.com/Arjouan/Meridian">Source code</a>
        </p>
      </section>
    </main>
  );
}
