import { EARLY_WARNING, INCIDENT_REPORTS } from "./content";
import { Reveal } from "./motion";
import { KembangKelapa } from "./ornaments";
import { Accent, SectionHeading } from "./section-heading";

export function Categories() {
  return (
    <section
      id="kategori"
      className="relative isolate scroll-mt-20 overflow-hidden bg-white py-24 dark:bg-night-2 sm:py-32"
    >
      <KembangKelapa className="absolute -top-28 -left-28 -z-10 size-96 animate-spin-slower opacity-10" />

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Kategori Laporan"
          title={
            <>
              Dipetakan per <Accent className="text-ondel dark:text-[#ff7b86]">bidang</Accent>,
              ditangani per <Accent className="text-kelapa">seksi</Accent>
            </>
          }
        >
          Dua jenis laporan: informasi awal tentang potensi ancaman, dan laporan kejadian di
          lingkungan kelurahan atau kecamatan.
        </SectionHeading>

        <div className="mt-16 grid gap-8 lg:grid-cols-5">
          <Reveal className="lg:col-span-3">
            <div className="h-full rounded-[2rem] bg-malam p-7 text-white ring-white/10 sm:p-10 dark:ring-1">
              <p className="text-xs font-bold tracking-[0.25em] text-emas uppercase">
                {EARLY_WARNING.code}
              </p>
              <h3 className="mt-2 text-3xl font-extrabold">{EARLY_WARNING.name}</h3>
              <p className="mt-2 text-white/65">{EARLY_WARNING.description}</p>
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {EARLY_WARNING.fields.map((f) => (
                  <div
                    key={f.name}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.07]"
                  >
                    <p className="flex items-center gap-3 font-bold">
                      <span
                        className="size-3 rounded-full ring-4 ring-white/5"
                        style={{ background: f.color }}
                      />
                      {f.name}
                    </p>
                    <ul className="mt-3 flex flex-wrap gap-1.5">
                      {f.items.map((it) => (
                        <li
                          key={it}
                          className="rounded-full bg-white/[0.07] px-2.5 py-1 text-xs text-white/75"
                        >
                          {it}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>

          <Reveal className="lg:col-span-2" delay={0.15}>
            <div className="h-full rounded-[2rem] border border-malam/10 bg-krem p-7 sm:p-10 dark:border-white/10 dark:bg-night">
              <p className="text-xs font-bold tracking-[0.25em] text-ondel uppercase">
                {INCIDENT_REPORTS.code}
              </p>
              <h3 className="mt-2 text-3xl font-extrabold text-malam dark:text-white">
                {INCIDENT_REPORTS.name}
              </h3>
              <p className="mt-2 text-tinta/65 dark:text-white/60">
                {INCIDENT_REPORTS.description}
              </p>
              <ul className="mt-8 space-y-4">
                {INCIDENT_REPORTS.sections.map((s) => (
                  <li
                    key={s.name}
                    className="flex gap-4 rounded-2xl bg-white p-5 shadow-[0_12px_30px_-20px_rgba(11,23,54,0.4)] dark:bg-night-2 dark:shadow-none dark:ring-1 dark:ring-white/10 transition hover:translate-x-1"
                  >
                    <span
                      className="mt-1 h-10 w-1.5 shrink-0 rounded-full"
                      style={{ background: s.color }}
                    />
                    <span>
                      <span className="block font-extrabold text-malam dark:text-white">
                        Seksi {s.name}
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-tinta/65 dark:text-white/60">
                        {s.text}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
