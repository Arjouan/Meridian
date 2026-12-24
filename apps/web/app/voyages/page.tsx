import Link from 'next/link';
import { getList, isDemo } from '@/lib/api';

// A server component that fetches voyages from the API and lists them.

// The shape of one voyage, as returned by GET /voyages (vessel & port calls are included).
type Voyage = {
  id: string;
  reference: string;
  status: string;
  vessel: { name: string };
  portCalls: {
    id: string;
    sequence: number;
    plannedArrival: string | null;
    plannedDeparture: string | null;
    port: { name: string; locode: string };
  }[];
};

export default async function VoyagesPage() {
  const { items: voyages, error } = await getList<Voyage>('voyages');

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <Link href="/" className="text-sm text-blue-deep hover:underline">
        &larr; Home
      </Link>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-navy">Voyages</h1>
      <p className="mt-1 text-slate-600">Voyages and their port calls, {isDemo ? 'from the sample data' : 'served live from the API'}.</p>

      {error ? (
        <p className="mt-8 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-800">
          {error}
        </p>
      ) : voyages.length === 0 ? (
        <p className="mt-8 text-slate-500">No voyages yet. Run <code>npm run db:seed</code>.</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Reference</th>
                <th className="px-4 py-3 font-semibold">Vessel</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Route</th>
              </tr>
            </thead>
            <tbody>
              {voyages.map((v) => (
                <tr key={v.id} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-mono font-medium text-navy">{v.reference}</td>
                  <td className="px-4 py-3">{v.vessel.name}</td>
                  <td className="px-4 py-3">{v.status.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-3 font-mono">
                    {v.portCalls.map((pc) => pc.port.locode).join(' → ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
