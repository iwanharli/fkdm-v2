import { Lock, Target, Zap } from "lucide-react";
import { ABOUT_TEXT, PILLARS } from "./content";
import { Reveal } from "./motion";
import { KawungPattern, KembangKelapa } from "./ornaments";
import { Accent, SectionHeading } from "./section-heading";

const ICONS = [Zap, Target, Lock];
const TONES = ["bg-ondel", "bg-kelapa", "bg-malam dark:bg-emas dark:text-malam"];

export function About() {
  return (
    <section
      id="tentang"
      className="relative isolate scroll-mt-20 overflow-hidden bg-krem py-24 dark:bg-night sm:py-32"
    >
      <KawungPattern id="kawung-about" className="-z-10 text-malam/[0.05] dark:text-white/[0.03]" />
      <KembangKelapa className="absolute -right-24 -bottom-24 -z-10 size-96 animate-spin-slow opacity-15" />

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Tentang FKDM Jakarta"
          title={
            <>
              Garda terdepan{" "}
              <Accent className="text-ondel dark:text-[#ff7b86]">deteksi dini</Accent> Ibu Kota
            </>
          }
        >
          {ABOUT_TEXT}
        </SectionHeading>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {PILLARS.map((p, i) => {
            const Icon = ICONS[i] ?? Zap;
            return (
              <Reveal key={p.title} delay={i * 0.12}>
                <article className="group relative h-full overflow-hidden rounded-3xl border border-malam/10 bg-white p-8 shadow-[0_20px_50px_-30px_rgba(11,23,54,0.45)] dark:border-white/10 dark:bg-night-2 dark:shadow-[0_24px_60px_-30px_rgba(0,0,0,0.7)] transition duration-500 hover:-translate-y-1.5 hover:shadow-[0_30px_60px_-30px_rgba(11,23,54,0.6)]">
                  <div className="absolute -top-10 -right-10 size-32 rounded-full bg-emas/15 transition dark:bg-emas/10 duration-500 group-hover:scale-150" />
                  <span
                    className={`relative inline-flex size-14 items-center justify-center rounded-2xl text-white ${TONES[i]}`}
                  >
                    <Icon className="size-7" aria-hidden="true" />
                  </span>
                  <h3 className="relative mt-6 text-2xl font-extrabold text-malam dark:text-white">
                    {p.title}
                  </h3>
                  <p className="relative mt-3 leading-relaxed text-tinta/70 dark:text-white/65">
                    {p.text}
                  </p>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
