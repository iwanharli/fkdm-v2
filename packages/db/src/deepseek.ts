// DeepSeek's chat API (OpenAI-compatible) with plain fetch: no SDK needed for one call.
const URL = "https://api.deepseek.com/chat/completions";

export class AiError extends Error {}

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
}): Promise<{ text: string; tokens: number }> {
  let res: Response;
  try {
    res = await fetch(URL, {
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
    usage?: { total_tokens?: number };
  };
  const choice = data.choices?.[0];
  const text = choice?.message?.content ?? "";
  if (!text)
    throw new AiError(
      choice?.finish_reason === "length"
        ? "Jawaban DeepSeek terpotong (batas token habis untuk penalaran)."
        : "DeepSeek mengembalikan jawaban kosong.",
    );
  return { text, tokens: data.usage?.total_tokens ?? 0 };
}
