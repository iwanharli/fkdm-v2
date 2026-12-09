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
    return safeNext && !safeNext.startsWith("/admin") ? safeNext : "/dashboard";
  return safeNext ?? "/admin";
}

/** Google sign-in and linking are offered only when the deployment has Google credentials. */
export const GOOGLE_ENABLED = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "1";

/** Page the Google window lands on; it reports back to the opener and closes. */
const googleDone = () => `${window.location.origin}/oauth/selesai`;

/** Messages for Better Auth's OAuth error codes (lower case in the redirect). */
export function googleErrorMessage(code: string | null): string {
  switch (code) {
    case null:
    case "":
      return "";
    case "account_already_linked_to_different_user":
      return "Akun Google ini sudah terhubung ke akun FKDM lain.";
    case "unable_to_link_account":
      return "Email Google ini sudah dipakai akun FKDM lain, atau belum terverifikasi oleh Google.";
    case "signup_disabled":
    case "account_not_linked":
      return "Email Google ini tidak cocok dengan akun FKDM yang emailnya terverifikasi. Masuk dengan ID Anggota, lalu hubungkan Google di Biodata.";
    case "access_denied":
      return "Login Google dibatalkan.";
    default:
      return "Login Google gagal. Coba lagi.";
  }
}

/**
 * Links a Google account to the signed-in account in a popup. Resolves with an error message,
 * or "" on success. The popup is opened before any await so browsers do not block it.
 */
export async function linkGoogle(): Promise<string> {
  const popup = window.open("about:blank", "fkdm-google", "width=480,height=640");
  if (!popup) return "Jendela login Google diblokir browser. Izinkan pop-up untuk situs ini.";
  const res = await authClient.linkSocial({
    provider: "google",
    callbackURL: googleDone(),
    errorCallbackURL: googleDone(),
    disableRedirect: true,
  });
  const url = res.data?.url;
  if (!url) {
    popup.close();
    return "Tidak dapat membuka login Google. Coba lagi.";
  }
  popup.location.href = url;
  return new Promise((resolve) => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== "fkdm-google") return;
      done(googleErrorMessage(e.data.error ?? null));
    };
    // Closed without finishing (the person shut the window).
    const timer = setInterval(() => popup.closed && done("Login Google dibatalkan."), 500);
    function done(message: string) {
      clearInterval(timer);
      window.removeEventListener("message", onMessage);
      resolve(message);
    }
    window.addEventListener("message", onMessage);
  });
}

/** Full-page Google sign-in for accounts that already linked Google. */
export function signInWithGoogle() {
  return authClient.signIn.social({
    provider: "google",
    callbackURL: `${window.location.origin}/login`,
    errorCallbackURL: googleDone(),
  });
}
