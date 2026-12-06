"use client";

import { Eye, EyeOff, IdCard, LockKeyhole, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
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
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-[2rem] border border-malam/10 bg-white/90 p-7 shadow-[0_30px_80px_-40px_rgba(11,23,54,0.55)] backdrop-blur sm:p-10"
    >
      <h1 className="text-3xl font-extrabold tracking-tight text-malam">Masuk</h1>
      <p className="mt-2 text-tinta/60">Untuk relawan dan petugas FKDM Jakarta.</p>

      <AnimatePresence>
        {error && (
          <motion.p
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-6 flex items-start gap-3 overflow-hidden rounded-xl border border-ondel/25 bg-ondel/[0.07] px-4 py-3 text-sm font-medium text-ondel-2"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </motion.p>
        )}
      </AnimatePresence>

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
          <span className="text-right text-tinta/50">Lupa sandi? Hubungi koordinator.</span>
        </div>

        <button
          type="submit"
          disabled={pending}
          className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-malam py-3.5 font-bold text-white shadow-[0_14px_30px_-14px_rgba(11,23,54,0.8)] transition hover:bg-malam-2 disabled:cursor-wait disabled:opacity-80"
        >
          <span className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-emas via-ondel to-emas" />
          {pending ? <Spinner /> : null}
          {pending ? "Memeriksa…" : "Masuk"}
        </button>
      </form>
    </motion.div>
  );
}
