"use client";

import { isStaff } from "@fkdm/shared";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Eye, EyeOff, IdCard, LockKeyhole, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { BotCheck, type BotCheckHandle, useNeedsBotCheck } from "@/components/auth/bot-check";
import { AuthCard, submitClass } from "@/components/auth-card";
import { useSplash } from "@/components/splash";
import { Field, Input, Spinner } from "@/components/ui/form";
import { GoogleButton } from "@/components/ui/google-button";
import { api, orpc } from "@/lib/api";
import { homeFor, signIn, signInWithGoogle, verifySecondStep } from "@/lib/auth";
import { clearNext, readNext } from "@/lib/stored-state";
import { useGoogleEnabled } from "@/lib/use-google";

export function LoginForm() {
  const [botToken, setBotToken] = useState<string | null>(null);
  const botCheck = useRef<BotCheckHandle>(null);
  const needsBotCheck = useNeedsBotCheck();
  const googleEnabled = useGoogleEnabled();
  const router = useRouter();
  const queryClient = useQueryClient();
  const splash = useSplash();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // After a correct password on an account with two-step sign-in.
  const [secondStep, setSecondStep] = useState(false);

  // Next keeps a left page alive but hidden (cacheComponents / React Activity). When the person
  // comes back (after signing out, or with Back) they must get an empty form, not the old
  // password and a "Memeriksa…" button: hiding runs this cleanup.
  useEffect(
    () => () => {
      setIdentifier("");
      setPassword("");
      setShowPassword(false);
      setError(null);
      setPending(false);
      setSecondStep(false);
    },
    [],
  );

  // Already signed in: skip the form.
  useEffect(() => {
    api.me().then(
      (me) => {
        router.replace(homeFor(me.role, readNext()));
        clearNext();
      },
      () => {},
    );
  }, [router]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!identifier.trim() || !password) {
      setError("Isi ID Anggota/email dan kata sandi.");
      return;
    }
    if (needsBotCheck && !botToken) {
      setError("Tunggu verifikasi keamanan di bawah selesai, lalu coba lagi.");
      return;
    }
    setPending(true);
    setError(null);
    const result = await signIn(identifier.trim(), password, rememberMe, botToken);
    if (!result.ok) {
      setPending(false);
      setError(result.message);
      // A token is good once: get a fresh one for the next try.
      botCheck.current?.reset();
      return;
    }
    if (result.twoFactor) {
      setPending(false);
      setSecondStep(true);
      return;
    }
    await goHome();
  }

  async function goHome() {
    const me = await api.me().catch(() => null);
    // Start the shells from this account: an earlier "signed out" answer still in the cache
    // would bounce the next page back to /login for a moment.
    queryClient.clear();
    if (me) queryClient.setQueryData(orpc.me.queryKey(), me);
    // Wait until the splash covers the screen, so the next page never shows through it.
    if (me) await splash.show({ name: me.name, staff: isStaff(me.role) });
    router.replace(homeFor(me?.role ?? "member", readNext()));
    clearNext();
  }

  if (secondStep)
    return (
      <SecondStep
        onBack={() => {
          setSecondStep(false);
          setPassword("");
        }}
        onDone={goHome}
      />
    );

  return (
    <AuthCard title="Masuk" description="Untuk pelapor dan petugas FKDM Jakarta." error={error}>
      <form onSubmit={onSubmit} className="mt-7 space-y-5" noValidate>
        <Field
          label="ID Anggota atau email"
          htmlFor="identifier"
          hint="Pelapor: ID Anggota, mis. USR-00012-251208. Petugas: email."
        >
          <div className="relative">
            <IdCard
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-tinta/35 dark:text-white/35"
              aria-hidden="true"
            />
            <Input
              id="identifier"
              name="identifier"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Masukkan ID Anggota atau email"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              aria-invalid={!!error || undefined}
              className="pl-12"
              autoFocus
            />
          </div>
        </Field>

        <Field label="Kata sandi" htmlFor="password">
          <div className="relative">
            <LockKeyhole
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-tinta/35 dark:text-white/35"
              aria-hidden="true"
            />
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Masukkan kata sandi"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!error || undefined}
              className="px-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1.5 text-tinta/45 transition hover:bg-malam/5 hover:text-malam dark:text-white/45 dark:hover:bg-white/10 dark:hover:text-white"
              aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            >
              {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>
        </Field>

        <div className="flex items-center justify-between gap-4 text-sm">
          <label className="flex cursor-pointer items-center gap-2 text-tinta/70 select-none dark:text-white/70">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="size-4 rounded accent-ondel"
            />
            Tetap masuk
          </label>
          <Link
            href="/forgot-password"
            className="font-semibold text-malam underline-offset-4 hover:text-ondel hover:underline dark:text-white"
          >
            Lupa kata sandi?
          </Link>
        </div>

        <BotCheck ref={botCheck} onToken={setBotToken} />

        <button type="submit" disabled={pending} className={submitClass}>
          <span className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-emas via-ondel to-emas" />
          {pending ? <Spinner /> : null}
          {pending ? "Memeriksa…" : "Masuk"}
        </button>
      </form>
      {googleEnabled && (
        <>
          <div className="my-6 flex items-center gap-3 text-xs text-tinta/45 dark:text-white/45">
            <span className="h-px flex-1 bg-malam/10 dark:bg-white/10" /> atau
            <span className="h-px flex-1 bg-malam/10 dark:bg-white/10" />
          </div>
          <GoogleButton onClick={() => signInWithGoogle()}>Masuk dengan Google</GoogleButton>
          <p className="mt-2 text-center text-xs text-tinta/50 dark:text-white/50">
            Pakai akun Google dengan email terverifikasi yang sama dengan akun FKDM Anda.
          </p>
        </>
      )}
    </AuthCard>
  );
}

