// Jakarta alertness index (Indeks Kewaspadaan) for the command center: one 0-100 figure from
// what the officers already see, so the screen can say at a glance how tense things are.
// Every part is capped, so no single cause can push it to the top on its own.

export type AlertLevel = "normal" | "waspada" | "siaga" | "awas";

export type AlertnessInput = {
  /** Urgent reports still waiting for a decision. */
  urgentPending: number;
  /** Reports waiting for a decision, and how many of them are past their deadline. */
  waiting: number;
  late: number;
  /** Early-warning signals: district/field pairs well above their usual weekly count. */
  spikes: number;
  rises: number;
  /** Reports in the period and in the equally long period before (null: no comparison). */
  total: number;
  previousTotal: number | null;
};

/** The parts and their caps, in the order they are explained on screen. */
export const ALERTNESS_PARTS = [
  { key: "urgent", label: "Laporan mendesak menunggu", max: 35 },
  { key: "signals", label: "Sinyal lonjakan dan kenaikan", max: 30 },
  { key: "backlog", label: "Porsi tinjauan lewat tenggat", max: 20 },
  { key: "growth", label: "Kenaikan laporan dari periode sebelumnya", max: 15 },
] as const;

export function alertness(i: AlertnessInput) {
  const parts = {
    urgent: Math.min(i.urgentPending * 10, 35),
    signals: Math.min(i.spikes * 12 + i.rises * 5, 30),
    backlog: i.waiting > 0 ? Math.min(i.late / i.waiting, 1) * 20 : 0,
    growth:
      i.previousTotal && i.previousTotal > 0
        ? Math.min(Math.max((i.total - i.previousTotal) / i.previousTotal, 0), 1) * 15
        : 0,
  };
  const score = Math.round(parts.urgent + parts.signals + parts.backlog + parts.growth);
  return { score, level: alertLevel(score), parts };
}

export function alertLevel(score: number): AlertLevel {
  if (score >= 75) return "awas";
  if (score >= 50) return "siaga";
  if (score >= 25) return "waspada";
  return "normal";
}

/** Lower bounds of each level on the 0-100 scale. */
export const ALERT_LEVELS: { level: AlertLevel; label: string; from: number }[] = [
  { level: "normal", label: "Normal", from: 0 },
  { level: "waspada", label: "Waspada", from: 25 },
  { level: "siaga", label: "Siaga", from: 50 },
  { level: "awas", label: "Awas", from: 75 },
];
