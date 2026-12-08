import { Bell, Camera, LogIn, PenLine } from "lucide-react";
import { STEPS } from "./content";
import { Reveal } from "./motion";
import { GigiBalang, KawungPattern } from "./ornaments";
import { Accent, SectionHeading } from "./section-heading";

const ICONS = [LogIn, PenLine, Camera, Bell];

export function HowTo() {
  return (
    <section
      id="cara-lapor"
      className="relative isolate scroll-mt-20 overflow-hidden bg-krem py-24 dark:bg-night sm:py-32"
    >
      <GigiBalang id="gb-howto" className="absolute top-0 left-0 h-6 text-malam" />
      <KawungPattern id="kawung-howto" className="-z-10 text-ondel/[0.05] dark:text-white/[0.03]" />

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Cara Melapor"
          title={
            <>
              Empat langkah,{" "}
              <Accent className="text-ondel dark:text-[#ff7b86]">kurang dari lima menit</Accent>
            </>
          }
        >
          Dari HP atau komputer, pelapor bisa mengirim laporan lengkap dengan lokasi dan foto.
        </SectionHeading>

        <ol className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => {
            const Icon = ICONS[i] ?? LogIn;
            return (
              <Reveal key={s.title} delay={i * 0.1}>
                <li className="group relative h-full rounded-3xl bg-malam p-7 text-white transition duration-500 hover:-translate-y-1.5 dark:bg-night-2 dark:ring-1 dark:ring-white/10">
                  <span className="absolute -top-4 right-6 font-serif text-7xl leading-none text-emas/25 italic transition group-hover:text-emas/45">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="inline-flex size-12 items-center justify-center rounded-xl bg-emas text-malam">
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <h3 className="mt-6 text-lg font-extrabold">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/70">{s.text}</p>
                  <span className="absolute inset-x-7 bottom-0 h-1 origin-left scale-x-0 rounded-full bg-gradient-to-r from-emas to-ondel transition duration-500 group-hover:scale-x-100" />
                </li>
              </Reveal>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
