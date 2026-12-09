import type { ErrorKind } from "@/lib/errors";

/** Every mood: the error kinds plus "maintenance" (a feature being set up or repaired). */
export type MascotKind = ErrorKind | "maintenance";

// A small FKDM server with a face, one mood per kind of error. Loops live in globals.css
// (.em-*), all paused for people who prefer less motion.
const NAVY = "#0b1736";
const PANEL = "#1c2f63";
const GOLD = "#f5b82e";
const RED = "#d62839";
const CHEEK = "#ff8fa3";

function Eyes({ kind }: { kind: MascotKind }) {
  // Sleepy (server away), dizzy (it broke), otherwise open eyes that blink.
  if (kind === "unreachable")
    return (
      <g stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M71 86q9 7 18 0" />
        <path d="M111 86q9 7 18 0" />
      </g>
    );
  if (kind === "server")
    return (
      <g stroke="#fff" strokeWidth="4" strokeLinecap="round">
        <path d="M73 79l14 14M87 79l-14 14" />
        <path d="M113 79l14 14M127 79l-14 14" />
      </g>
    );
  const look = kind === "offline" ? 3 : kind === "notFound" ? -3 : 0;
  return (
    <g className="em-blink">
      <ellipse cx="80" cy="86" rx="10" ry="11" fill="#fff" />
      <ellipse cx="120" cy="86" rx="10" ry="11" fill="#fff" />
      <circle cx={80 + look} cy={88 + (kind === "offline" ? 2 : 0)} r="5" fill={NAVY} />
      <circle cx={120 + look} cy={88 + (kind === "offline" ? 2 : 0)} r="5" fill={NAVY} />
      <circle cx={82 + look} cy="85" r="1.8" fill="#fff" />
      <circle cx={122 + look} cy="85" r="1.8" fill="#fff" />
    </g>
  );
}

function Mouth({ kind }: { kind: MascotKind }) {
  const sad = kind === "offline" || kind === "server";
  if (kind === "notFound") return <ellipse cx="100" cy="110" rx="5" ry="6" fill="#fff" />;
  if (kind === "forbidden")
    return <path d="M92 110h16" stroke="#fff" strokeWidth="4" strokeLinecap="round" />;
  return (
    <path
      d={sad ? "M90 114q10 -8 20 0" : "M90 108q10 9 20 0"}
      stroke="#fff"
      strokeWidth="4"
      strokeLinecap="round"
      fill="none"
    />
  );
}

