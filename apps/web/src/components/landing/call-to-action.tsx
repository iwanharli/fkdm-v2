import { ArrowRight, Smartphone } from "lucide-react";
import Link from "next/link";
import { Reveal } from "./motion";
import { KembangKelapa, Sparkle } from "./ornaments";

export function CallToAction() {
  return (
    <section className="bg-krem px-5 dark:bg-night pb-24 sm:px-8 sm:pb-32">
      <Reveal className="mx-auto max-w-6xl">
        <div className="relative isolate overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-ondel via-ondel-2 to-[#7a1530] px-8 py-16 text-center text-white sm:px-16 sm:py-20">
          <KembangKelapa
            className="absolute -top-20 -right-20 -z-10 size-80 animate-spin-slow opacity-40"
            petals="var(--color-emas)"
            accent="var(--color-krem)"
          />
          <KembangKelapa
            className="absolute -bottom-24 -left-24 -z-10 size-80 animate-spin-slower opacity-30"
            petals="var(--color-krem)"
            accent="var(--color-emas)"
          />
          <Sparkle className="absolute top-10 left-[15%] size-5 animate-float text-emas" />
          <Sparkle className="absolute right-[20%] bottom-12 size-4 animate-float text-emas-2 [animation-delay:1.5s]" />

          <h2 className="mx-auto max-w-3xl text-3xl leading-tight font-extrabold text-balance sm:text-5xl">
            Melihat gejala yang janggal di lingkungan Anda?
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-white/85">
            Satu laporan dini bisa mencegah masalah besar. Laporkan sekarang, FKDM akan
            meneruskannya ke pihak yang berwenang.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/login"
              className="group inline-flex items-center gap-2 rounded-full bg-emas px-7 py-4 font-bold text-malam transition hover:-translate-y-0.5 hover:bg-emas-2"
            >
              Masuk untuk melapor
              <ArrowRight
                className="size-5 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/30 px-6 py-4 text-sm font-semibold text-white/90">
              <Smartphone className="size-5" aria-hidden="true" /> Aplikasi Android segera hadir
            </span>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
