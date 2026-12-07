import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FkdmLogo } from "@/components/landing/logo";
import { GigiBalang, KawungPattern, KembangKelapa, Sparkle } from "@/components/landing/ornaments";
import { Monas, Skyline } from "@/components/landing/skyline";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk — FKDM Jakarta" };

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Night-city panel */}
      <aside className="relative isolate hidden overflow-hidden bg-malam text-white lg:flex lg:flex-col">
        <div className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_50%_120%,#3a2a6b_0%,#1c2f63_35%,#0b1736_72%)]" />
        <KembangKelapa className="absolute -top-28 -left-28 -z-10 size-96 animate-spin-slow opacity-25" />
        <Sparkle className="absolute top-40 right-[22%] size-4 animate-float text-emas" />
        <Sparkle className="absolute top-72 left-[18%] size-3 animate-float text-emas-2 [animation-delay:2s]" />

        <div className="relative px-14 pt-12">
          <Link href="/" className="inline-flex items-center gap-3">
            <FkdmLogo preload className="h-12" />
            <span className="text-xl font-extrabold">
              FKDM <span className="text-emas">Jakarta</span>
            </span>
          </Link>
        </div>

        <div className="relative px-14 pt-14 short:pt-8">
          <p className="text-xs font-bold tracking-[0.3em] text-emas uppercase">
            Portal Relawan & Petugas
          </p>
          <h2 className="mt-4 max-w-md text-4xl leading-tight font-extrabold text-balance xl:text-5xl">
            Selamat datang kembali,{" "}
            <span className="font-serif font-normal text-emas italic">penjaga Jakarta.</span>
          </h2>
          <ul className="mt-8 space-y-3 text-white/75 short:hidden">
            {[
              "Kirim laporan lengkap dengan lokasi dan foto",
              "Pantau tindak lanjut setiap laporan",
              "Satu akun untuk relawan dan petugas",
            ].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span className="size-2 rotate-45 bg-emas" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        {/* Monas stands on the skyline and fills the rest of the panel; its rings are not clipped. */}
        <div className="relative -z-[5] flex min-h-52 flex-1 flex-col justify-end">
          <Skyline id="login-city" className="h-44 w-full xl:h-52" monasClassName="hidden" />
          <Monas
            id="login-monas"
            rings={115}
            className="pointer-events-none absolute bottom-0 left-[68%] h-[calc(100%-2.5rem)] max-h-[620px] -translate-x-1/2"
          />
        </div>
        <div className="relative bg-ondel">
          <GigiBalang id="gb-login" className="absolute -top-px left-0 h-5 text-malam" />
          <div className="h-8" />
        </div>
      </aside>

      {/* Form */}
      <main className="relative isolate flex items-center justify-center overflow-hidden bg-krem px-5 py-12 sm:px-10">
        <KawungPattern id="kawung-login" className="-z-10 text-malam/[0.04]" />
        <div className="w-full max-w-md">
          <Link href="/" className="mb-10 flex items-center justify-center gap-3 lg:hidden">
            <FkdmLogo preload className="h-14" />
            <span className="text-xl font-extrabold text-malam">
              FKDM <span className="text-ondel">Jakarta</span>
            </span>
          </Link>
          <Suspense>
            <LoginForm />
          </Suspense>
          <p className="mt-8 text-center text-sm text-tinta/55">
            <Link href="/" className="font-semibold text-malam underline-offset-4 hover:underline">
              ← Kembali ke beranda
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
