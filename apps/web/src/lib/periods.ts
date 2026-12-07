/** Period presets used by every staff page; `days: null` means all time. */
export const PERIODS = [
  { label: "7 hari", days: 7 },
  { label: "30 hari", days: 30 },
  { label: "90 hari", days: 90 },
  { label: "12 bulan", days: 365 },
  { label: "Semua", days: null },
] as const satisfies { label: string; days: number | null }[];

export type PeriodDays = (typeof PERIODS)[number]["days"];