function SecondStep({ onBack, onDone }: { onBack: () => void; onDone: () => Promise<void> }) {
  const [kind, setKind] = useState<"totp" | "backup">("totp");
  const [code, setCode] = useState("");
  const [trust, setTrust] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const value = kind === "totp" ? code.replace(/\D/g, "") : code.trim();

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (kind === "totp" ? value.length !== 6 : value.length < 6) {
      setError(kind === "totp" ? "Masukkan 6 digit kode." : "Masukkan kode cadangan.");
      return;
    }
    setPending(true);
    setError(null);
    const result = await verifySecondStep(value, kind, trust);
    if (!result.ok) {
      setPending(false);
      setError(result.message);
      return;
    }
    await onDone();
  }

  return (
    <AuthCard
      title="Verifikasi dua langkah"
      description={
        kind === "totp"
          ? "Buka aplikasi autentikator (mis. Google Authenticator) dan masukkan 6 digit kode untuk FKDM Jakarta."
          : "Masukkan salah satu kode cadangan yang Anda simpan saat mengaktifkan verifikasi dua langkah."
      }
      error={error}
    >
      <form onSubmit={onSubmit} className="mt-7 space-y-5" noValidate>
        <Field label={kind === "totp" ? "Kode autentikator" : "Kode cadangan"} htmlFor="code">
          <div className="relative">
            <ShieldCheck
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-tinta/35 dark:text-white/35"
              aria-hidden="true"
            />
            <Input
              id="code"
              name="code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode={kind === "totp" ? "numeric" : "text"}
              autoComplete="one-time-code"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={kind === "totp" ? 7 : 40}
              placeholder={kind === "totp" ? "Masukkan 6 digit kode" : "Masukkan kode cadangan"}
              aria-invalid={!!error || undefined}
              className="pl-12 font-mono text-lg tracking-[0.3em]"
              autoFocus
            />
          </div>
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <label className="flex cursor-pointer items-center gap-2 text-tinta/70 select-none dark:text-white/70">
            <input
              type="checkbox"
              checked={trust}
              onChange={(e) => setTrust(e.target.checked)}
              className="size-4 rounded accent-ondel"
            />
            Percayai perangkat ini 30 hari
          </label>
          <button
            type="button"
            onClick={() => {
              setKind(kind === "totp" ? "backup" : "totp");
              setCode("");
              setError(null);
            }}
            className="font-semibold text-malam underline-offset-4 hover:text-ondel hover:underline dark:text-white"
          >
            {kind === "totp" ? "Pakai kode cadangan" : "Pakai aplikasi autentikator"}
          </button>
        </div>
        <button type="submit" disabled={pending} className={submitClass}>
          <span className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-emas via-ondel to-emas" />
          {pending ? <Spinner /> : null}
          {pending ? "Memeriksa…" : "Verifikasi"}
        </button>
        <button
          type="button"
          onClick={onBack}
          className="mx-auto flex items-center gap-1.5 text-sm font-semibold text-tinta/60 hover:text-malam dark:text-white/60 dark:hover:text-white"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Kembali
        </button>
      </form>
    </AuthCard>
  );
}
