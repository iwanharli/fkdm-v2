const rtf = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });

/** "2 jam yang lalu", or a date for anything older than a month. */
const rtfNumeric = new Intl.RelativeTimeFormat("id", { numeric: "always" });

export function ago(date: Date): string {
  const minutes = Math.round((date.getTime() - Date.now()) / 60_000);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, "hour");
  const days = Math.round(hours / 24);
  // Only "kemarin" in words: "kemarin dulu" / "lusa" read as slang, so 2+ days use numbers.
  if (days === -1) return "kemarin";
  if (Math.abs(days) < 30) return rtfNumeric.format(days, "day");
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

export const dateTime = (d: Date) =>
  d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

export const shortRegion = (name: string) =>
  name.replace("Kota Administrasi ", "").replace("Kabupaten Administrasi ", "Kab. ");

export const nf = new Intl.NumberFormat("id-ID");

export type Bucket = "day" | "week" | "month" | "year";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** Axis label (short) or tooltip/table label (long) for a trend bucket starting on `start` (YYYY-MM-DD). */
export function bucketLabel(start: string, bucket: Bucket, long = false): string {
  const [y, m, d] = start.split("-").map(Number) as [number, number, number];
  const month = MONTHS[m - 1];
  if (bucket === "year") return String(y);
  if (bucket === "month") return long ? `${month} ${y}` : `${month} ${String(y).slice(2)}`;
  if (bucket === "week") return long ? `Minggu mulai ${d} ${month} ${y}` : `${d} ${month}`;
  return long ? `${d} ${month} ${y}` : `${d} ${month}`;
}

export const ROLE_LABEL: Record<string, string> = {
  member: "Pelapor",
  admin: "Admin",
  superadmin: "Superadmin",
  viewer: "Pemantau",
};

/** One or two initials for an avatar: first and last word of the name. */
export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "";
  return ((parts[0]?.[0] ?? "") + last).toUpperCase();
}

/** File size for people: "820 B", "1,4 KB", "3,2 MB". */
export function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toLocaleString("id-ID", { maximumFractionDigits: 1 })} KB`;
  return `${(kb / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;
}
