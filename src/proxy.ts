import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/lib/session-cookie";

/**
 * Next.js 16 renamed `middleware.ts` to `proxy.ts`.
 *
 * This is an OPTIMISTIC check only. It tests for the presence of a session
 * cookie — it does not verify the signature and does not touch the database,
 * because the proxy runs on every request including prefetches.
 *
 * A forged cookie gets past this file. That is by design and is safe: real
 * authentication happens in the DAL (src/lib/dal.ts), and every API route and
 * page re-checks the signed session server-side. This layer exists purely so
 * signed-out users get bounced to /login instead of rendering an empty shell.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSessionCookie = request.cookies.has(SESSION_COOKIE);

  if (!hasSessionCookie && !pathname.startsWith("/login")) {
    const loginUrl = new URL("/login", request.nextUrl);
    return NextResponse.redirect(loginUrl);
  }

  if (hasSessionCookie && pathname.startsWith("/login")) {
    return NextResponse.redirect(new URL("/documents", request.nextUrl));
  }

  return NextResponse.next();
}

export const config = {
  /**
   * Skip /api so unauthorized API calls get a JSON 401/403 from the route
   * handler rather than a 307 redirect to an HTML page — a redirect would make
   * the access-control tests (and any API client) misread a denial as success.
   */
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.svg$).*)"],
};
