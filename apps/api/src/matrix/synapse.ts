// Synapse admin/client API calls made with the server's admin token.
const env = process.env;

/** Chat is on when the homeserver, its admin token and the chat client are configured. */
export const matrix =
  env.MATRIX_SERVER_URL && env.MATRIX_ADMIN_TOKEN && env.MATRIX_SERVER_NAME && env.MATRIX_CLIENT_URL
    ? {
        serverUrl: env.MATRIX_SERVER_URL.replace(/\/$/, ""),
        serverName: env.MATRIX_SERVER_NAME,
        clientUrl: env.MATRIX_CLIENT_URL.replace(/\/$/, ""),
        adminToken: env.MATRIX_ADMIN_TOKEN,
        hashKey: env.MATRIX_HASH_KEY ?? "",
      }
    : null;

export type Matrix = NonNullable<typeof matrix>;

export class MatrixError extends Error {
  constructor(
    readonly status: number,
    readonly errcode: string | undefined,
    message: string,
  ) {
    super(message);
  }
}

export async function synapse<T>(
  m: Matrix,
  method: "GET" | "POST" | "PUT",
  path: string,
  body?: unknown,
  attempt = 1,
): Promise<T> {
  const res = await fetch(m.serverUrl + path, {
    method,
    headers: { authorization: `Bearer ${m.adminToken}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => ({}))) as T & {
    errcode?: string;
    error?: string;
    retry_after_ms?: number;
  };
  // Rate limited (e.g. creating many rooms): wait as told, a few times.
  if (res.status === 429 && attempt < 5) {
    await new Promise((r) => setTimeout(r, Math.min(json.retry_after_ms ?? 1000, 10_000)));
    return synapse(m, method, path, body, attempt + 1);
  }
  if (!res.ok)
    throw new MatrixError(
      res.status,
      json.errcode,
      `${method} ${path}: ${json.error ?? res.status}`,
    );
  return json;
}

export const enc = encodeURIComponent;
