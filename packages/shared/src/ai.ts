// The weekly AI analysis: its settings (set by a superadmin) and the shape of what the model
// writes. The worker validates the model's JSON against `weeklyAnalysis` before storing it.
import { z } from "zod";

/** settings.key holding the AI configuration (the API key encrypted, see @fkdm/db secret-box). */
export const AI_SETTING = "ai";

/** Model ids of the DeepSeek API (GET /models). */
export const AI_MODELS = ["deepseek-flash", "deepseek-v4-pro"] as const;
export const DEFAULT_AI_MODEL = "deepseek-flash";
/** Agency briefs are short and many: the cheaper model by default. */
export const DEFAULT_AI_AGENCY_MODEL = "deepseek-flash";
/** Below this many reports in a week the template is enough; no AI call. */
export const DEFAULT_AI_MIN_REPORTS = 5;

/** USD per 1 million tokens, to estimate each call's cost; check DeepSeek's pricing page. */
export const aiPrices = z.object({
  inputMiss: z.number().min(0).max(100),
  inputHit: z.number().min(0).max(100),
  output: z.number().min(0).max(100),
});
export type AiPrices = z.infer<typeof aiPrices>;
/** Prices per model; peak-hour list prices as reported in Dec 2026 (off-peak is lower). */
export const aiPriceTable = z.record(z.string(), aiPrices);
export type AiPriceTable = z.infer<typeof aiPriceTable>;
export const DEFAULT_AI_PRICES: AiPriceTable = {
  "deepseek-flash": { inputMiss: 0.3, inputHit: 0.006, output: 1.2 },
  "deepseek-v4-pro": { inputMiss: 1.32, inputHit: 0.011, output: 3.96 },
};
/** The prices of a model (its default, or Flash's for an unknown model). */
export const priceOf = (table: AiPriceTable, model: string): AiPrices =>
  table[model] ?? DEFAULT_AI_PRICES[model] ?? (DEFAULT_AI_PRICES["deepseek-flash"] as AiPrices);
export const DEFAULT_AI_LOW_BALANCE = 1;

/** Estimated USD cost of one call from its token counts. */
export const aiCost = (
  p: AiPrices,
  t: { cacheHitTokens: number; cacheMissTokens: number; completionTokens: number },
) =>
  (t.cacheMissTokens * p.inputMiss +
    t.cacheHitTokens * p.inputHit +
    t.completionTokens * p.output) /
  1e6;

/** What superadmins see of the configuration; the key itself only through `revealAiKey`. */
export const aiSettingsView = z.object({
  enabled: z.boolean(),
  model: z.string(),
  /** Model for the agency briefs (one call per agency per week). */
  agencyModel: z.string(),
  /** Send redacted report excerpts (not only aggregate numbers) to the AI provider. */
  includeExcerpts: z.boolean(),
  /** Weeks with fewer reports than this get the template, saving AI calls. */
  minReports: z.number(),
  prices: aiPriceTable,
  /** Warn on the usage page below this balance (USD). */
  lowBalance: z.number(),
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
  agencyModel: z.enum(AI_MODELS),
  includeExcerpts: z.boolean(),
  minReports: z.number().int().min(1).max(500),
  prices: aiPriceTable,
  lowBalance: z.number().min(0).max(10000),
  /** A new key; omitted keeps the stored one, "" removes it. */
  apiKey: z.string().trim().max(200).optional(),
});

const level = z.enum(["normal", "waspada", "siaga", "awas"]);
const text = (max: number) => z.string().trim().min(1).max(max);

export const followUpStatuses = ["membaik", "tetap", "memburuk", "selesai"] as const;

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
        /** Report codes behind it (only codes that are in the data). */
        codes: z.array(z.string()).max(8).default([]),
      }),
    )
    .max(5),
  regions: z.array(z.object({ name: text(80), note: text(300) })).max(5),
  timing: text(400),
  response: text(500),
  /** Small things that may grow. */
  signals: z.array(text(250)).max(4),
  /** Plain list of the actions (kept for older analyses and short views). */
  recommendations: z.array(text(300)).min(1).max(5),
  /** Last week's issues and actions, judged against this week's numbers. */
  followUp: z
    .array(
      z.object({
        item: text(200),
        status: z.enum(followUpStatuses),
        note: text(300),
      }),
    )
    .max(6)
    .default([]),
  /** The actions with who carries them out, where, and the reports behind them. */
  actions: z
    .array(
      z.object({
        action: text(300),
        owner: z.string().trim().max(120).nullable().default(null),
        location: z.string().trim().max(200).nullable().default(null),
        evidence: z.array(z.string()).max(8).default([]),
      }),
    )
    .max(5)
    .default([]),
  /** Added by the system: numbers in the text that do not appear in the data. */
  unknownNumbers: z.array(z.string()).max(20).default([]),
});
export type WeeklyAnalysis = z.infer<typeof weeklyAnalysis>;

const tokens = {
  calls: z.number(),
  ok: z.number(),
  promptTokens: z.number(),
  cacheHitTokens: z.number(),
  completionTokens: z.number(),
  reasoningTokens: z.number(),
  costUsd: z.number(),
};

/** The usage page: balance, totals, trends and every call. */
export const aiUsageReport = z.object({
  balance: z
    .object({
      currency: z.string(),
      total: z.number(),
      granted: z.number(),
      toppedUp: z.number(),
      at: z.date(),
      /** Read from the provider just now (false: the last stored reading). */
      live: z.boolean(),
      available: z.boolean(),
    })
    .nullable(),
  /** Why the balance could not be read now, if so. */
  balanceError: z.string().nullable(),
  lowBalance: z.number(),
  prices: aiPriceTable,
  model: z.string(),
  thisMonth: z.object(tokens),
  lastMonth: z.object(tokens),
  allTime: z.object(tokens),
  /** Spent according to the balance: the sum of drops between readings this month. */
  spentThisMonth: z.number(),
  /** Average cost of one weekly analysis (last 90 days). */
  avgWeeklyCost: z.number().nullable(),
  daily: z.array(
    z.object({ day: z.string(), calls: z.number(), failed: z.number(), costUsd: z.number() }),
  ),
  balanceHistory: z.array(z.object({ at: z.date(), total: z.number() })),
  byScope: z.array(
    z.object({ name: z.string(), calls: z.number(), costUsd: z.number(), tokens: z.number() }),
  ),
  recent: z.object({
    items: z.array(
      z.object({
        id: z.string(),
        at: z.date(),
        purpose: z.string(),
        model: z.string(),
        scope: z.string().nullable(),
        weekStart: z.string().nullable(),
        promptTokens: z.number(),
        cacheHitTokens: z.number(),
        completionTokens: z.number(),
        reasoningTokens: z.number(),
        costUsd: z.number(),
        durationMs: z.number(),
        ok: z.boolean(),
        error: z.string().nullable(),
        actor: z.string().nullable(),
      }),
    ),
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
  }),
});
export type AiUsageReport = z.infer<typeof aiUsageReport>;
