import Link from 'next/link';
import { getList, isDemo } from '@/lib/api';

// A server component that fetches ports from the API and lists them.

// The shape of one port, as returned by GET /ports.
type Port = {
  id: string;
  locode: string;
  name: string;
  country: string;
  latitude: number;
  longitude: number;
};

export default async function PortsPage() {
  const { items: ports, error } = await getList<Port>('ports');

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <Link href="/" className="text-sm text-blue-deep hover:underline">
        &larr; Home
      </Link>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-navy">Ports</h1>
      <p className="mt-1 text-slate-600">Ports of call, {isDemo ? 'from the sample data' : 'served live from the API'}.</p>

      {error ? (
        <p className="mt-8 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-800">
          {error}
        </p>
      ) : ports.length === 0 ? (
        <p className="mt-8 text-slate-500">No ports yet. Run <code>npm run db:seed</code>.</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">LOCODE</th>
                <th className="px-4 py-3 font-semibold">Country</th>
                <th className="px-4 py-3 font-semibold">Coordinates</th>
              </tr>
            </thead>
            <tbody>
              {ports.map((p) => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-medium text-navy">{p.name}</td>
                  <td className="px-4 py-3 font-mono text-slate-600">{p.locode}</td>
                  <td className="px-4 py-3">{p.country}</td>
                  <td className="px-4 py-3 font-mono text-slate-600">
                    {p.latitude}, {p.longitude}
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
