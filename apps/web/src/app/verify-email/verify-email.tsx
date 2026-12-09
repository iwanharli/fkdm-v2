"use client";

import { CircleCheck, LinkIcon, MailX } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AuthCard, submitClass } from "@/components/auth-card";
import { Spinner } from "@/components/ui/form";
import { API_URL } from "@/lib/auth";
import { handOver, takeOnce } from "@/lib/stored-state";

type Result =
  | { ok: true; email: string; kind?: "change" | "verify" }
  | { ok: false; reason: "invalid" | "taken" | "limit" };

/** Confirms an email change from the link mailed to the new address. */
export function VerifyEmail() {
  // Same as the reset link: the token moves to this tab's storage and the address bar is cleaned.
  const linkToken = useSearchParams().get("token");
  const [result, setResult] = useState<Result | null>(null);
  // The token works once: never send it twice (React runs effects twice in development).
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    let token = linkToken;
    if (token) {
      handOver("emailToken", token);
      window.history.replaceState(null, "", "/verify-email");
    } else token = takeOnce("emailToken");
    if (!token) return setResult({ ok: false, reason: "invalid" });
    fetch(`${API_URL}/auth/confirm-email`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((r) => r.json() as Promise<Result>)
      .then((r) => {
        if (r.ok) takeOnce("emailToken");
        setResult(r);
      })
      .catch(() => setResult({ ok: false, reason: "limit" }));
  }, [linkToken]);

  if (!result)
    return (
      <AuthCard title="Mengonfirmasi email…" description="Sebentar, kami memeriksa tautan Anda.">
        <div className="mt-8 flex justify-center text-malam/60">
          <Spinner className="size-7" />
        </div>
      </AuthCard>
    );

  if (result.ok)
    return (
      <AuthCard
        title={result.kind === "verify" ? "Email terverifikasi" : "Email berhasil diganti"}
        description={
          result.kind === "verify" ? (
            <>
              <b>{result.email}</b> sudah terverifikasi. Email pemulihan kata sandi dan
              pemberitahuan akan dikirim ke alamat ini.
            </>
          ) : (
            <>
              Mulai sekarang akun Anda memakai <b>{result.email}</b> untuk masuk dan pemberitahuan.
            </>
          )
        }
      >
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="mx-auto mt-8 flex size-20 items-center justify-center rounded-full bg-kelapa/15 text-kelapa"
        >
          <CircleCheck className="size-10" aria-hidden="true" />
        </motion.div>
        <Link href="/login" className={`${submitClass} mt-8`}>
          Lanjut ke aplikasi
        </Link>
      </AuthCard>
    );

  const copy = {
    invalid: {
      title: "Tautan tidak berlaku",
      text: "Tautan sudah kedaluwarsa, sudah dipakai, atau dibatalkan. Minta tautan baru dari Profil › Pengaturan › Data diri.",
    },
    taken: {
      title: "Email sudah dipakai",
      text: "Alamat ini sudah dipakai akun lain, jadi tidak bisa dipasang. Pilih alamat lain dari halaman profil.",
    },
    limit: {
      title: "Belum bisa dikonfirmasi",
      text: "Terlalu banyak percobaan atau koneksi terputus. Coba buka tautan lagi beberapa saat lagi.",
    },
  }[result.reason];
  return (
    <AuthCard title={copy.title} description={copy.text}>
      <div className="mx-auto mt-8 flex size-20 items-center justify-center rounded-full bg-ondel/10 text-ondel">
        {result.reason === "taken" ? (
          <MailX className="size-9" aria-hidden="true" />
        ) : (
          <LinkIcon className="size-9" aria-hidden="true" />
        )}
      </div>
      <Link href="/login" className={`${submitClass} mt-8`}>
        Ke halaman masuk
      </Link>
    </AuthCard>
  );
}
