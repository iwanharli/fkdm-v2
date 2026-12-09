// DeepSeek's chat API (OpenAI-compatible) with plain fetch: no SDK needed for one call.
const BASE = "https://api.deepseek.com";

/** Token counts of one call, as DeepSeek reports them. */
export type AiTokens = {
  promptTokens: number;
  cacheHitTokens: number;
  cacheMissTokens: number;
  completionTokens: number;
  reasoningTokens: number;
};

const NO_TOKENS: AiTokens = {
  promptTokens: 0,
  cacheHitTokens: 0,
  cacheMissTokens: 0,
  completionTokens: 0,
  reasoningTokens: 0,
};

/** A failed call; carries the tokens already billed (e.g. an answer cut off). */
export class AiError extends Error {
  tokens: AiTokens;
  constructor(message: string, tokens: AiTokens = NO_TOKENS) {
    super(message);
    this.tokens = tokens;
  }
}

/** Messages people can act on, by HTTP status. */
const STATUS: Record<number, string> = {
  401: "Kunci API ditolak DeepSeek. Periksa atau ganti kuncinya.",
  402: "Saldo akun DeepSeek habis. Isi ulang saldo di platform DeepSeek.",
  422: "Permintaan ditolak DeepSeek (parameter tidak valid).",
  429: "Batas permintaan DeepSeek tercapai. Coba lagi beberapa saat.",
};

export async function deepseekChat(opts: {
  apiKey: string;
  model: string;
  system: string;
  user: string;
  /** Ask for a JSON object (the prompt must mention JSON). */
  json?: boolean;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<{ text: string; tokens: AiTokens }> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${opts.apiKey}` },
      body: JSON.stringify({
        model: opts.model,
        messages: [
          { role: "system", content: opts.system },
          { role: "user", content: opts.user },
        ],
        temperature: 0.3,
        // Flash reasons before answering and those tokens count here: leave room for both.
        max_tokens: opts.maxTokens ?? 8000,
        ...(opts.json ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 180_000),
    });
  } catch (error) {
    throw new AiError(`DeepSeek tidak dapat dihubungi: ${(error as Error).message}`);
  }
  if (!res.ok) {
    const detail = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new AiError(
      STATUS[res.status] ??
        `DeepSeek menolak permintaan (${res.status}): ${detail?.error?.message ?? ""}`.trim(),
    );
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string }; finish_reason?: string }[];
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
      prompt_cache_hit_tokens?: number;
      prompt_cache_miss_tokens?: number;
      completion_tokens_details?: { reasoning_tokens?: number };
    };
  };
  const u = data.usage;
  const tokens: AiTokens = {
    promptTokens: u?.prompt_tokens ?? 0,
    cacheHitTokens: u?.prompt_cache_hit_tokens ?? 0,
    cacheMissTokens: u?.prompt_cache_miss_tokens ?? u?.prompt_tokens ?? 0,
    completionTokens: u?.completion_tokens ?? 0,
    reasoningTokens: u?.completion_tokens_details?.reasoning_tokens ?? 0,
  };
  const choice = data.choices?.[0];
  const text = choice?.message?.content ?? "";
  if (!text)
    throw new AiError(
      choice?.finish_reason === "length"
        ? "Jawaban DeepSeek terpotong (batas token habis untuk penalaran)."
        : "DeepSeek mengembalikan jawaban kosong.",
      tokens,
    );
  return { text, tokens };
}

export type AiBalance = {
  available: boolean;
  currency: string;
  total: number;
  granted: number;
  toppedUp: number;
};

/** The account balance (GET /user/balance); the USD entry when there are several. */
export async function deepseekBalance(apiKey: string): Promise<AiBalance> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/user/balance`, {
      headers: { authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    throw new AiError(`DeepSeek tidak dapat dihubungi: ${(error as Error).message}`);
  }
  if (!res.ok) throw new AiError(STATUS[res.status] ?? `Saldo tidak dapat dibaca (${res.status}).`);
  const data = (await res.json()) as {
    is_available?: boolean;
    balance_infos?: {
      currency: string;
      total_balance: string;
      granted_balance: string;
      topped_up_balance: string;
    }[];
  };
  const info = data.balance_infos?.find((b) => b.currency === "USD") ?? data.balance_infos?.[0];
  return {
    available: !!data.is_available,
    currency: info?.currency ?? "USD",
    total: Number(info?.total_balance ?? 0),
    granted: Number(info?.granted_balance ?? 0),
    toppedUp: Number(info?.topped_up_balance ?? 0),
  };
}
