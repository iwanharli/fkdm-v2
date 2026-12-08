// Daytime art for the light theme: a morning sky over Bundaran HI and the Selamat Datang
// monument (pure SVG + CSS animation, server components). Same coordinate space as <Monas>,
// so the two swap with the same sizing classes.

const GROUND = 420;

/** Sky, sun, drifting clouds and a few birds; fills its positioned parent. */
export function DaySky() {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-20 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#86c9ef_0%,#bfe2f5_38%,#e9f3f4_66%,#fdeccb_100%)]" />
      {/* Sun with a warm haze behind the monument: low and centred on phones, high right on desktop. */}
      <div className="absolute bottom-[4%] left-1/2 size-[22rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,236,170,0.85)_0%,rgba(255,221,140,0.35)_32%,transparent_68%)] lg:top-[8%] lg:bottom-auto lg:left-[74%] lg:size-[34rem]" />
      <div className="absolute bottom-[calc(4%+11rem)] left-1/2 size-12 -translate-x-1/2 translate-y-1/2 rounded-full bg-[#fff6dc] shadow-[0_0_60px_20px_rgba(255,230,160,0.8)] lg:top-[calc(8%+15rem)] lg:bottom-auto lg:left-[74%] lg:size-16 lg:-translate-y-1/2" />
      <Cloud className="top-[14%] left-[4%] w-56 animate-drift opacity-90" />
      <Cloud className="top-[30%] left-[38%] hidden w-40 animate-drift opacity-70 [animation-delay:-9s] lg:block" />
      <Cloud className="top-[9%] right-[6%] w-72 animate-drift opacity-80 [animation-delay:-4s]" />
      <Cloud className="top-[46%] right-[30%] hidden w-32 animate-drift opacity-60 [animation-delay:-14s] sm:block" />
      <Birds className="top-[20%] left-[58%] w-20 animate-float" />
      <Birds className="top-[12%] left-[22%] hidden w-14 animate-float [animation-delay:3s] sm:block" />
    </div>
  );
}

function Cloud({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 70" className={`absolute ${className}`} aria-hidden="true">
      <g fill="#fff">
        <ellipse cx="60" cy="48" rx="50" ry="20" />
        <circle cx="92" cy="34" r="26" />
        <circle cx="128" cy="38" r="20" />
        <ellipse cx="150" cy="50" rx="56" ry="18" />
      </g>
      <ellipse cx="110" cy="62" rx="92" ry="6" fill="#dcecf6" opacity="0.8" />
    </svg>
  );
}

function Birds({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 30" className={`absolute ${className}`} aria-hidden="true">
      <g fill="none" stroke="#2c4a6b" strokeWidth="1.8" strokeLinecap="round" opacity="0.55">
        <path d="M4 14q6-6 12 0q6-6 12 0" />
        <path d="M40 6q4-4 8 0q4-4 8 0" />
        <path d="M54 22q3.5-3.5 7 0q3.5-3.5 7 0" />
      </g>
    </svg>
  );
}

/**
 * Patung Selamat Datang on its pedestal in the Bundaran HI fountain: two figures waving, the
 * woman holding a bouquet. Sized by height like <Monas>; the rings may spill outside the box.
 */
