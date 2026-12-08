// v1 attachment files -> v2 storage. v1 files are only read. Keys follow the v2 layout
// (reports/YYYY/MM/…) and are derived from the v1 report code, so re-running finds the same file.
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import convert from "heic-convert";

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "video/mp4": "mp4",
};

export const isHeic = (mime: string | null, path: string) =>
  /hei[cf]/i.test(mime ?? "") || /\.hei[cf]$/i.test(path);

/** v2 storage key for the n-th file of a v1 report. HEIC files are stored as JPEG. */
export function v2Key(issueCode: string, n: number, createdAt: Date, mime: string): string {
  const y = createdAt.getFullYear();
  const m = String(createdAt.getMonth() + 1).padStart(2, "0");
  const safe = issueCode.replace(/[^A-Za-z0-9-]/g, "_");
  return `reports/${y}/${m}/v1-${safe}-${n}.${EXT[mime] ?? "bin"}`;
}

export type Prepared = { key: string; mime: string; size: number; converted: boolean };

/**
 * Reads a v1 file, converts HEIC to JPEG, and (unless dryRun) writes it under v2 storage.
 * An existing target is kept, so an interrupted copy can simply run again.
 */
export async function prepareFile(opts: {
  v1Dir: string;
  v2Dir: string;
  v1Path: string;
  mime: string | null;
  issueCode: string;
  n: number;
  createdAt: Date;
  dryRun: boolean;
}): Promise<Prepared | null> {
  const src = join(opts.v1Dir, opts.v1Path);
  const heic = isHeic(opts.mime, opts.v1Path);
  const mime = heic ? "image/jpeg" : (opts.mime ?? "application/octet-stream");
  const key = v2Key(opts.issueCode, opts.n, opts.createdAt, mime);
  const target = join(opts.v2Dir, key);

  const existing = await stat(target).catch(() => null);
  if (existing) return { key, mime, size: existing.size, converted: heic };
  const source = await stat(src).catch(() => null);
  if (!source) return null;
  if (!heic && opts.dryRun) return { key, mime, size: source.size, converted: false };

  let bytes: Uint8Array = await readFile(src);
  if (heic) bytes = new Uint8Array(await convert({ buffer: bytes, format: "JPEG", quality: 0.9 }));
  if (!opts.dryRun) {
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, bytes, { flag: "wx" });
  }
  return { key, mime, size: bytes.byteLength, converted: heic };
}
