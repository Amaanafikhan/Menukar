import { NextResponse, type NextRequest } from 'next/server';

// Only a quick bounce for visitors with no session cookie. The real check is
// currentUser() inside each page and action, so skipping this gives no access.
export function middleware(request: NextRequest) {
  if (request.cookies.has('menukar_session')) return NextResponse.next();
  return NextResponse.redirect(new URL('/login', request.url));
}

export const config = { matcher: ['/dashboard/:path*', '/admin/:path*'] };
