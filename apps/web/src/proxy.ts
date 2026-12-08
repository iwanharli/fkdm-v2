import { type NextRequest, NextResponse } from "next/server";

// Better Auth session cookie; the __Secure- prefix is used on HTTPS.
const SESSION_COOKIES = ["better-auth.session_token", "__Secure-better-auth.session_token"];

/**
 * Fast redirect to /login when there is no session cookie at all.
 * The API still checks the session and role on every request.
 */
export function proxy(request: NextRequest) {
  if (SESSION_COOKIES.some((name) => request.cookies.has(name))) return NextResponse.next();
  // A clean /login URL; where they were going rides along in a short-lived cookie (read by the login page).
  const response = NextResponse.redirect(new URL("/login", request.url));
  response.cookies.set("fkdm_next", request.nextUrl.pathname, {
    path: "/",
    maxAge: 600,
    sameSite: "lax",
  });
  return response;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/reports/:path*",
    "/notifications/:path*",
    "/profile/:path*",
    "/admin/:path*",
  ],
};
