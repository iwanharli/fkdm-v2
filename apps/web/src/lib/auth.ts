import { twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export const authClient = createAuthClient({
  baseURL: API_URL,
  fetchOptions: { credentials: "include" },
  plugins: [twoFactorClient()],
});

/** `twoFactor`: the password was right, now the authenticator (or backup) code is needed. */
export type SignInResult = { ok: true; twoFactor?: boolean } | { ok: false; message: string };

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
    if (res.ok) {
      const body = (await res.json().catch(() => ({}))) as { twoFactorRedirect?: boolean };
      return { ok: true, twoFactor: body.twoFactorRedirect === true };
    }
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    return { ok: false, message: body.message ?? "Gagal masuk. Coba lagi." };
  } catch {
    return { ok: false, message: "Tidak dapat terhubung ke server. Periksa koneksi Anda." };
  }
}

/** Second sign-in step: a 6-digit authenticator code, or one of the backup codes. */
export async function verifySecondStep(
  code: string,
  kind: "totp" | "backup",
  trustDevice: boolean,
): Promise<SignInResult> {
  const res =
    kind === "totp"
      ? await authClient.twoFactor.verifyTotp({ code, trustDevice })
      : await authClient.twoFactor.verifyBackupCode({ code, trustDevice });
  if (!res.error) return { ok: true };
  return {
    ok: false,
    message:
      res.error.status === 401 || res.error.status === 400
        ? kind === "totp"
          ? "Kode salah atau sudah kedaluwarsa. Coba kode terbaru di aplikasi autentikator."
          : "Kode cadangan salah atau sudah pernah dipakai."
        : res.error.status === 429
          ? "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi."
          : "Sesi masuk berakhir. Ulangi dari kata sandi.",
  };
}

/**
 * Staff do not use the pelapor pages (they cannot file reports): the same thing in the panel.
 * /reports/FK-1 → /admin/reports/FK-1, /chat → /admin/chat, anything else → /admin.
 */
export function staffPathFor(pathname: string): string {
  const report = /^\/reports\/([^/]+)$/.exec(pathname)?.[1];
  if (report && report !== "new") return `/admin/reports/${report}`;
  for (const p of ["/chat", "/notifications", "/profile"])
    if (pathname === p || pathname.startsWith(`${p}/`)) return `/admin${pathname}`;
  return "/admin";
}

/** Where a user lands after signing in. */
export function homeFor(role: string, next: string | null): string {
  // Only same-site paths; "//x" and "/\x" would send the browser to another host.
  const safeNext = next && /^\/(?![/\\])/.test(next) ? next : null;
  if (role === "member")
    return safeNext && !safeNext.startsWith("/admin") ? safeNext : "/reports/new";
  return safeNext ?? "/admin";
}
