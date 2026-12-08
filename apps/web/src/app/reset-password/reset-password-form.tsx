"use client";

import { CircleCheck, LinkIcon } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { AuthCard, submitClass } from "@/components/auth-card";
import { Field, Spinner } from "@/components/ui/form";
import { PasswordInput, StrengthMeter } from "@/components/ui/password-input";
import { API_URL, authClient } from "@/lib/auth";
import { handOver, takeOnce } from "@/lib/stored-state";

export function ResetPasswordForm() {
  // The emailed link carries ?token=; it is moved to this tab's storage and the address bar is
  // cleaned to /reset-password (also keeps the token out of history). A reload reads it back.
  const linkToken = useSearchParams().get("token");
  const [token, setToken] = useState<string | null>(linkToken);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const [checking, setChecking] = useState(true);

  // Hidden pages stay alive (React Activity): never keep typed passwords when leaving.
  useEffect(
    () => () => {
      setPassword("");
      setConfirm("");
      setPending(false);
    },
    [],
  );

  useEffect(() => {
    if (linkToken) {
      handOver("resetToken", linkToken);
      window.history.replaceState(null, "", "/reset-password");
      return;
    }
    const saved = takeOnce("resetToken");
    if (saved) {
      handOver("resetToken", saved); // Keep it for another reload until the password is set.
      setToken(saved);
    } else setChecking(false);
  }, [linkToken]);

  // Tell people up front when the link is used or expired, before they type a password.
  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/auth/reset-password-status?token=${encodeURIComponent(token)}`)
      .then((r) => r.json() as Promise<{ valid?: boolean }>)
      .then((r) => setExpired(r.valid === false))
      .catch(() => {}) // Unknown: show the form; submitting reports an invalid token anyway.
      .finally(() => setChecking(false));
  }, [token]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (password.length < 8) return setError("Kata sandi minimal 8 karakter.");
    if (password !== confirm) return setError("Konfirmasi kata sandi tidak sama.");
    if (!token) return;
    setPending(true);
    setError(null);
    const { error: err } = await authClient.resetPassword({ newPassword: password, token });
    setPending(false);
    if (!err) {
      takeOnce("resetToken");
      return setDone(true);
    }
    if (err.code === "INVALID_TOKEN") return setExpired(true);
    setError(err.message ?? "Gagal menyimpan kata sandi. Coba lagi.");
  }

  if (checking) {
    return (
      <AuthCard
        title="Memeriksa tautan…"
        description="Sebentar, kami memastikan tautan masih berlaku."
      >
        <div className="mt-8 flex justify-center text-malam/60">
          <Spinner className="size-7" />
        </div>
      </AuthCard>
    );
  }

  if (!token || expired) {
    return (
      <AuthCard
        title="Tautan tidak berlaku"
        description="Tautan sudah kedaluwarsa, sudah dipakai, atau tidak lengkap. Minta tautan baru untuk melanjutkan."
      >
        <div className="mx-auto mt-8 flex size-20 items-center justify-center rounded-full bg-ondel/10 text-ondel">
          <LinkIcon className="size-9" aria-hidden="true" />
        </div>
        <Link href="/forgot-password" className={`${submitClass} mt-8`}>
          Minta tautan baru
        </Link>
      </AuthCard>
    );
  }

  if (done) {
    return (
      <AuthCard
        title="Kata sandi tersimpan"
        description="Kata sandi baru sudah aktif. Semua perangkat yang sebelumnya masuk telah dikeluarkan."
      >
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="mx-auto mt-8 flex size-20 items-center justify-center rounded-full bg-kelapa/15 text-kelapa"
        >
          <CircleCheck className="size-10" aria-hidden="true" />
        </motion.div>
        <Link href="/login" className={`${submitClass} mt-8`}>
          Masuk dengan kata sandi baru
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Buat kata sandi baru"
      description="Pilih kata sandi yang belum pernah Anda pakai."
      error={error}
    >
      <form onSubmit={onSubmit} className="mt-7 space-y-5" noValidate>
        <Field label="Kata sandi baru" htmlFor="password">
          <PasswordInput
            id="password"
            placeholder="Masukkan kata sandi baru"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
          />
          <StrengthMeter password={password} />
        </Field>
        <Field label="Ulangi kata sandi baru" htmlFor="confirm">
          <PasswordInput
            id="confirm"
            placeholder="Ulangi kata sandi baru"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            aria-invalid={(!!confirm && confirm !== password) || undefined}
          />
          {!!confirm && confirm !== password && (
            <p className="mt-1.5 text-xs font-semibold text-ondel">
              Belum sama dengan kata sandi baru.
            </p>
          )}
        </Field>
        <button type="submit" disabled={pending} className={submitClass}>
          <span className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-emas via-ondel to-emas" />
          {pending && <Spinner />}
          {pending ? "Menyimpan…" : "Simpan kata sandi"}
        </button>
      </form>
    </AuthCard>
  );
}
