const rtf = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });

/** "2 jam yang lalu", or a date for anything older than a month. */
export function ago(date: Date): string {
  const minutes = Math.round((date.getTime() - Date.now()) / 60_000);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return rtf.format(days, "day");
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

export const dateTime = (d: Date) =>
  d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

export const shortRegion = (name: string) =>
  name.replace("Kota Administrasi ", "").replace("Kabupaten Administrasi ", "Kab. ");

export const nf = new Intl.NumberFormat("id-ID");
