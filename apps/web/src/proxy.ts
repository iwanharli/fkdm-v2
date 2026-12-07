import { type NextRequest, NextResponse } from "next/server";

// Better Auth session cookie; the __Secure- prefix is used on HTTPS.
const SESSION_COOKIES = ["better-auth.session_token", "__Secure-better-auth.session_token"];

/**
 * Fast redirect to /login when there is no session cookie at all.
 * The API still checks the session and role on every request.
 */
export function proxy(request: NextRequest) {
  if (SESSION_COOKIES.some((name) => request.cookies.has(name))) return NextResponse.next();
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/reports/:path*", "/notifications/:path*", "/profile/:path*", "/admin/:path*"],
};
