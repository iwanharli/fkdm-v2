// Jakarta skyline with Monas at the center. Pure SVG + CSS animation (server component).
// Buildings come from a fixed seed so server and client render the same shapes.
// The canvas is twice as wide as a desktop screen and drawn with "slice", so a short, wide box
// crops the sides rather than the top: the Monas flame stays visible down to a 2880:345 box.

const W = 2880;
const GROUND = 420;

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

type Building = { x: number; w: number; h: number; roof: "flat" | "spire" | "step" };

function buildRow(seed: number, minH: number, maxH: number, gapAroundMonas: number): Building[] {
  const rand = seeded(seed);
  const out: Building[] = [];
  let x = -20;
  while (x < W) {
    const w = 34 + Math.floor(rand() * 58);
    const nearMonas = Math.abs(x + w / 2 - W / 2) < gapAroundMonas;
    const h = nearMonas ? minH * 0.55 : minH + Math.floor(rand() * (maxH - minH));
    const r = rand();
    out.push({ x, w, h, roof: r > 0.82 ? "spire" : r > 0.6 ? "step" : "flat" });
    x += w + Math.floor(rand() * 10);
  }
  return out;
}

/** Front-row building colour by day; the hero's bottom trim matches it. */
export const DAY_FRONT = "#6f8fae";

const BACK = buildRow(7, 130, 300, 90);
const FRONT = buildRow(42, 70, 200, 150);

function buildingPath({ x, w, h, roof }: Building) {
  const top = GROUND - h;
  if (roof === "spire") {
    const cx = x + w / 2;
    return `M${x} ${GROUND}V${top}H${cx - 4}L${cx} ${top - 26}L${cx + 4} ${top}H${x + w}V${GROUND}Z`;
  }
  if (roof === "step") {
    const s = Math.min(12, w / 4);
    return `M${x} ${GROUND}V${top + 14}H${x + s}V${top}H${x + w - s}V${top + 14}H${x + w}V${GROUND}Z`;
  }
  return `M${x} ${GROUND}V${top}H${x + w}V${GROUND}Z`;
}

function windows(b: Building, seed: number) {
  const rand = seeded(seed);
  const cells: { x: number; y: number; delay: number }[] = [];
  for (let y = GROUND - b.h + 20; y < GROUND - 14; y += 16) {
    for (let x = b.x + 7; x < b.x + b.w - 8; x += 12) {
      if (rand() > 0.72) cells.push({ x, y, delay: Math.round(rand() * 6000) });
    }
  }
  return cells;
}

/** Gradients used by the monument; `id` keeps two drawings on one page from sharing ids. */
function MonasDefs({ id }: { id: string }) {
  return (
    <>
      <linearGradient id={`${id}-flame`} x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#f5b82e" />
        <stop offset="0.6" stopColor="#ffd77a" />
        <stop offset="1" stopColor="#fff4d1" />
      </linearGradient>
      <radialGradient id={`${id}-glow`}>
        <stop offset="0" stopColor="#f5b82e" stopOpacity="0.7" />
        <stop offset="1" stopColor="#f5b82e" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#e9ddc4" />
        <stop offset="0.5" stopColor="#fbf3e4" />
        <stop offset="1" stopColor="#cdbd9c" />
      </linearGradient>
    </>
  );
}

