import { cn } from "@/lib/utils";

/**
 * Gigi balang: the serrated wooden trim along the eaves of a Betawi house.
 * Tiles horizontally; `flip` points the teeth upward for the top edge of a section.
 */
export function GigiBalang({
  className,
  flip = false,
  id,
}: {
  className?: string;
  flip?: boolean;
  id: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={cn("block h-7 w-full", flip && "rotate-180", className)}
      preserveAspectRatio="none"
    >
      <defs>
        <pattern id={id} width="44" height="28" patternUnits="userSpaceOnUse">
          {/* Tooth with a round cut-out. */}
          <path
            fill="currentColor"
            fillRule="evenodd"
            d="M0 0H44V7L22 27L0 7Z M22 12.5a3.5 3.5 0 1 0 0.01 0Z"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/**
 * Kembang kelapa: the spray of paper flowers crowning an ondel-ondel,
 * drawn as alternating long and short stems with four-petal blossoms.
 */
export function KembangKelapa({
  className,
  petals = "var(--color-emas)",
  accent = "var(--color-ondel)",
}: {
  className?: string;
  petals?: string;
  accent?: string;
}) {
  const stems = Array.from({ length: 16 }, (_, i) => {
    const angle = (i / 16) * Math.PI * 2;
    const long = i % 2 === 0;
    const r = long ? 92 : 64;
    return {
      x: 100 + Math.cos(angle) * r,
      y: 100 + Math.sin(angle) * r,
      long,
      rotate: (angle * 180) / Math.PI,
    };
  });
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className={className}>
      {stems.map((s) => (
        <g key={`${s.x}-${s.y}`}>
          <line
            x1="100"
            y1="100"
            x2={s.x}
            y2={s.y}
            stroke={petals}
            strokeOpacity="0.55"
            strokeWidth="1.4"
          />
          <g transform={`translate(${s.x} ${s.y}) rotate(${s.rotate})`}>
            {[0, 90, 180, 270].map((r) => (
              <ellipse
                key={r}
                rx={s.long ? 6 : 4.5}
                ry={s.long ? 2.6 : 2}
                cx={s.long ? 5 : 3.8}
                transform={`rotate(${r})`}
                fill={s.long ? petals : accent}
              />
            ))}
            <circle r={s.long ? 2.4 : 1.8} fill={s.long ? accent : petals} />
          </g>
        </g>
      ))}
      <circle cx="100" cy="100" r="16" fill="none" stroke={petals} strokeWidth="1.5" />
      <circle cx="100" cy="100" r="7" fill={accent} />
    </svg>
  );
}

/** Kawung-style batik motif used as a faint background texture. */
export function KawungPattern({ className, id }: { className?: string; id: string }) {
  return (
    <svg
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 h-full w-full", className)}
    >
      <defs>
        <pattern id={id} width="56" height="56" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1.2">
            <ellipse cx="28" cy="14" rx="7" ry="12" />
            <ellipse cx="28" cy="42" rx="7" ry="12" />
            <ellipse cx="14" cy="28" rx="12" ry="7" />
            <ellipse cx="42" cy="28" rx="12" ry="7" />
          </g>
          <circle cx="28" cy="28" r="2" fill="currentColor" />
          <circle cx="0" cy="0" r="2" fill="currentColor" />
          <circle cx="56" cy="56" r="2" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** Four-point sparkle for small accents. */
export function Sparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        fill="currentColor"
        d="M12 0c.7 6.6 4.8 10.7 12 12-7.2 1.3-11.3 5.4-12 12-.7-6.6-4.8-10.7-12-12C7.2 10.7 11.3 6.6 12 0Z"
      />
    </svg>
  );
}

/** FKDM mark: the Monas flame inside a badge with a gigi balang edge. */
export function FkdmMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 44" aria-hidden="true" className={className}>
      <path d="M4 2h32a2 2 0 0 1 2 2v28H2V4a2 2 0 0 1 2-2Z" fill="var(--color-malam-2)" />
      <path d="M2 32h36l-4.5 6-4.5-6-4.5 6-4.5-6-4.5 6-4.5-6-4.5 6Z" fill="var(--color-emas)" />
      <path d="M17.5 29h5l-.8-12h-3.4Z" fill="var(--color-krem)" />
      <path d="M15.5 30h9v2h-9Z" fill="var(--color-krem)" />
      <path d="M20 16c-3.6-2.6-2.6-6.2 0-10 2.6 3.8 3.6 7.4 0 10Z" fill="var(--color-emas)" />
    </svg>
  );
}
