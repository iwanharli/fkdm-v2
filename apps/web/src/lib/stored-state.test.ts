import { beforeEach, expect, test } from "vitest";
import { clearStored, handOver, patchStoredFilters, readStored, takeOnce } from "./stored-state";

/** Minimal Web Storage for node. */
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
  } as Storage;
}

beforeEach(() => {
  const local = memoryStorage();
  const session = memoryStorage();
  // Object.keys() over a real Storage returns its keys; mimic that with a Proxy.
  const keyed = (s: Storage) =>
    new Proxy(s, {
      ownKeys: () => Array.from({ length: s.length }, (_, i) => s.key(i) as string),
      getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
    });
  Object.assign(globalThis, {
    window: { localStorage: keyed(local), sessionStorage: keyed(session) },
  });
});

test("patching filters for another page drops the page number and empty values", () => {
  patchStoredFilters("admin.reports", { q: "banjir", page: "4", status: "accepted" });
  patchStoredFilters("admin.reports", { q: "jalan rusak", status: "" });
  expect(readStored("admin.reports", {})).toEqual({ q: "jalan rusak" });
});

test("sign-out clears only this app's keys", () => {
  patchStoredFilters("admin.reports", { q: "x" });
  handOver("next", "/admin/reports/FK-1");
  window.localStorage.setItem("other-app", "keep");
  clearStored();
  expect(readStored("admin.reports", null)).toBeNull();
  expect(takeOnce("next")).toBeNull();
  expect(window.localStorage.getItem("other-app")).toBe("keep");
});

test("hand-overs are read once", () => {
  handOver("next", "/reports");
  expect(takeOnce("next")).toBe("/reports");
  expect(takeOnce("next")).toBeNull();
});
