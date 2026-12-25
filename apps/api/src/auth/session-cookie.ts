import { MAX_AGE } from './auth.service';

const NAME = 'meridian_session';

export type CookieResponse = {
  cookie: (name: string, value: string, options: object) => unknown;
  clearCookie: (name: string, options: object) => unknown;
};

export const readSessionCookie = (header = '') =>
  header
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${NAME}=`))
    ?.slice(NAME.length + 1);

/** Out of reach of scripts, and not sent along with requests that other websites start. */
const options = (headers: Record<string, string | undefined>) => ({
  httpOnly: true,
  sameSite: 'lax',
  path: '/',
  // Set by the proxy that handles HTTPS. On a computer in development there is none.
  secure: (headers['x-forwarded-proto'] ?? '').startsWith('https'),
});

type Headers = Record<string, string | undefined>;
export const setSessionCookie = (response: CookieResponse, headers: Headers, token: string) =>
  response.cookie(NAME, token, { ...options(headers), maxAge: MAX_AGE });
export const clearSessionCookie = (response: CookieResponse, headers: Headers) =>
  response.clearCookie(NAME, options(headers));
