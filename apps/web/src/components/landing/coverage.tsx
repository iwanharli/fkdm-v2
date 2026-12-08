import { COVERAGE } from "./content";
import { CITY_LABELS, MAP_DOTS, MAP_SIZE, VILLAGE_POINTS } from "./jakarta-map-data";
import { CountUp, Reveal } from "./motion";
import { GigiBalang } from "./ornaments";
import { Accent, SectionHeading } from "./section-heading";

const CITY_COLOR: Record<number, string> = {
  71: "#f5b82e",
  72: "#4f7bd9",
  73: "#2a9d6f",
  74: "#d62839",
  75: "#8e6bd8",
};

export function Coverage() {
  return (
    <section
      id="wilayah"
      className="relative isolate scroll-mt-20 overflow-hidden bg-malam py-24 text-white sm:py-32"
    >
      <GigiBalang
        id="gb-coverage"
        className="absolute top-0 left-0 h-6 text-white dark:text-night-2"
      />

      <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-2">
        <div>
          <SectionHeading
            dark
            className="text-left lg:mx-0"
            eyebrow="Jangkauan"
            title={
              <>
                Dari <Accent className="text-emas">ujung utara</Accent> hingga selatan Jakarta
              </>
            }
          >
            Pelapor FKDM tersebar di seluruh wilayah administrasi. Setiap laporan tercatat lengkap
            dengan kelurahan dan titik lokasinya.
          </SectionHeading>

          <dl className="mt-12 grid grid-cols-3 gap-4">
            {COVERAGE.map((c, i) => (
              <Reveal key={c.label} delay={i * 0.12}>
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                  <dd className="text-4xl font-extrabold text-emas sm:text-5xl">
                    <CountUp value={c.value} />
                  </dd>
                  <dt className="mt-2 text-xs font-medium text-white/65 sm:text-sm">{c.label}</dt>
                </div>
              </Reveal>
            ))}
          </dl>
          <p className="mt-4 text-xs text-white/45">
            Peta menampilkan wilayah daratan; Kepulauan Seribu termasuk dalam hitungan.
          </p>
        </div>

        <Reveal delay={0.15}>
          <figure className="relative mx-auto max-w-xl">
            <div className="absolute inset-[12%] -z-10 rounded-full bg-emas/10 blur-3xl" />
            <svg
              viewBox={`0 0 ${MAP_SIZE.width} ${MAP_SIZE.height}`}
              className="w-full"
              role="img"
              aria-label="Peta titik lima kota administrasi Jakarta"
            >
              <g>
                {MAP_DOTS.map(([x, y, city]) => (
                  <circle
                    key={`${x}-${y}`}
                    cx={x}
                    cy={y}
                    r="5.6"
                    fill={CITY_COLOR[city]}
                    opacity="0.55"
                  />
                ))}
              </g>
              <g fill="#fff4d1">
                {VILLAGE_POINTS.map(([x, y], i) => (
                  <g key={`${x}-${y}`}>
                    <circle cx={x} cy={y} r="3.2" opacity="0.9" />
                    {i % 9 === 0 && (
                      <circle
                        cx={x}
                        cy={y}
                        r="30"
                        fill="none"
                        stroke="var(--color-emas)"
                        strokeWidth="2"
                        className="animate-radar [transform-box:fill-box] [transform-origin:center]"
                        style={{ animationDelay: `${(i % 7) * 0.5}s` }}
                      />
                    )}
                  </g>
                ))}
              </g>
              <g className="text-[26px] font-bold" fill="#ffffff">
                {CITY_LABELS.map((c) => (
                  <text
                    key={c.name}
                    x={c.x}
                    y={c.y}
                    textAnchor="middle"
                    paintOrder="stroke"
                    stroke="#0b1736"
                    strokeWidth="8"
                    strokeLinejoin="round"
                  >
                    {c.name.replace("Jakarta ", "")}
                  </text>
                ))}
              </g>
            </svg>
            <figcaption className="sr-only">
              Jakarta Pusat, Utara, Barat, Selatan, dan Timur dengan titik setiap kelurahan.
            </figcaption>
          </figure>
        </Reveal>
      </div>
    </section>
  );
}
