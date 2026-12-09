// The weekly AI analysis: its settings (set by a superadmin) and the shape of what the model
// writes. The worker validates the model's JSON against `weeklyAnalysis` before storing it.
import { z } from "zod";

/** settings.key holding the AI configuration (the API key encrypted, see @fkdm/db secret-box). */
export const AI_SETTING = "ai";

/** Model ids of the DeepSeek API (GET /models). */
export const AI_MODELS = ["deepseek-flash", "deepseek-v4-pro"] as const;
export const DEFAULT_AI_MODEL = "deepseek-flash";
/** Below this many reports in a week the template is enough; no AI call. */
export const DEFAULT_AI_MIN_REPORTS = 5;

/** What superadmins see of the configuration; the key itself only through `revealAiKey`. */
export const aiSettingsView = z.object({
  enabled: z.boolean(),
  model: z.string(),
  /** Send redacted report excerpts (not only aggregate numbers) to the AI provider. */
  includeExcerpts: z.boolean(),
  /** Weeks with fewer reports than this get the template, saving AI calls. */
  minReports: z.number(),
  /** A key is stored; its last 4 characters. */
  hasKey: z.boolean(),
  keyTail: z.string().nullable(),
  lastRun: z
    .object({
      at: z.string(),
      ok: z.boolean(),
      message: z.string(),
    })
    .nullable(),
});
export type AiSettingsView = z.infer<typeof aiSettingsView>;

export const aiSettingsInput = z.object({
  enabled: z.boolean(),
  model: z.enum(AI_MODELS),
  includeExcerpts: z.boolean(),
  minReports: z.number().int().min(1).max(500),
  /** A new key; omitted keeps the stored one, "" removes it. */
  apiKey: z.string().trim().max(200).optional(),
});

const level = z.enum(["normal", "waspada", "siaga", "awas"]);
const text = (max: number) => z.string().trim().min(1).max(max);

/** One week's analysis, as the model writes it (Indonesian). */
export const weeklyAnalysis = z.object({
  /** One sentence: the week in a nutshell. */
  headline: text(220),
  level,
  levelReason: text(400),
  /** 3-4 sentences, shown on the analysis page card. */
  summary: text(900),
  trend: text(700),
  issues: z
    .array(
      z.object({
        title: text(120),
        detail: text(450),
        /** The numbers behind it, e.g. "12 laporan, naik 50%". */
        evidence: text(200),
      }),
    )
    .max(5),
  regions: z.array(z.object({ name: text(80), note: text(300) })).max(5),
  timing: text(400),
  response: text(500),
  /** Small things that may grow. */
  signals: z.array(text(250)).max(4),
  recommendations: z.array(text(300)).min(1).max(5),
});
export type WeeklyAnalysis = z.infer<typeof weeklyAnalysis>;
