'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

/**
 * Refreshes the page's data every minute, and when someone comes back to the screen. If the
 * connection drops, the last data stays on screen and this line says so.
 */
export function LiveData({ readAt }: { readAt: string }) {
  const router = useRouter();
  const [lost, setLost] = useState(false);

  useEffect(() => {
    const refresh = async () => {
      if (document.hidden) return;
      try {
        // Next.js leaves the page when a refresh fails, so check the connection first.
        const res = await fetch(location.href, { method: 'HEAD', cache: 'no-store' });
        if (!res.ok) throw new Error(String(res.status));
        setLost(false);
        router.refresh();
      } catch {
        setLost(true);
      }
    };
    const timer = setInterval(refresh, 60_000);
    const offline = () => setLost(true);
    document.addEventListener('visibilitychange', refresh);
    addEventListener('online', refresh);
    addEventListener('offline', offline);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      removeEventListener('online', refresh);
      removeEventListener('offline', offline);
    };
  }, [router]);

  return (
    <p className={lost ? 'as-of missing' : 'as-of'} role="status">
      {lost
        ? `Connection lost. This is the data from ${readAt} UTC.`
        : `Data as of ${readAt} UTC. Refreshes every minute.`}
    </p>
  );
}
