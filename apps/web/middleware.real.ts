import { NextResponse, type NextRequest } from 'next/server';
import { PATH_HEADER } from './lib/path-header';

/** Tells the pages their own address, so that signing in can lead back to it. */
export function middleware(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(PATH_HEADER, request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: '/((?!api/|_next/|.*\\.).*)' };
