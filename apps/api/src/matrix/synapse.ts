// Synapse admin/client API calls made with the server's admin token. The connection comes from
// Pengaturan › Chat (settings table, secrets encrypted) when switched on, else from MATRIX_*.

import { decryptSecret, schema } from "@fkdm/db";
import { CHAT_SETTING } from "@fkdm/shared";
import { eq } from "drizzle-orm";
import { db } from "../db.ts";

export type Matrix = {
  serverUrl: string;
  serverName: string;
  clientUrl: string;
  adminToken: string;
  hashKey: string;
  /** Read-only homeserver database, for unread counts; null when not set. */
  dbUrl: string | null;
};

export type StoredChat = {
  enabled: boolean;
  serverUrl: string;
  serverName: string;
  clientUrl: string;
  /** base64(iv | tag | ciphertext) */
  adminTokenEnc: string | null;
  hashKeyEnc: string | null;
  dbUrlEnc: string | null;
};

export const CHAT_DEFAULTS: StoredChat = {
  enabled: false,
  serverUrl: "",
  serverName: "",
  clientUrl: "",
  adminTokenEnc: null,
  hashKeyEnc: null,
  dbUrlEnc: null,
};

export async function loadChatSettings(): Promise<StoredChat> {
  const [row] = await db
    .select({ value: schema.settings.value })
    .from(schema.settings)
    .where(eq(schema.settings.key, CHAT_SETTING));
  return { ...CHAT_DEFAULTS, ...(row?.value as Partial<StoredChat> | undefined) };
}

const trim = (u: string) => u.replace(/\/$/, "");
const open = (enc: string | null) => (enc ? decryptSecret(enc) : null);

/** The connection described by stored settings (when on and complete), else by MATRIX_*. */
export function matrixFrom(s: StoredChat): {
  matrix: Matrix | null;
  source: "settings" | "env" | "none";
} {
  const token = open(s.adminTokenEnc);
  if (s.enabled && s.serverUrl && s.serverName && s.clientUrl && token)
    return {
      matrix: {
        serverUrl: trim(s.serverUrl),
        serverName: s.serverName,
        clientUrl: trim(s.clientUrl),
        adminToken: token,
        hashKey: open(s.hashKeyEnc) ?? "",
        dbUrl: open(s.dbUrlEnc),
      },
      source: "settings",
    };
  const env = process.env;
  if (
    env.MATRIX_SERVER_URL &&
    env.MATRIX_ADMIN_TOKEN &&
    env.MATRIX_SERVER_NAME &&
    env.MATRIX_CLIENT_URL
  )
    return {
      matrix: {
        serverUrl: trim(env.MATRIX_SERVER_URL),
        serverName: env.MATRIX_SERVER_NAME,
        clientUrl: trim(env.MATRIX_CLIENT_URL),
        adminToken: env.MATRIX_ADMIN_TOKEN,
        hashKey: env.MATRIX_HASH_KEY ?? "",
        dbUrl: env.MATRIX_DB_URL || null,
      },
      source: "env",
    };
  return { matrix: null, source: "none" };
}

// Read at most once a minute: every page load asks for the unread count.
let cached: { at: number; matrix: Matrix | null } | null = null;

/** Chat is on when the homeserver, its admin token and the chat client are configured. */
export async function getMatrix(): Promise<Matrix | null> {
  if (cached && Date.now() - cached.at < 60_000) return cached.matrix;
  const { matrix } = matrixFrom(await loadChatSettings());
  cached = { at: Date.now(), matrix };
  return matrix;
}

/** After saving the settings, so the next request uses them. */
export const forgetMatrix = () => {
  cached = null;
};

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
