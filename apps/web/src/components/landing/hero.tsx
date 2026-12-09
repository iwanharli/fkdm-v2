import { ArrowRight, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { HERO_TEXT, MARQUEE } from "./content";
import { DaySky, SelamatDatang } from "./daylight";
import { DaysToFiveHundred, Parallax } from "./motion";
import { GigiBalang, KembangKelapa, Sparkle } from "./ornaments";
import { SectionLink } from "./section-link";
import { Monas, Skyline } from "./skyline";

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
    <section className="relative isolate flex flex-col overflow-hidden bg-langit text-malam dark:bg-malam dark:text-white">
      {/* Light theme: morning over Bundaran HI. Dark theme: night sky with stars. */}
      <div className="dark:hidden">
        <DaySky />
      </div>
      <div className="absolute inset-0 -z-20 hidden bg-[radial-gradient(ellipse_at_50%_115%,#3a2a6b_0%,#1c2f63_32%,#0b1736_70%)] dark:block" />
      <div className="absolute inset-0 -z-10 hidden dark:block">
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
      <KembangKelapa className="absolute -top-28 -left-28 -z-10 size-64 animate-spin-slow opacity-15 sm:size-[26rem] sm:opacity-20 dark:opacity-20 dark:sm:opacity-30" />
      <KembangKelapa
        className="absolute top-40 -right-28 -z-10 hidden size-72 animate-spin-slower opacity-20 sm:dark:block"
        petals="var(--color-krem)"
        accent="var(--color-emas)"
      />
      <Sparkle className="absolute top-32 left-[12%] -z-10 size-4 animate-float text-ondel/60 dark:text-emas" />
      <Sparkle className="absolute top-56 right-[18%] -z-10 hidden size-3 animate-float text-emas-2 [animation-delay:2s] dark:block" />

      {/*
        First screen: text and skyline fill it, leaving just the gigi balang trim at the bottom edge;
        the category marquee below it shows once the page is scrolled. Below lg the text sits above the skyline,
        Monas in its centre. From lg the text is a left column and a large Monas stands on the right.
      */}
      <div className="relative flex min-h-[calc(100svh-2rem)] flex-col">
        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-5 pt-24 pb-6 text-center sm:px-8 lg:pb-[13svh] lg:text-left">
          <div className="lg:max-w-[38rem] xl:max-w-[42rem]">
            {/* CSS, not Reveal: it runs from the first paint instead of waiting for hydration. */}
            <div className="rise">
              <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-ondel/25 bg-white/60 px-4 py-1.5 text-xs font-semibold tracking-wide text-ondel-2 shadow-sm backdrop-blur sm:text-sm dark:border-emas/40 dark:bg-emas/10 dark:text-emas-2 dark:shadow-none">
                <Sparkles className="size-4" aria-hidden="true" />
                Menuju 500 Tahun Jakarta · 22 Juni 2027
                <span className="hidden text-malam/60 sm:inline dark:text-white/70">
                  · <DaysToFiveHundred />
                </span>
              </p>
            </div>

            <div className="rise" style={{ animationDelay: "60ms" }}>
              <h1 className="mx-auto mt-6 max-w-4xl text-4xl leading-[1.05] font-extrabold tracking-tight text-balance sm:text-6xl lg:mx-0 short:sm:text-5xl short:lg:text-5xl xl:[@media(min-height:900px)]:text-7xl">
                Jaga Jakarta,
                <br />
                mulai dari{" "}
                <span className="relative inline-block font-serif font-normal text-ondel italic dark:text-emas">
                  lingkungan kita
                  <svg
                    viewBox="0 0 300 14"
                    aria-hidden="true"
                    className="absolute -bottom-2 left-0 w-full text-emas dark:text-ondel"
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
            </div>

            <div className="rise" style={{ animationDelay: "120ms" }}>
              <p className="mx-auto mt-6 max-w-3xl text-[0.95rem] lg:mx-0 lg:max-w-xl leading-relaxed text-pretty text-malam/75 sm:text-lg dark:text-white/75 short:mt-4 short:sm:text-base">
                {HERO_TEXT}
              </p>
            </div>

            <div className="rise" style={{ animationDelay: "180ms" }}>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 lg:justify-start short:mt-5">
                <Link
                  href="/login"
                  className="group inline-flex items-center gap-2 rounded-full bg-emas px-5 py-3.5 text-[0.95rem] font-bold sm:px-7 sm:py-4 sm:text-base text-malam shadow-[0_12px_40px_-10px_var(--color-emas)] transition hover:-translate-y-0.5 hover:bg-emas-2"
                >
                  Masuk untuk melapor
                  <ArrowRight
                    className="size-5 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
                {/* Secondary: learn how before signing in, not a second way into the same page. */}
                <SectionLink
                  id="cara-lapor"
                  className="inline-flex items-center gap-2 rounded-full border border-malam/15 bg-white/60 px-5 py-3.5 text-[0.95rem] font-semibold text-malam backdrop-blur transition hover:border-malam/30 hover:bg-white/90 sm:px-7 sm:py-4 sm:text-base dark:border-white/25 dark:bg-white/5 dark:text-white dark:hover:border-white/50 dark:hover:bg-white/10"
                >
                  Lihat cara melapor
                </SectionLink>
              </div>
            </div>

            <div className="rise" style={{ animationDelay: "240ms" }}>
              <ul className="mt-7 hidden flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm font-medium text-malam/70 sm:flex lg:justify-start short:hidden dark:font-normal dark:text-white/65">
                <li className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-kelapa" aria-hidden="true" /> Satu pintu
                  laporan
                </li>
                <li className="flex items-center gap-2">
                  <MapPin className="size-4 text-ondel" aria-hidden="true" /> 267 kelurahan di
                  seluruh Jakarta
                </li>
                <li className="flex items-center gap-2">
                  <Sparkles className="size-4 text-emas" aria-hidden="true" /> Cepat, tepat, rahasia
                </li>
              </ul>
            </div>
          </div>
        </div>

        <Parallax
          speed={0.12}
          className="relative -mb-1 lg:absolute lg:inset-x-0 lg:-bottom-1 lg:mb-0"
        >
          <div className="hidden dark:block">
            <Skyline
              className="h-[clamp(180px,30svh,420px)] min-h-[12vw] w-full overflow-visible sm:h-[clamp(200px,32svh,420px)] lg:h-[clamp(170px,26svh,320px)]"
              monasClassName="lg:hidden"
            />
            <Monas className="pointer-events-none absolute bottom-0 left-[75%] hidden h-[min(calc(100svh-230px),660px)] -translate-x-1/2 lg:block xl:left-[73%]" />
          </div>
          {/* By day the Selamat Datang monument stands where Monas stands at night. */}
          <div className="dark:hidden">
            <Skyline
              id="skyline-day"
              day
              className="h-[clamp(180px,30svh,420px)] min-h-[12vw] w-full overflow-visible sm:h-[clamp(200px,32svh,420px)] lg:h-[clamp(170px,26svh,320px)]"
              monasClassName="hidden"
            />
            <SelamatDatang className="pointer-events-none absolute bottom-0 left-1/2 h-[clamp(190px,31svh,330px)] -translate-x-1/2 lg:left-[75%] lg:h-[min(calc(100svh-210px),680px)] xl:left-[73%]" />
          </div>
        </Parallax>
      </div>

      {/* Gigi balang trim, then the category marquee */}
      <div className="relative bg-ondel">
        <GigiBalang
          id="gb-hero"
          className="absolute -top-px left-0 h-6 text-[#6f8fae] dark:text-malam"
        />
        <div className="flex overflow-hidden pt-8 pb-5" aria-hidden="true">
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