/** Radar rings (early detection radiating out) and the monument, standing on y = GROUND at x = cx. */
function MonasShape({ id, cx, rings = 240 }: { id: string; cx: number; rings?: number }) {
  const body = `url(#${id}-body)`;
  return (
    <>
      <g transform={`translate(${cx} 104)`}>
        {/* rings = 0 draws the monument without radar rings. */}
        {(rings > 0 ? [0, 1.2, 2.4] : []).map((d) => (
          <circle
            key={d}
            r={rings}
            fill="none"
            stroke="var(--color-emas)"
            strokeWidth="1.5"
            className="origin-center animate-radar [transform-box:fill-box]"
            style={{ animationDelay: `${d}s` }}
          />
        ))}
        <circle r="70" fill={`url(#${id}-glow)`} />
      </g>
      <path
        d={`M${cx - 92} ${GROUND}L${cx - 70} 378H${cx + 70}L${cx + 92} ${GROUND}Z`}
        fill="#0f1f47"
      />
      <path d={`M${cx - 74} 380L${cx - 58} 360H${cx + 58}L${cx + 74} 380Z`} fill={body} />
      <rect x={cx - 64} y="354" width="128" height="7" rx="2" fill="#e9ddc4" />
      <path d={`M${cx - 13} 356L${cx - 7.5} 150H${cx + 7.5}L${cx + 13} 356Z`} fill={body} />
      <path d={`M${cx - 20} 152H${cx + 20}L${cx + 13} 141H${cx - 13}Z`} fill="#e9ddc4" />
      <rect x={cx - 6} y="128" width="12" height="13" rx="2" fill="#d9a531" />
      <path
        d={`M${cx} 130C${cx - 15} 118 ${cx - 8} 102 ${cx} 84C${cx + 8} 102 ${cx + 15} 118 ${cx} 130Z`}
        fill={`url(#${id}-flame)`}
        className="animate-flame [transform-box:fill-box] [transform-origin:50%_100%]"
      />
    </>
  );
}

/**
 * City skyline. `monasClassName` styles the Monas drawn in its centre, e.g. to hide it where
 * the page shows a larger standalone <Monas> instead.
 */
export function Skyline({
  className,
  monasClassName,
  id = "skyline",
  day = false,
}: {
  className?: string;
  monasClassName?: string;
  /** Daylight colours (light theme): hazy blue buildings, unlit windows. */
  day?: boolean;
  /** Prefix for gradient ids; give each skyline on a page its own. */
  id?: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${W} ${GROUND}`}
      preserveAspectRatio="xMidYMax slice"
      className={className}
      role="img"
      aria-label="Siluet kota Jakarta dengan Monumen Nasional"
    >
      <defs>
        <linearGradient id={`${id}-back`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={day ? "#b4cde0" : "#23396f"} />
          <stop offset="1" stopColor={day ? "#9dbad1" : "#172a57"} />
        </linearGradient>
        <MonasDefs id={`${id}-monas`} />
      </defs>

      <g fill={`url(#${id}-back)`}>
        {BACK.map((b) => (
          <path key={`b${b.x}`} d={buildingPath(b)} />
        ))}
      </g>

      <g className={monasClassName}>
        <MonasShape id={`${id}-monas`} cx={W / 2} />
      </g>

      <g fill={day ? DAY_FRONT : "#0d1a3d"}>
        {FRONT.map((b) => (
          <path key={`f${b.x}`} d={buildingPath(b)} />
        ))}
      </g>
      <g fill={day ? "#dbe9f3" : "var(--color-emas-2)"} opacity={day ? 0.55 : 1}>
        {FRONT.flatMap((b, i) =>
          windows(b, i + 11).map((w) => (
            <rect
              key={`${w.x}-${w.y}`}
              x={w.x}
              y={w.y}
              width="5"
              height="7"
              rx="1"
              className={day ? undefined : "animate-blink"}
              style={{ animationDelay: `${w.delay}ms` }}
            />
          )),
        )}
      </g>
    </svg>
  );
}

/** The monument on its own, sized by height; its rings may spill outside the box. */
export function Monas({
  className,
  rings = 150,
  id = "monas",
}: {
  className?: string;
  rings?: number;
  /** Prefix for gradient ids; give each monument on a page its own. */
  id?: string;
}) {
  return (
    <svg
      viewBox={`-130 70 260 ${GROUND - 70}`}
      preserveAspectRatio="xMidYMax meet"
      className={className}
      overflow="visible"
      aria-hidden="true"
    >
      <defs>
        <MonasDefs id={id} />
      </defs>
      <MonasShape id={id} cx={0} rings={rings} />
    </svg>
  );
}
