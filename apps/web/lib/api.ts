export type Resource = 'vessels' | 'ports' | 'containers' | 'voyages';

const UNREACHABLE =
  'Could not reach the API. Nothing is lost here: check the connection and try again.';

/** Changes something from the browser. Gives back what the API answered, or what went wrong. */
export async function send<T>(
  method: 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: object,
): Promise<{ item?: T; error?: string }> {
  try {
    const res = await fetch(`/api/${path}`, {
      method,
      headers: body && { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) return { item: await res.json() };
    if (res.status === 401 && path !== 'auth/login') {
      return {
        error:
          'Not saved. Your session is over. Sign in again in another tab, then try again here.',
      };
    }
    const answer = await res.json().catch(() => null);
    // Without an answer of its own, the API is down and the web app speaks for it.
    if (!answer) return { error: UNREACHABLE };
    return { error: `Not saved. ${[answer.message].flat().join('. ')}.` };
  } catch {
    return { error: UNREACHABLE };
  }
}
