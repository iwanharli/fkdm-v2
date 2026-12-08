// Attachment storage. Local disk for now; swap put() for an S3 client when object storage exists.
// shortcut: files live on the API server's disk, so this only works with a single API instance.
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";

const ROOT = resolve(
  process.env.STORAGE_DIR ?? new URL("../../../storage", import.meta.url).pathname,
);

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

/** Detects the real type from the first bytes; the browser-supplied type is not trusted. */
export function sniffType(bytes: Uint8Array): keyof typeof EXTENSIONS | null {
  const starts = (sig: number[], at = 0) => sig.every((b, i) => bytes[at + i] === b);
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  return null;
}

/** Saves a file under reports/YYYY/MM/ and returns its storage key. */
export async function putReportFile(bytes: Uint8Array, mimeType: string): Promise<string> {
  const now = new Date();
  const key = `reports/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${randomUUID()}.${EXTENSIONS[mimeType]}`;
  const path = join(ROOT, key);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes, { flag: "wx" });
  return key;
}

/** Removes files written for a request that failed afterwards. */
export async function removeFiles(keys: string[]) {
  await Promise.all(keys.map((k) => rm(join(ROOT, k), { force: true })));
}

/** Reads a stored file; keys come from the database, but the path is still kept inside ROOT. */
export async function readReportFile(key: string): Promise<Buffer> {
  const path = resolve(ROOT, key);
  if (!path.startsWith(ROOT + sep)) throw new Error("Invalid storage key");
  return readFile(path);
}

/** Reads a derived file (e.g. a watermarked copy) by its key under the storage root. */
export const readStoredFile = readReportFile;

/** Writes a derived file, replacing an older one with the same key. */
export async function writeStoredFile(key: string, bytes: Uint8Array) {
  const path = resolve(ROOT, key);
  if (!path.startsWith(ROOT + sep)) throw new Error("Invalid storage key");
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
}
