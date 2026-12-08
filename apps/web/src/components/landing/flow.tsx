"use client";

import { motion } from "motion/react";
import { FLOW } from "./content";
import { GigiBalang } from "./ornaments";
import { Accent, SectionHeading } from "./section-heading";

const ease = [0.22, 1, 0.36, 1] as const;

export function Flow() {
  return (
    <section
      id="alur"
      className="relative isolate scroll-mt-20 overflow-hidden bg-malam py-24 text-white sm:py-32"
    >
      <GigiBalang
        id="gb-flow"
        flip={false}
        className="absolute top-0 left-0 h-6 text-krem dark:text-night"
      />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_20%_20%,rgba(245,184,46,0.12),transparent_40%),radial-gradient(circle_at_80%_80%,rgba(214,40,57,0.15),transparent_45%)]" />

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          dark
          eyebrow="Satu Pintu Laporan"
          title={
            <>
              Satu laporan, <Accent className="text-emas">diteruskan</Accent> ke pihak yang tepat
            </>
          }
        >
          Setiap laporan masuk lewat satu pintu, lalu diteruskan berjenjang dari kelurahan hingga
          Provinsi, dan dipetakan menurut kategorinya agar penanganan lebih cepat dan terarah.
        </SectionHeading>

        <div className="relative mt-20">
          {/* Track and animated fill: horizontal on desktop, vertical on mobile */}
          <div className="absolute top-8 right-[10%] left-[10%] hidden h-1 rounded-full bg-white/10 lg:block" />
          <motion.div
            className="absolute top-8 left-[10%] hidden h-1 w-[80%] origin-left rounded-full bg-gradient-to-r from-emas via-ondel to-emas lg:block"
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true, margin: "-120px" }}
            transition={{ duration: 1.8, ease }}
          />
          <div className="absolute top-0 bottom-0 left-8 w-1 rounded-full bg-white/10 lg:hidden" />
          <motion.div
            className="absolute top-0 bottom-0 left-8 w-1 origin-top rounded-full bg-gradient-to-b from-emas via-ondel to-emas lg:hidden"
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true, margin: "-120px" }}
            transition={{ duration: 1.8, ease }}
          />

          <ol className="relative grid gap-10 lg:grid-cols-5 lg:gap-4">
            {FLOW.map((f, i) => (
              <motion.li
                key={f.level}
                className="flex items-start gap-5 lg:flex-col lg:items-center lg:text-center"
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-120px" }}
                transition={{ duration: 0.6, delay: 0.25 + i * 0.3, ease }}
              >
                <span className="relative flex size-17 shrink-0 items-center justify-center">
                  <span className="absolute inset-0 rotate-45 rounded-2xl border-2 border-emas bg-malam-2 shadow-[0_0_30px_-6px_var(--color-emas)]" />
                  <span className="relative text-xl font-extrabold text-emas">{i + 1}</span>
                </span>
                <span>
                  <span className="block text-xl font-extrabold">{f.level}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-white/65">{f.note}</span>
                </span>
              </motion.li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
