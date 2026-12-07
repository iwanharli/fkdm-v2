import { ArrowRight, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { HERO_TEXT, MARQUEE } from "./content";
import { DaysToFiveHundred, Parallax, Reveal } from "./motion";
import { GigiBalang, KembangKelapa, Sparkle } from "./ornaments";
import { Skyline } from "./skyline";

// Fixed pseudo-random star field (same on server and client).
const hash = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};
const STARS = Array.from({ length: 80 }, (_, i) => ({
  left: hash(i + 1) * 100,
  top: hash(i + 101) * 60,
  size: hash(i + 201) > 0.85 ? 3 : hash(i + 301) > 0.5 ? 2 : 1.5,
  delay: hash(i + 401) * 3.2,
}));

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-malam text-white">
      {/* Night sky */}
      <div className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_50%_115%,#3a2a6b_0%,#1c2f63_32%,#0b1736_70%)]" />
      <div className="absolute inset-0 -z-10">
        {STARS.map((s) => (
          <span
            key={`${s.left}-${s.top}`}
            className="absolute animate-twinkle rounded-full bg-white"
            style={{
              left: `${s.left}%`,
              top: `${s.top}%`,
              width: s.size,
              height: s.size,
              animationDelay: `${s.delay}s`,
            }}
          />
        ))}
      </div>

      {/* Ondel-ondel crown sprays drifting in the corners */}
      <KembangKelapa className="absolute -top-28 -left-28 -z-10 size-64 animate-spin-slow opacity-20 sm:size-[26rem] sm:opacity-30" />
      <KembangKelapa
        className="absolute top-40 -right-28 -z-10 hidden size-72 animate-spin-slower opacity-20 sm:block"
        petals="var(--color-krem)"
        accent="var(--color-emas)"
      />
      <Sparkle className="absolute top-32 left-[12%] -z-10 size-4 animate-float text-emas" />
      <Sparkle className="absolute top-56 right-[18%] -z-10 size-3 animate-float text-emas-2 [animation-delay:2s]" />

      <div className="mx-auto max-w-7xl px-5 pt-36 pb-4 text-center sm:px-8 sm:pt-44">
        <Reveal>
          <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-emas/40 bg-emas/10 px-4 py-1.5 text-xs font-semibold tracking-wide text-emas-2 sm:text-sm">
            <Sparkles className="size-4" aria-hidden="true" />
            Menuju 500 Tahun Jakarta · 22 Juni 2027
            <span className="hidden text-white/70 sm:inline">
              · <DaysToFiveHundred />
            </span>
          </p>
        </Reveal>

        <Reveal delay={0.1}>
          <h1 className="mx-auto mt-7 max-w-4xl text-4xl leading-[1.05] font-extrabold tracking-tight text-balance sm:text-6xl lg:text-7xl">
            Jaga Jakarta,
            <br />
            mulai dari{" "}
            <span className="relative inline-block font-serif font-normal text-emas italic">
              lingkungan kita
              <svg
                viewBox="0 0 300 14"
                aria-hidden="true"
                className="absolute -bottom-2 left-0 w-full text-ondel"
                preserveAspectRatio="none"
              >
                <path
                  d="M2 9C70 3 160 2 298 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            .
          </h1>
        </Reveal>

        <Reveal delay={0.2}>
          <p className="mx-auto mt-7 max-w-2xl text-base leading-relaxed text-pretty text-white/75 sm:text-lg">
            {HERO_TEXT}
          </p>
        </Reveal>

        <Reveal delay={0.3}>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/reports/new"
              className="group inline-flex items-center gap-2 rounded-full bg-emas px-7 py-4 text-base font-bold text-malam shadow-[0_12px_40px_-10px_var(--color-emas)] transition hover:-translate-y-0.5 hover:bg-emas-2"
            >
              Lapor Sekarang
              <ArrowRight
                className="size-5 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/5 px-7 py-4 text-base font-semibold text-white backdrop-blur transition hover:border-white/50 hover:bg-white/10"
            >
              Masuk Area Relawan
            </Link>
          </div>
        </Reveal>

        <Reveal delay={0.4}>
          <ul className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-white/65">
            <li className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-kelapa" aria-hidden="true" /> Satu pintu laporan
            </li>
            <li className="flex items-center gap-2">
              <MapPin className="size-4 text-ondel" aria-hidden="true" /> 267 kelurahan di seluruh
              Jakarta
            </li>
            <li className="flex items-center gap-2">
              <Sparkles className="size-4 text-emas" aria-hidden="true" /> Cepat, tepat, rahasia
            </li>
          </ul>
        </Reveal>
      </div>

      <Parallax speed={0.12} className="relative -mb-1">
        <Skyline className="h-[220px] w-full sm:h-[320px] lg:aspect-[1440/345] lg:h-auto lg:min-h-[380px]" />
      </Parallax>

      {/* Gigi balang trim, then the category marquee */}
      <div className="relative bg-ondel">
        <GigiBalang id="gb-hero" className="absolute -top-px left-0 h-6 text-malam" />
        <div className="flex overflow-hidden pt-9 pb-4" aria-hidden="true">
          <div className="flex shrink-0 animate-marquee items-center gap-10 pr-10 whitespace-nowrap">
            {/* The list is rendered twice so the -50% scroll loops seamlessly. */}
            {[...MARQUEE.map((m) => `a:${m}`), ...MARQUEE.map((m) => `b:${m}`)].map((key) => (
              <span
                key={key}
                className="flex items-center gap-10 text-lg font-bold tracking-wide text-white/95 uppercase"
              >
                {key.slice(2)}
                <KembangKelapa
                  className="size-7"
                  petals="var(--color-emas)"
                  accent="var(--color-krem)"
                />
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
