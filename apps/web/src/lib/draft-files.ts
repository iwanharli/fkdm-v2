"use client";

// Photos of an unsent report, kept in IndexedDB (localStorage is too small for them) so a closed
// tab or a dropped connection does not lose them. Wiped on sign-out with the rest of the drafts.
export const DRAFT_DB = "fkdm-drafts";
const STORE = "files";

function request<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DRAFT_DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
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

// Storage blocked or full (private mode): the form still works, only without saved photos.
export const saveDraftFiles = (key: string, files: File[]) =>
  request("readwrite", (s) => s.put(files, key)).catch(() => {});
export const loadDraftFiles = (key: string) =>
  request<File[] | undefined>("readonly", (s) => s.get(key)).then(
    (f) => f ?? [],
    () => [] as File[],
  );
export const clearDraftFiles = (key: string) =>
  request("readwrite", (s) => s.delete(key)).catch(() => {});
