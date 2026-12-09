import type { AvatarPreset } from "@fkdm/shared";
import type { ReactNode } from "react";

// System avatars: Jakarta icons and the FKDM robot (the same character as the error mascot),
// drawn here as SVG on a 100×100 square. A round frame clips them.
const NAVY = "#0b1736";
const GOLD = "#f5b82e";
const CHEEK = "#ff8fa3";

/** Two open eyes with a sparkle, the shared "cute" face. */
const Eyes = ({ y = 50, gap = 13, cx = 50, r = 5 }) => (
  <g>
    {[cx - gap, cx + gap].map((x) => (
      <g key={x}>
        <circle cx={x} cy={y} r={r} fill={NAVY} />
        <circle cx={x + 1.6} cy={y - 1.8} r={r * 0.36} fill="#fff" />
      </g>
    ))}
  </g>
);
const Cheeks = ({ y = 58, gap = 20, cx = 50 }) => (
  <g fill={CHEEK} opacity=".75">
    <ellipse cx={cx - gap} cy={y} rx="5" ry="3" />
    <ellipse cx={cx + gap} cy={y} rx="5" ry="3" />
  </g>
);
const Smile = ({ y = 60, cx = 50, w = 7, color = NAVY }) => (
  <path
    d={`M${cx - w} ${y}q${w} ${w} ${w * 2} 0`}
    stroke={color}
    strokeWidth="3"
    strokeLinecap="round"
    fill="none"
  />
);

/** The FKDM robot head; `hat` sits on top, `extra` around it. */
function Robot({ bg, hat, extra }: { bg: string; hat?: ReactNode; extra?: ReactNode }) {
  return (
    <>
      <rect width="100" height="100" fill={bg} />
      {/* A little larger than drawn, so the head fills the round frame like the other avatars. */}
      <g transform="translate(50 56) scale(1.14) translate(-50 -52)">
        <path d="M50 30v-9" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
        <circle cx="50" cy="19" r="4" fill={GOLD} />
        <rect x="24" y="30" width="52" height="46" rx="14" fill={NAVY} />
        <rect x="30" y="37" width="40" height="30" rx="9" fill="#1c2f63" />
        <g>
          {[41, 59].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="50" rx="5" ry="5.5" fill="#fff" />
              <circle cx={x} cy="51" r="2.6" fill={NAVY} />
            </g>
          ))}
        </g>
        <Smile y={58} w={5} color="#fff" />
        <Cheeks y={58} gap={16} />
        <rect x="18" y="46" width="6" height="14" rx="3" fill={GOLD} />
        <rect x="76" y="46" width="6" height="14" rx="3" fill={GOLD} />
        <rect x="36" y="76" width="28" height="10" rx="4" fill={NAVY} />
        {hat}
        {extra}
      </g>
    </>
  );
}

