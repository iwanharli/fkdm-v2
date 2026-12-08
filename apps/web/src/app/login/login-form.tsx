"use client";

import { Eye, EyeOff, IdCard, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { AuthCard, submitClass } from "@/components/auth-card";
import { Field, Input, Spinner } from "@/components/ui/form";
import { api } from "@/lib/api";
import { homeFor, signIn } from "@/lib/auth";

export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Already signed in: skip the form.
  useEffect(() => {
    api.me().then(
      (me) => router.replace(homeFor(me.role, next)),
      () => {},
    );
  }, [router, next]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!identifier.trim() || !password) {
      setError("Isi ID Anggota/email dan kata sandi.");
      return;
    }
    setPending(true);
    setError(null);
    const result = await signIn(identifier.trim(), password, rememberMe);
    if (!result.ok) {
      setPending(false);
      setError(result.message);
      return;
    }
    const me = await api.me().catch(() => null);
    router.replace(homeFor(me?.role ?? "member", next));
  }

  return (
    <AuthCard title="Masuk" description="Untuk relawan dan petugas FKDM Jakarta." error={error}>
      <form onSubmit={onSubmit} className="mt-7 space-y-5" noValidate>
        <Field
          label="ID Anggota atau email"
          htmlFor="identifier"
          hint="Relawan: ID Anggota, mis. USR-00012-251208. Petugas: email."
        >
          <div className="relative">
            <IdCard
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-tinta/35"
              aria-hidden="true"
            />
            <Input
              id="identifier"
              name="identifier"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="USR-… atau nama@contoh.go.id"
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
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-tinta/35"
              aria-hidden="true"
            />
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!error || undefined}
              className="px-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1.5 text-tinta/45 transition hover:bg-malam/5 hover:text-malam"
              aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            >
              {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>
        </Field>

        <div className="flex items-center justify-between gap-4 text-sm">
          <label className="flex cursor-pointer items-center gap-2 text-tinta/70 select-none">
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
            className="font-semibold text-malam underline-offset-4 hover:text-ondel hover:underline"
          >
            Lupa kata sandi?
          </Link>
        </div>

        <button type="submit" disabled={pending} className={submitClass}>
          <span className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-emas via-ondel to-emas" />
          {pending ? <Spinner /> : null}
          {pending ? "Memeriksa…" : "Masuk"}
        </button>
      </form>
    </AuthCard>
  );
}
