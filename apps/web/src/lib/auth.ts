import { createAuthClient } from "better-auth/react";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export const authClient = createAuthClient({
  baseURL: API_URL,
  fetchOptions: { credentials: "include" },
});

export type SignInResult = { ok: true } | { ok: false; message: string };

/** Signs in with a member code (volunteers) or an email (admins). */
export async function signIn(
  identifier: string,
  password: string,
  rememberMe: boolean,
): Promise<SignInResult> {
  try {
    const res = await fetch(`${API_URL}/auth/sign-in`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identifier, password, rememberMe }),
    });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    return { ok: false, message: body.message ?? "Gagal masuk. Coba lagi." };
  } catch {
    return { ok: false, message: "Tidak dapat terhubung ke server. Periksa koneksi Anda." };
  }
}

/** Where a user lands after signing in. */
export function homeFor(role: string, next: string | null): string {
  // Only same-site paths; "//x" and "/\x" would send the browser to another host.
  const safeNext = next && /^\/(?![/\\])/.test(next) ? next : null;
  if (role === "member")
    return safeNext && !safeNext.startsWith("/admin") ? safeNext : "/reports/new";
  return safeNext ?? "/admin";
}
