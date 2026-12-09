"use client";

// Page state (filters, sort, page, tab) lives in localStorage so every route stays a clean path
// without query strings. Keys are prefixed and wiped on sign-out (see use-sign-out.ts), so the
// next person on a shared browser starts fresh.
import { useCallback, useEffect, useState } from "react";

const PREFIX = "fkdm:";

type Values = Record<string, string>;

export function readStored<T>(name: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(PREFIX + name);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeStored(name: string, value: unknown) {
  try {
    window.localStorage.setItem(PREFIX + name, JSON.stringify(value));
  } catch {
    // Storage full or blocked (private mode): the page still works for this visit.
  }
}

/** Merges filter values for a page that is about to be opened (e.g. a keyword clicked elsewhere). */
export function patchStoredFilters(name: string, patch: Values) {
  const next = { ...readStored<Values>(name, {}), ...patch };
  if (!("page" in patch)) delete next.page;
  for (const [k, v] of Object.entries(next)) if (!v) delete next[k];
  writeStored(name, next);
}

/** Removes every saved filter (on sign-out). */
export function clearStored() {
  try {
    for (const key of Object.keys(window.localStorage))
      if (key.startsWith(PREFIX)) window.localStorage.removeItem(key);
    for (const key of Object.keys(window.sessionStorage))
      if (key.startsWith(PREFIX)) window.sessionStorage.removeItem(key);
    // Photos of unsent reports (see draft-files.ts).
    window.indexedDB?.deleteDatabase("fkdm-drafts");
    // Reports waiting for signal (report-outbox.ts): a shared phone keeps nothing of the account.
    window.indexedDB?.deleteDatabase("fkdm-outbox");
  } catch {}
}

/**
 * A page's filters as string values: `get("q")`, `set({ q: "banjir" })`. Any change except to
 * `page` goes back to page 1; empty values are removed.
 */
export function useStoredFilters(name: string) {
  const [values, setValues] = useState<Values>(() => readStored<Values>(name, {}));
  useEffect(() => writeStored(name, values), [name, values]);
  const get = useCallback((k: string) => values[k] ?? "", [values]);
  const set = useCallback((patch: Values) => {
    setValues((current) => {
      const next = { ...current, ...patch };
      if (!("page" in patch)) delete next.page;
      for (const [k, v] of Object.entries(next)) if (!v) delete next[k];
      return next;
    });
  }, []);
  return { get, set };
}

// ---- One-off hand-overs between pages (sessionStorage: this tab only, read once) ----

/** Remembers a value for the next page to pick up with `takeOnce`. */
export function handOver(name: string, value: string) {
  try {
    window.sessionStorage.setItem(PREFIX + name, value);
  } catch {}
}

export function takeOnce(name: string): string | null {
  try {
    const value = window.sessionStorage.getItem(PREFIX + name);
    window.sessionStorage.removeItem(PREFIX + name);
    return value;
  } catch {
    return null;
  }
}

/** Where to go after signing in: set before sending someone to /login. */
export function rememberNext(path: string) {
  handOver("next", path);
}

/**
 * The page to open after signing in: set by the app (`rememberNext`) or as a short-lived cookie
 * by proxy.ts. Read without removing (the login page may render more than once); `clearNext`
 * once it has been used.
 */
export function readNext(): string | null {
  if (typeof document === "undefined") return null; // Server render: nothing to read yet.
  let fromApp: string | null = null;
  try {
    fromApp = window.sessionStorage.getItem(`${PREFIX}next`);
  } catch {}
  const match = /(?:^|; )fkdm_next=([^;]*)/.exec(document.cookie);
  return fromApp ?? (match ? decodeURIComponent(match[1] ?? "") : null);
}

export function clearNext() {
  takeOnce("next");
  // biome-ignore lint/suspicious/noDocumentCookie: expiring the one-off cookie proxy.ts set; Cookie Store API is not in every browser
  document.cookie = "fkdm_next=; Path=/; Max-Age=0; SameSite=Lax";
}
