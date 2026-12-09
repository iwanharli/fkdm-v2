"use client";

import { ArrowLeft, RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { googleErrorMessage, signInWithGoogle } from "@/lib/auth";

type Info = { title: string; why: string; steps: string[]; retry: boolean };

/** What went wrong and what to do next, per Better Auth OAuth error code. */
function errorInfo(code: string): Info {
  switch (code) {
    case "signup_disabled":
    case "account_not_linked":
      return {
        title: "Akun Google ini belum kami kenali",
        why: "Email Google yang dipilih belum cocok dengan akun FKDM yang emailnya sudah terverifikasi.",
        steps: [
          "Masuk dulu dengan ID Anggota dan kata sandi.",
          "Buka Profil, lalu Biodata, dan klik Hubungkan dengan Google.",
          "Selesai. Berikutnya cukup pilih Masuk dengan Google.",
        ],
        retry: false,
      };
    case "account_already_linked_to_different_user":
      return {
        title: "Akun Google ini sudah punya pasangan",
        why: "Akun Google tersebut sudah terhubung ke akun FKDM lain.",
        steps: [
          "Coba lagi dan pilih akun Google yang lain.",
          "Atau masuk dengan ID Anggota dan kata sandi.",
          "Merasa ini akun Anda? Hubungi admin FKDM wilayah Anda.",
        ],
        retry: true,
      };
    case "unable_to_link_account":
      return {
        title: "Akun Google belum bisa dipakai",
        why: "Email Google ini sudah dipakai akun FKDM lain, atau belum terverifikasi oleh Google.",
        steps: [
          "Pastikan email akun Google sudah terverifikasi di Google.",
          "Coba lagi dengan akun Google yang lain.",
          "Atau masuk dengan ID Anggota dan kata sandi.",
        ],
        retry: true,
      };
    case "access_denied":
      return {
        title: "Login Google dibatalkan",
        why: "Jendela Google ditutup atau izin tidak diberikan, jadi kami belum bisa memeriksa akun Anda.",
        steps: ["Coba lagi, pilih akun Google Anda, lalu tekan Lanjutkan."],
        retry: true,
      };
    default:
      return {
        title: "Ups, ada yang tersandung",
        why: googleErrorMessage(code),
        steps: [
          "Tunggu sebentar, lalu coba lagi.",
          "Jika masih gagal, masuk dengan ID Anggota dan kata sandi.",
        ],
        retry: true,
      };
  }
}

/** A small, slightly puzzled key character. */
function Mascot() {
  return (
    <motion.svg
      viewBox="0 0 160 140"
      className="mx-auto h-32 w-36"
      aria-hidden="true"
      animate={{ y: [0, -6, 0], rotate: [0, -2, 0] }}
      transition={{ duration: 3.2, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
    >
      <ellipse cx="80" cy="132" rx="38" ry="6" className="fill-malam/10 dark:fill-white/10" />
      {/* key shaft */}
      <rect x="98" y="62" width="48" height="14" rx="7" className="fill-emas" />
      <rect x="126" y="74" width="8" height="14" rx="3" className="fill-emas" />
      <rect x="138" y="74" width="8" height="10" rx="3" className="fill-emas" />
      {/* head */}
      <circle cx="70" cy="68" r="44" className="fill-emas" />
      <circle cx="70" cy="68" r="44" className="fill-none stroke-malam" strokeWidth="4" />
      {/* cheeks */}
      <circle cx="46" cy="82" r="7" className="fill-ondel/40" />
      <circle cx="94" cy="82" r="7" className="fill-ondel/40" />
      {/* eyes, looking up in puzzlement */}
      <circle cx="56" cy="62" r="7" className="fill-malam" />
      <circle cx="84" cy="62" r="7" className="fill-malam" />
      <circle cx="58" cy="59" r="2.4" className="fill-white" />
      <circle cx="86" cy="59" r="2.4" className="fill-white" />
      {/* wobbly mouth */}
      <path
        d="M58 88 q6 -6 12 0 q6 6 12 0"
        className="fill-none stroke-malam"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* sweat drop */}
      <path d="M108 30 q6 10 0 14 q-6 -4 0 -14z" className="fill-sky-400" />
      {/* question mark */}
      <text x="18" y="30" className="fill-ondel text-[28px] font-extrabold">
        ?
      </text>
    </motion.svg>
  );
}

/**
 * Where Google sends people back. In the linking popup it tells the opener the result and
 * closes; after a full-page sign-in that failed it shows why and what to do. The ?error the
 * auth server adds is read once and removed from the address bar (routes stay clean).
 */
export function GoogleDone() {
  const [code, setCode] = useState<string | null>(null);
  // Read once: the effect runs twice in dev, and the second run would see the cleaned URL
  // (no ?error) and bounce to /login before the message could be read.
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    const error = new URLSearchParams(window.location.search).get("error");
    window.history.replaceState(null, "", window.location.pathname);
    if (window.opener && window.opener !== window) {
      window.opener.postMessage({ type: "fkdm-google", error }, window.location.origin);
      window.close();
      return;
    }
    if (!error) {
      window.location.replace("/login");
      return;
    }
    setCode(error);
  }, []);

  if (!code)
    return (
      <main className="flex min-h-dvh items-center justify-center bg-krem p-6 dark:bg-night">
        <p className="font-semibold text-tinta/60 dark:text-white/60">Menghubungkan akun Google…</p>
      </main>
    );

  const info = errorInfo(code);
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-krem p-6 dark:bg-night">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 size-72 rounded-full bg-emas/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -bottom-24 size-72 rounded-full bg-ondel/15 blur-3xl"
      />

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-lg rounded-[2rem] border border-malam/10 bg-white/90 p-7 text-center shadow-[0_30px_80px_-40px_rgba(11,23,54,0.55)] backdrop-blur sm:p-10 dark:border-white/10 dark:bg-night-2/90"
      >
        <Image
          src="/logo-fkdm-dki.png"
          alt="FKDM Jakarta"
          width={40}
          height={40}
          className="mx-auto mb-2 size-10 object-contain"
        />
        <Mascot />

        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-malam sm:text-3xl dark:text-white">
          {info.title}
        </h1>
        <p className="mt-2 text-tinta/70 dark:text-white/70">{info.why}</p>

        <div className="mt-6 rounded-2xl bg-krem/70 p-5 text-left dark:bg-white/5">
          <p className="text-sm font-bold text-malam dark:text-white">Langkah selanjutnya</p>
          <ol className="mt-3 space-y-3">
            {info.steps.map((step, i) => (
              <li key={step} className="flex items-start gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-malam text-xs font-bold text-white tabular-nums dark:bg-emas dark:text-malam">
                  {i + 1}
                </span>
                <span className="text-sm leading-6 text-tinta dark:text-white/85">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/login"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-malam px-5 py-3.5 font-bold text-white transition hover:bg-malam-2 dark:bg-emas dark:text-malam dark:hover:bg-emas-2"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Masuk dengan ID Anggota
          </Link>
          {info.retry && (
            <button
              type="button"
              onClick={() => signInWithGoogle()}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-malam/15 px-5 py-3.5 font-bold text-malam transition hover:bg-malam/[0.04] dark:border-white/15 dark:text-white dark:hover:bg-white/5"
            >
              <RotateCcw className="size-4" aria-hidden="true" /> Coba lagi dengan Google
            </button>
          )}
        </div>

        <p className="mt-6 text-xs text-tinta/45 dark:text-white/45">
          Melapor ke admin? Sebutkan kode <span className="font-mono">{code}</span>
        </p>
      </motion.div>
    </main>
  );
}