/** What the mascot holds or what floats around it. */
function Extra({ kind }: { kind: MascotKind }) {
  switch (kind) {
    case "maintenance":
      return (
        <>
          {/* A hard hat, a wrench in hand and a turning gear: busy, not broken. */}
          <path d="M58 54a42 34 0 0 1 84 0z" fill={GOLD} />
          <rect x="50" y="51" width="100" height="9" rx="4.5" fill="#d99a12" />
          <rect x="95" y="21" width="10" height="33" rx="4" fill="#ffd36e" />
          <g className="em-wiggle" style={{ transformOrigin: "150px 150px" }}>
            <rect x="146" y="112" width="9" height="44" rx="4.5" fill="#c3cad8" transform="rotate(-35 150 134)" />
            <path
              d="M164 96a14 14 0 1 0 4 19l-8-3-3-8 5-6z"
              fill="#c3cad8"
              transform="rotate(-35 160 106)"
            />
          </g>
          <g className="em-orbit" style={{ transformOrigin: "40px 52px" }}>
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <rect
                key={a}
                x="36.5"
                y="34"
                width="7"
                height="8"
                rx="1.5"
                fill={GOLD}
                transform={`rotate(${a} 40 52)`}
              />
            ))}
            <circle cx="40" cy="52" r="13" fill={GOLD} />
            <circle cx="40" cy="52" r="5" fill="#fff" />
          </g>
        </>
      );
    case "unreachable":
      return (
        <>
          {/* Zzz drifting up */}
          {[0, 1, 2].map((i) => (
            <text
              key={i}
              x={150 + i * 9}
              y={52 - i * 12}
              className="em-zzz"
              style={{ animationDelay: `${i * 0.7}s` }}
              fill={GOLD}
              fontSize={12 + i * 4}
              fontWeight="800"
              fontFamily="inherit"
            >
              z
            </text>
          ))}
          {/* Unplugged cable with a little spark */}
          <path
            d="M100 150c0 18 -30 14 -40 30"
            stroke={PANEL}
            strokeWidth="6"
            fill="none"
            strokeLinecap="round"
          />
          <g className="em-swing" style={{ transformOrigin: "60px 180px" }}>
            <rect x="44" y="176" width="22" height="16" rx="4" fill={GOLD} />
            <path d="M48 192v7M62 192v7" stroke={GOLD} strokeWidth="4" strokeLinecap="round" />
          </g>
          <g className="em-spark" fill={GOLD}>
            <path d="M34 168l4 8 -6 -2z" />
            <path d="M28 186l8 2 -7 4z" />
          </g>
        </>
      );
    case "offline":
      return (
        <>
          {/* A tear and a fading signal */}
          <path className="em-tear" d="M134 96q4 8 0 12q-4 -4 0 -12z" fill="#7cc4ff" />
          <g
            className="em-signal"
            stroke={GOLD}
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          >
            <path d="M150 40a30 30 0 0 1 30 30" />
            <path d="M150 54a16 16 0 0 1 16 16" />
          </g>
          <circle cx="152" cy="70" r="4" fill={GOLD} />
          <path d="M146 34l36 44" stroke={RED} strokeWidth="5" strokeLinecap="round" />
        </>
      );
    case "notFound":
      return (
        <g className="em-search" style={{ transformOrigin: "150px 120px" }}>
          <circle cx="148" cy="116" r="16" fill="#ffffff55" stroke={GOLD} strokeWidth="6" />
          <path d="M160 128l16 16" stroke={GOLD} strokeWidth="8" strokeLinecap="round" />
        </g>
      );
    case "forbidden":
      return (
        <g className="em-wiggle" style={{ transformOrigin: "152px 140px" }}>
          <path
            d="M142 128v-8a10 10 0 0 1 20 0v8"
            stroke={GOLD}
            strokeWidth="5"
            fill="none"
          />
          <rect x="136" y="126" width="32" height="26" rx="6" fill={GOLD} />
          <circle cx="152" cy="138" r="3.5" fill={NAVY} />
        </g>
      );
    case "unauthorized":
      return (
        <g className="em-wiggle" style={{ transformOrigin: "150px 136px" }}>
          <circle cx="140" cy="136" r="10" fill="none" stroke={GOLD} strokeWidth="5" />
          <path
            d="M150 136h24M166 136v8M174 136v6"
            stroke={GOLD}
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      );
    default:
      return (
        <>
          {/* A bandage and some stars circling */}
          <g transform="rotate(-30 128 58)">
            <rect x="112" y="52" width="32" height="12" rx="6" fill="#ffd9b3" />
            <circle cx="124" cy="58" r="1.4" fill="#c98b5a" />
            <circle cx="132" cy="58" r="1.4" fill="#c98b5a" />
          </g>
          <g className="em-orbit" style={{ transformOrigin: "100px 36px" }} fill={GOLD}>
            <path d="M70 36l3 -7 3 7 7 1 -6 4 2 7 -6 -4 -6 4 2 -7 -6 -4z" />
            <path d="M126 30l2 -5 2 5 5 1 -4 3 1 5 -4 -3 -4 3 1 -5 -4 -3z" />
          </g>
        </>
      );
  }
}

export function ErrorMascot({ kind, className }: { kind: MascotKind; className?: string }) {
  return (
    <svg viewBox="0 0 200 210" className={className} aria-hidden="true">
      <ellipse className="em-shadow" cx="100" cy="196" rx="44" ry="7" fill={NAVY} opacity="0.12" />
      <g className="em-float">
        {/* Antenna with a blinking light */}
        {kind !== "maintenance" && (
          <>
            <path d="M100 40v-14" stroke={PANEL} strokeWidth="5" strokeLinecap="round" />
            <circle className="em-led" cx="100" cy="22" r="6" fill={kind === "server" ? RED : GOLD} />
          </>
        )}
        {/* Body */}
        {/* A light rim keeps the navy body visible on the night theme. */}
        <rect x="48" y="40" width="104" height="112" rx="28" fill={NAVY} stroke="#3d5a9e" strokeWidth="2.5" />
        <rect x="48" y="40" width="104" height="112" rx="28" fill="url(#em-sheen)" />
        <circle cx="66" cy="100" r="7" fill={CHEEK} opacity="0.55" />
        <circle cx="134" cy="100" r="7" fill={CHEEK} opacity="0.55" />
        <Eyes kind={kind} />
        <Mouth kind={kind} />
        {/* Drive bays with status lights */}
        <rect x="64" y="124" width="72" height="9" rx="4.5" fill={PANEL} />
        <rect x="64" y="137" width="72" height="9" rx="4.5" fill={PANEL} />
        <circle className="em-led" cx="128" cy="128.5" r="2.5" fill={GOLD} />
        <circle
          className="em-led"
          style={{ animationDelay: "0.6s" }}
          cx="128"
          cy="141.5"
          r="2.5"
          fill={kind === "server" || kind === "unreachable" ? RED : "#34c38f"}
        />
        <Extra kind={kind} />
      </g>
      <defs>
        <linearGradient id="em-sheen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}