export function SelamatDatang({
  className,
  id = "sd",
  rings = 150,
}: {
  className?: string;
  /** Prefix for gradient ids; give each drawing on a page its own. */
  id?: string;
  rings?: number;
}) {
  const bronze = `url(#${id}-bronze)`;
  const stone = `url(#${id}-stone)`;
  const limb = {
    fill: "none",
    stroke: bronze,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg
      viewBox={`-130 70 260 ${GROUND - 70}`}
      preserveAspectRatio="xMidYMax meet"
      className={className}
      overflow="visible"
      aria-hidden="true"
    >
      <defs>
        {/* userSpaceOnUse: straight limbs have a zero-width box and would lose a bounding-box gradient. */}
        <linearGradient
          id={`${id}-bronze`}
          gradientUnits="userSpaceOnUse"
          x1="-40"
          y1="0"
          x2="50"
          y2="0"
        >
          <stop offset="0" stopColor="#36514a" />
          <stop offset="0.45" stopColor="#6f9282" />
          <stop offset="0.7" stopColor="#58786a" />
          <stop offset="1" stopColor="#334a43" />
        </linearGradient>
        <linearGradient id={`${id}-stone`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c9b48c" />
          <stop offset="0.45" stopColor="#efe2c4" />
          <stop offset="1" stopColor="#b39c72" />
        </linearGradient>
        <linearGradient id={`${id}-water`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe6f7" />
          <stop offset="1" stopColor="#5fb3dc" />
        </linearGradient>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stopColor="#fff1c4" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffe08a" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Welcome rings radiating from the figures, the day-time twin of Monas's radar. */}
      <g transform="translate(4 140)">
        {(rings > 0 ? [0, 1.2, 2.4] : []).map((d) => (
          <circle
            key={d}
            r={rings}
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.5"
            className="origin-center animate-radar [transform-box:fill-box]"
            style={{ animationDelay: `${d}s` }}
          />
        ))}
        <circle r="78" fill={`url(#${id}-glow)`} />
      </g>

      {/* Pedestal: tapered column with the open frame at the top, on a plinth. */}
      <path d="M-30 404H30V394H-30Z" fill="#b39c72" />
      <path d="M-21 396L-17 236H17L21 396Z" fill={stone} />
      <path d="M-17 236H17L18 250H-18Z" fill="#a48d64" opacity="0.5" />
      <rect x="-9" y="244" width="18" height="38" rx="1" fill="#6d5c42" />
      <rect x="-26" y="226" width="52" height="10" rx="2" fill={stone} />
      <rect x="-26" y="234" width="52" height="2" fill="#9c8660" />
      {/* Floodlights on the platform, as on the real monument. */}
      {[-22, -12, 14, 22].map((x) => (
        <rect key={x} x={x - 3} y="221" width="6" height="4" rx="1" fill="#2b3a44" />
      ))}

      {/* Man: right arm raised high, left arm around the woman. */}
      <path d="M-1 127Q8 124 15 130" {...limb} strokeWidth="6" />
      <path d="M-17 160L-21 219M-5 160L0 219" {...limb} strokeWidth="8.5" />
      <path d="M-26 222h9M-2 222h9" stroke="#334a43" strokeWidth="4" strokeLinecap="round" />
      <path d="M-23 122Q-11 116 1 122L0 163H-20Z" fill={bronze} />
      <path d="M-20 158H0L1 170H-21Z" fill={bronze} />
      <path d="M-20 125Q-30 108 -31 98Q-33 86 -35 76" {...limb} strokeWidth="6.5" />
      <path
        d="M-35 76l-5-6M-35 76l-2-8M-35 76l2-8M-35 76l5-5"
        stroke={bronze}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Shirt collar, seam and belt. */}
      <path
        d="M-15 121l4 5 4-5M-10 127V156"
        fill="none"
        stroke="#2f443e"
        strokeWidth="1.2"
        opacity="0.55"
      />
      <rect x="-20.5" y="157" width="21.5" height="2.6" rx="1" fill="#2f443e" opacity="0.7" />
      <path d="M-15 170L-17 214M-3 170L-1 214" stroke="#9fbcae" strokeWidth="1" opacity="0.35" />
      <rect x="-14" y="113" width="7" height="8" rx="2" fill={bronze} />
      <circle cx="-10" cy="106" r="8.5" fill={bronze} />
      <path d="M-18.5 104q8.5-10 17 0" fill="#2f443e" />

      {/* Woman: right arm raised, bouquet in the left hand, skirt caught by the wind. */}
      <path d="M10 204L9 220M21 203L23 220" {...limb} strokeWidth="5.5" />
      <path d="M5 222h7M20 222h7" stroke="#334a43" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M6 157C1 178 -3 194 -5 205Q14 211 36 202C31 188 26 172 21 157Z" fill={bronze} />
      <path d="M5 129Q14 124 24 129L21 160H7Z" fill={bronze} />
      <path d="M6 132Q-1 118 -1 108Q-1 96 -3 86" {...limb} strokeWidth="5.5" />
      <path
        d="M-3 86l-4-6M-3 86l-1-8M-3 86l2.5-7M-3 86l5-4"
        stroke={bronze}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M23 132Q31 146 34 164" {...limb} strokeWidth="5.5" />
      {/* Bouquet: stems in the hand, blooms by the shoulder. */}
      <path d="M34 166L40 146M34 166L44 150M34 166L36 144" stroke="#3e5a50" strokeWidth="1.6" />
      <g fill="#6f9282">
        <circle cx="40" cy="143" r="4.5" />
        <circle cx="45" cy="148" r="4" />
        <circle cx="35" cy="140" r="4" />
        <circle cx="44" cy="140" r="3.2" />
      </g>
      <g fill="#ffd77a" opacity="0.55">
        <circle cx="39" cy="141.5" r="1.6" />
        <circle cx="45" cy="147" r="1.4" />
        <circle cx="35" cy="139" r="1.4" />
      </g>
      {/* Waist sash and skirt folds catching the light. */}
      <path d="M6.5 157.5H21.5" stroke="#2f443e" strokeWidth="2.2" opacity="0.7" />
      <g fill="none" stroke="#2f443e" strokeWidth="1" opacity="0.4">
        <path d="M10 163Q6 184 2 203M15 163Q15 184 16 206M19 162Q26 181 31 201" />
      </g>
      <path d="M12 163Q11 184 9 205" fill="none" stroke="#a9c6b8" strokeWidth="1" opacity="0.45" />
      <rect x="11" y="119" width="6" height="8" rx="2" fill={bronze} />
      <circle cx="14" cy="112" r="7.5" fill={bronze} />
      <path d="M7 110q4-10 14-4q5 4 3 10q-4-2-6-7q-5 0-11 1Z" fill="#2f443e" />

      {/* Fountain pool and jets around the pedestal. */}
      <path d="M-128 420L-121 400H121L128 420Z" fill={stone} />
      <ellipse cx="0" cy="401" rx="114" ry="5.5" fill={`url(#${id}-water)`} />
      <g
        fill="none"
        stroke="#ffffff"
        strokeWidth="2"
        strokeLinecap="round"
        className="animate-shimmer-water"
      >
        <path d="M-104 400Q-84 340 -44 396" />
        <path d="M104 400Q84 340 44 396" />
        <path d="M-80 400Q-64 356 -34 397" opacity="0.7" />
        <path d="M80 400Q64 356 34 397" opacity="0.7" />
      </g>
      <g
        fill="none"
        stroke="#e8f7ff"
        strokeWidth="2.4"
        strokeLinecap="round"
        className="animate-shimmer-water [animation-delay:1.2s]"
      >
        <path d="M-40 400V360M-52 400V372M40 400V360M52 400V372" />
        <path d="M-62 400V380M62 400V380" opacity="0.7" />
      </g>
      <g fill="#ffffff" className="animate-shimmer-water [animation-delay:0.6s]">
        <circle cx="-40" cy="354" r="2" />
        <circle cx="40" cy="354" r="2" />
        <circle cx="-52" cy="367" r="1.6" />
        <circle cx="52" cy="367" r="1.6" />
      </g>
    </svg>
  );
}
