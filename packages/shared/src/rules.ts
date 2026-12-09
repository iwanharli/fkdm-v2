// Review deadlines and early-warning thresholds a superadmin can tune from the panel
// (stored in the settings table under RULES_SETTING). Location rules stay in code.
import { z } from "zod";

export const RULES_SETTING = "rules";

const hours = (max: number) =>
  z
    .number({ error: "Wajib diisi" })
    .int("Harus bilangan bulat")
    .min(1, "Minimal 1 jam")
    .max(max, `Maksimal ${max} jam`);
const threshold = z.object({
  /** Reports in the window, at least. */
  min: z
    .number({ error: "Wajib diisi" })
    .int("Harus bilangan bulat")
    .min(2, "Minimal 2 laporan")
    .max(50, "Maksimal 50 laporan"),
  /** Times the usual weekly count, at least. */
  ratio: z.number({ error: "Wajib diisi" }).min(1.1, "Minimal 1,1×").max(10, "Maksimal 10×"),
});

export const reviewRules = z
  .object({
    sla: z.object({ high: hours(72), normal: hours(168) }),
    spike: threshold,
    rise: threshold,
  })
  .refine((r) => r.sla.high <= r.sla.normal, {
    message: "Tenggat mendesak tidak boleh lebih lama dari tenggat biasa",
    path: ["sla", "high"],
  })
  .refine((r) => r.rise.min <= r.spike.min && r.rise.ratio <= r.spike.ratio, {
    message: "Ambang naik tidak boleh lebih tinggi dari ambang lonjakan",
    path: ["rise", "min"],
  });

export type ReviewRules = z.infer<typeof reviewRules>;

export const DEFAULT_RULES: ReviewRules = {
  sla: { high: 2, normal: 24 },
  spike: { min: 3, ratio: 2 },
  rise: { min: 2, ratio: 1.5 },
};

/** The stored value, or the defaults when nothing (or something invalid) is stored. */
export function parseRules(value: unknown): ReviewRules {
  const parsed = reviewRules.safeParse(value);
  return parsed.success ? parsed.data : DEFAULT_RULES;
}