const ART: Record<AvatarPreset, ReactNode> = {
  "ondel-laki": (
    <>
      <rect width="100" height="100" fill="#ffe1d6" />
      {/* Kembang kelapa: the colorful paper strands on the head. */}
      {[-40, -24, -8, 8, 24, 40].map((a, i) => (
        <path
          key={a}
          d="M50 32 L50 6"
          stroke={["#e63946", GOLD, "#2a9d8f", "#e76f51", "#457b9d", "#f4a261"][i]}
          strokeWidth="4"
          strokeLinecap="round"
          transform={`rotate(${a} 50 34)`}
        />
      ))}
      <path d="M26 36q24 -16 48 0v6H26z" fill={GOLD} />
      <circle cx="50" cy="62" r="27" fill="#d62839" />
      <Eyes y={58} gap={11} />
      <path
        d="M38 70q6 -5 12 0q6 -5 12 0"
        stroke={NAVY}
        strokeWidth="3.5"
        fill="none"
        strokeLinecap="round"
      />
      <Smile y={76} w={5} />
      <path d="M26 84q24 14 48 0v16H26z" fill="#2a9d8f" />
    </>
  ),
  "ondel-perempuan": (
    <>
      <rect width="100" height="100" fill="#fde7f0" />
      {[-40, -24, -8, 8, 24, 40].map((a, i) => (
        <path
          key={a}
          d="M50 32 L50 6"
          stroke={["#ff8fa3", GOLD, "#8ecae6", "#c77dff", "#ffb703", "#90be6d"][i]}
          strokeWidth="4"
          strokeLinecap="round"
          transform={`rotate(${a} 50 34)`}
        />
      ))}
      <path d="M26 36q24 -16 48 0v6H26z" fill={GOLD} />
      <circle cx="50" cy="62" r="27" fill="#fffaf2" />
      <Eyes y={58} gap={11} />
      <Cheeks y={67} gap={16} />
      <Smile y={72} w={5} color="#d62839" />
      <path d="M26 84q24 14 48 0v16H26z" fill="#e76f51" />
    </>
  ),
  elang: (
    <>
      <rect width="100" height="100" fill="#dff1ff" />
      {/* Elang bondol: chestnut body, white head, the fauna symbol of Jakarta. */}
      <path d="M8 74q16 -26 30 -14L50 92L62 60q14 -12 30 14L72 100H28z" fill="#9c4a1a" />
      <circle cx="50" cy="48" r="26" fill="#fff" />
      <path
        d="M26 40q24 -22 48 0"
        stroke="#e8e2d6"
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
      <Eyes y={46} gap={11} />
      <path
        d="M43 56h14l-7 12z"
        fill={GOLD}
        stroke="#d9971b"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <Cheeks y={56} gap={18} />
    </>
  ),
  monas: (
    <>
      <rect width="100" height="100" fill="#d6ecff" />
      <path d="M50 4q7 6 4 13q-4 6 -8 0q-3 -7 4 -13z" fill={GOLD} />
      <rect x="44" y="18" width="12" height="6" rx="2" fill="#d9971b" />
      <path d="M43 24h14l4 52H39z" fill="#fff" stroke="#c9d2e3" strokeWidth="1.5" />
      <Eyes y={46} gap={5} r={2.6} />
      <Smile y={53} w={3} />
      <path d="M18 76h64l6 12H12z" fill="#fff" stroke="#c9d2e3" strokeWidth="1.5" />
      <rect x="6" y="88" width="88" height="12" fill="#7bc47f" />
    </>
  ),
  bajaj: (
    <>
      <rect width="100" height="100" fill="#fff1d6" />
      <path d="M22 44q4 -22 28 -24q24 2 28 24v34H22z" fill="#f26b1d" />
      <path d="M30 44q2 -14 20 -16q18 2 20 16z" fill="#bfe3ff" />
      <circle cx="38" cy="58" r="8" fill="#fff" />
      <circle cx="62" cy="58" r="8" fill="#fff" />
      <circle cx="38" cy="59" r="4" fill={NAVY} />
      <circle cx="62" cy="59" r="4" fill={NAVY} />
      <circle cx="39.5" cy="57" r="1.5" fill="#fff" />
      <circle cx="63.5" cy="57" r="1.5" fill="#fff" />
      <Smile y={68} w={5} />
      <rect x="16" y="76" width="68" height="8" rx="4" fill={NAVY} />
      <circle cx="50" cy="90" r="8" fill={NAVY} />
      <circle cx="50" cy="90" r="3" fill="#9aa6bf" />
    </>
  ),
  salak: (
    <>
      <rect width="100" height="100" fill="#e9f6df" />
      {/* Salak condet: the flora symbol of Jakarta. */}
      <path d="M50 24q-6 -10 -16 -10q4 8 12 12zM50 24q6 -10 16 -10q-4 8 -12 12z" fill="#4f8a3c" />
      <path d="M50 22q26 4 28 36q-2 30 -28 34q-26 -4 -28 -34q2 -32 28 -36z" fill="#7a3b1e" />
      {[30, 42, 54, 66, 78].map((y) => (
        <path
          key={y}
          d={`M30 ${y}q20 6 40 0`}
          stroke="#5c2a12"
          strokeWidth="2"
          fill="none"
          opacity=".6"
        />
      ))}
      <Eyes y={54} gap={11} />
      <Cheeks y={63} gap={17} />
      <Smile y={66} w={5} color="#fff" />
    </>
  ),
  "robot-helm": (
    <Robot
      bg="#fff4d1"
      hat={
        <>
          <path d="M26 32q24 -26 48 0z" fill={GOLD} />
          <rect x="20" y="30" width="60" height="6" rx="3" fill="#d9971b" />
          <path d="M50 12v18" stroke="#d9971b" strokeWidth="3" />
        </>
      }
    />
  ),
  "robot-peci": (
    <Robot
      bg="#e3f2ff"
      hat={<path d="M30 32l3 -14h34l3 14z" fill="#111827" stroke="#000" strokeWidth="1" />}
    />
  ),
  "robot-koki": (
    <Robot
      bg="#ffe9e1"
      hat={
        <>
          <circle cx="38" cy="16" r="9" fill="#fff" />
          <circle cx="50" cy="12" r="10" fill="#fff" />
          <circle cx="62" cy="16" r="9" fill="#fff" />
          <rect x="32" y="18" width="36" height="14" rx="3" fill="#fff" stroke="#e5e7eb" />
        </>
      }
    />
  ),
  "robot-kacamata": (
    <Robot
      bg="#ece6ff"
      extra={
        <g stroke={GOLD} strokeWidth="2.5" fill="#fff" fillOpacity=".15">
          <circle cx="41" cy="50" r="8" />
          <circle cx="59" cy="50" r="8" />
          <path d="M49 50h2" />
        </g>
      }
    />
  ),
  "robot-headset": (
    <Robot
      bg="#dff7ee"
      extra={
        <>
          <path d="M20 50q0 -32 30 -32q30 0 30 32" stroke="#2a9d8f" strokeWidth="5" fill="none" />
          <rect x="14" y="44" width="10" height="18" rx="4" fill="#2a9d8f" />
          <rect x="76" y="44" width="10" height="18" rx="4" fill="#2a9d8f" />
          <path d="M19 62q0 12 14 12" stroke="#2a9d8f" strokeWidth="2.5" fill="none" />
          <circle cx="34" cy="74" r="3" fill="#2a9d8f" />
        </>
      }
    />
  ),
  "robot-payung": (
    <Robot
      bg="#dbeafe"
      extra={
        <>
          <path
            d="M8 34q22 -34 44 0q-5 -5 -11 0q-5 -5 -11 0q-5 -5 -11 0q-5 -5 -11 0z"
            fill="#d62839"
          />
          <path d="M30 34v-22" stroke="#d62839" strokeWidth="1" />
          <path d="M8 34q22 -34 44 0" stroke="#a81d2c" strokeWidth="1.5" fill="none" />
          <g fill="#60a5fa">
            <path d="M72 14q3 5 0 7q-3 -2 0 -7z" />
            <path d="M84 24q3 5 0 7q-3 -2 0 -7z" />
            <path d="M88 8q3 5 0 7q-3 -2 0 -7z" />
          </g>
        </>
      }
    />
  ),
};

/** A system avatar as an SVG filling its (round) frame. */
export function PresetArt({ preset, className }: { preset: AvatarPreset; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {ART[preset]}
    </svg>
  );
}
