"use client";

import { Check, CircleCheckBig, CloudUpload, Copy } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { KembangKelapa } from "@/components/landing/ornaments";

const ease = [0.22, 1, 0.36, 1] as const;

/** Shown once the report is saved: its code to keep, and where to go next. */
export function ReportSent({ code, onAnother }: { code: string; onAnother: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease }}
      className="relative mx-auto max-w-xl overflow-hidden rounded-[2rem] bg-malam px-8 py-14 text-center text-white"
    >
      <KembangKelapa className="absolute -top-16 -left-16 size-52 animate-spin-slow opacity-25" />
      <KembangKelapa className="absolute -right-16 -bottom-16 size-52 animate-spin-slower opacity-25" />
      <motion.span
        initial={{ scale: 0, rotate: -30 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.15 }}
        className="relative mx-auto flex size-20 items-center justify-center rounded-full bg-kelapa shadow-[0_0_0_10px_rgba(42,157,111,0.2)]"
      >
        <CircleCheckBig className="size-10" aria-hidden="true" />
      </motion.span>
      <h1 className="relative mt-7 text-3xl font-extrabold">Laporan terkirim</h1>
      <p className="relative mx-auto mt-3 max-w-sm text-white/70">
        Terima kasih telah menjaga Jakarta. Simpan kode berikut untuk memantau tindak lanjutnya.
      </p>
      <button
        type="button"
        onClick={() => navigator.clipboard?.writeText(code).then(() => setCopied(true))}
        className="relative mt-7 inline-flex items-center gap-3 rounded-2xl border border-emas/40 bg-emas/10 px-6 py-4 font-mono text-2xl font-bold tracking-wider text-emas transition hover:bg-emas/20"
      >
        {code}
        {copied ? (
          <Check className="size-5" aria-label="Tersalin" />
        ) : (
          <Copy className="size-5" aria-label="Salin kode" />
        )}
      </button>
      <div className="relative mt-9 flex flex-col justify-center gap-3 sm:flex-row">
        <Link
          href={`/reports/${code}`}
          className="rounded-full bg-emas px-6 py-3 font-bold text-malam transition hover:bg-emas-2"
        >
          Lihat laporan
        </Link>
        <button
          type="button"
          onClick={onAnother}
          className="rounded-full border border-white/25 px-6 py-3 font-semibold transition hover:border-white/50"
        >
          Buat laporan lain
        </button>
      </div>
    </motion.section>
  );
}

/** Shown when there was no signal: the report waits on this phone and goes out by itself. */
export function ReportQueued({ onAnother }: { onAnother: () => void }) {
  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease }}
      className="relative mx-auto max-w-xl overflow-hidden rounded-[2rem] bg-malam px-8 py-14 text-center text-white"
    >
      <KembangKelapa className="absolute -top-16 -left-16 size-52 animate-spin-slow opacity-25" />
      <KembangKelapa className="absolute -right-16 -bottom-16 size-52 animate-spin-slower opacity-25" />
      <motion.span
        initial={{ scale: 0, rotate: -30 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.15 }}
        className="relative mx-auto flex size-20 items-center justify-center rounded-full bg-[#1f6fd1] shadow-[0_0_0_10px_rgba(31,111,209,0.25)]"
      >
        <CloudUpload className="size-10" aria-hidden="true" />
      </motion.span>
      <h1 className="relative mt-7 text-3xl font-extrabold">Menunggu sinyal</h1>
      <p className="relative mx-auto mt-3 max-w-sm text-white/75">
        Laporan Anda tersimpan di ponsel ini dan akan terkirim otomatis begitu sinyal kembali,
        selama aplikasi FKDM dibuka. Jangan keluar dari akun sebelum laporan terkirim.
      </p>
      <div className="relative mt-9 flex flex-col justify-center gap-3 sm:flex-row">
        <Link
          href="/dashboard"
          className="rounded-full bg-emas px-6 py-3 font-bold text-malam transition hover:bg-emas-2"
        >
          Ke beranda
        </Link>
        <button
          type="button"
          onClick={onAnother}
          className="rounded-full border border-white/25 px-6 py-3 font-semibold transition hover:border-white/50"
        >
          Buat laporan lain
        </button>
      </div>
    </motion.section>
  );
}
