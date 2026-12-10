"use client";

import { ArrowLeft, IdCard, MailCheck } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { type FormEvent, useRef, useState } from "react";
import { BotCheck, type BotCheckHandle, useNeedsBotCheck } from "@/components/auth/bot-check";
import { AuthCard, submitClass } from "@/components/auth-card";
import { Field, Input, Spinner } from "@/components/ui/form";
import { API_URL } from "@/lib/auth";

export function ForgotPasswordForm() {
  const [identifier, setIdentifier] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [botToken, setBotToken] = useState<string | null>(null);
  const botCheck = useRef<BotCheckHandle>(null);
  const needsBotCheck = useNeedsBotCheck();

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!identifier.trim()) return setError("Isi ID Anggota atau email.");
    if (needsBotCheck && !botToken)
      return setError("Tunggu verifikasi keamanan di bawah selesai, lalu coba lagi.");
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/auth/forgot-password`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          turnstileToken: botToken ?? undefined,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      if (res.ok) setSent(body.message ?? "Periksa email Anda.");
      else {
        setError(body.message ?? "Gagal mengirim permintaan. Coba lagi.");
        botCheck.current?.reset();
      }
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    }
    setPending(false);
  }

  if (sent) {
    return (
      <AuthCard title="Periksa email Anda" description={sent}>
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="mx-auto mt-8 flex size-20 items-center justify-center rounded-full bg-kelapa/15 text-kelapa"
        >
          <MailCheck className="size-10" aria-hidden="true" />
        </motion.div>
        <ul className="mt-8 space-y-2 text-sm text-tinta/65 dark:text-white/65">
          <li>• Tautan berlaku 60 menit dan hanya bisa dipakai sekali.</li>
          <li>• Tidak ada di kotak masuk? Periksa folder Spam atau Promosi.</li>
          <li>
            • Email tidak terdaftar atau sudah tidak aktif? Hubungi petugas FKDM wilayah Anda.
          </li>
        </ul>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/login" className={submitClass}>
            Kembali ke halaman masuk
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setSent(null)}
          className="mt-4 w-full text-center text-sm font-semibold text-malam underline-offset-4 hover:underline dark:text-white"
        >
          Kirim ulang ke akun lain
        </button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Lupa kata sandi"
      description="Masukkan ID Anggota atau email. Kami kirim tautan untuk membuat kata sandi baru ke email yang terdaftar."
      error={error}
    >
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
        <BotCheck ref={botCheck} onToken={setBotToken} />
        <button type="submit" disabled={pending} className={submitClass}>
          <span className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-emas via-ondel to-emas" />
          {pending && <Spinner />}
          {pending ? "Mengirim…" : "Kirim tautan"}
        </button>
        <Link
          href="/login"
          className="flex items-center justify-center gap-1.5 text-sm font-semibold text-malam underline-offset-4 hover:underline dark:text-white"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Kembali ke halaman masuk
        </Link>
      </form>
    </AuthCard>
  );
}
