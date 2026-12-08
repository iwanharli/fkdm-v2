import { MISSIONS, VISION } from "./content";
import { Reveal } from "./motion";
import { GigiBalang, KawungPattern, KembangKelapa } from "./ornaments";
import { SectionHeading } from "./section-heading";

export function Vision() {
  return (
    <section
      id="visi-misi"
      className="relative isolate scroll-mt-20 overflow-hidden bg-krem py-24 dark:bg-night sm:py-32"
    >
      <GigiBalang id="gb-vision" className="absolute top-0 left-0 h-6 text-malam" />
      <KawungPattern
        id="kawung-vision"
        className="-z-10 text-malam/[0.04] dark:text-white/[0.03]"
      />

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Visi & Misi"
          title="Untuk Jakarta yang aman, tangguh, dan harmonis"
        />

        <Reveal className="relative mx-auto mt-14 max-w-4xl">
          <figure className="relative overflow-hidden rounded-[2rem] bg-malam px-8 py-14 ring-white/10 dark:ring-1 text-center text-white sm:px-16">
            <KembangKelapa className="absolute -top-24 -left-24 size-48 animate-spin-slow opacity-20" />
            <KembangKelapa className="absolute -right-24 -bottom-24 size-48 animate-spin-slower opacity-20" />
            <p className="text-xs font-bold tracking-[0.3em] text-emas uppercase">Visi</p>
            <blockquote className="relative mt-5 font-serif text-3xl leading-snug text-balance italic sm:text-4xl">
              “{VISION}”
            </blockquote>
          </figure>
        </Reveal>

        <ol className="mx-auto mt-10 grid max-w-5xl gap-4 sm:grid-cols-2">
          {MISSIONS.map((m, i) => (
            <Reveal key={m} delay={i * 0.08}>
              <li className="flex h-full gap-5 rounded-2xl bg-white p-6 shadow-[0_16px_40px_-28px_rgba(11,23,54,0.5)] dark:bg-night-2 dark:shadow-none dark:ring-1 dark:ring-white/10">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ondel text-lg font-extrabold text-white">
                  {i + 1}
                </span>
                <p className="leading-relaxed text-tinta/80 dark:text-white/75">{m}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
