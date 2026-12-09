"use client";

import type { CreateReportInput } from "@fkdm/shared";

// Reports sent without signal: kept on this phone (IndexedDB, photos included) and sent when the
// signal returns. The submission key makes every retry safe: the server never stores one twice.
// Wiped on sign-out with the drafts (stored-state.ts).
export const OUTBOX_DB = "fkdm-outbox";
const STORE = "reports";

export type OutboxItem = {
  key: string;
  userId: string;
  input: CreateReportInput;
  queuedAt: number;
  /** Set when the server refused it (not a network problem): shown, no more retries. */
  error?: string;
};

function request<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(OUTBOX_DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE, { keyPath: "key" });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const req = run(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => {
        resolve(req.result as T);
        db.close();
      };
      req.onerror = () => {
        reject(req.error);
        db.close();
      };
    };
  });
}

export const putOutbox = (item: OutboxItem) => request("readwrite", (s) => s.put(item));
export const removeOutbox = (key: string) =>
  request("readwrite", (s) => s.delete(key)).catch(() => {});
export const listOutbox = (userId: string) =>
  request<OutboxItem[]>("readonly", (s) => s.getAll()).then(
    (all) => all.filter((i) => i.userId === userId).sort((a, b) => a.queuedAt - b.queuedAt),
    () => [] as OutboxItem[],
  );

/** No answer from the server at all (offline, dropped connection), as opposed to a refusal. */
export function isNetworkError(error: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const e = error as { name?: string; message?: string; status?: number; code?: string };
  if (e?.status !== undefined && e.status > 0) return false;
  if (e?.code && e.code !== "INTERNAL_SERVER_ERROR" && e.code !== "SERVICE_UNAVAILABLE")
    return false;
  return (
    e?.name === "TypeError" ||
    /fetch|network|load failed|connection/i.test(e?.message ?? "") ||
    e?.status === 0
  );
}
