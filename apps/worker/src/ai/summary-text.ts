// Turning a week's facts into text: the AI prompt, a plain template when there is no AI,
// and cleanup of what the model returns. Pure, so it is tested without a database or API.
import type { WeeklySummary } from "@fkdm/shared";

export type Facts = NonNullable<WeeklySummary["facts"]>;

const pct = (n: number) => `${String(Math.abs(n)).replace(".", ",")}%`;

/** A few factual sentences, used when no AI key is set or the AI call fails. */
export function templateSummary(f: Facts, scopeName: string): string {
  if (!f.total)
    return f.previousTotal
      ? `Tidak ada laporan masuk di ${scopeName} sepanjang pekan, turun dari ${f.previousTotal} laporan pada pekan sebelumnya.`
      : `Tidak ada laporan masuk di ${scopeName} sepanjang pekan, sama seperti pekan sebelumnya.`;
  const s: string[] = [];
  if (!f.previousTotal)
    s.push(
      `Sepanjang pekan masuk ${f.total} laporan di ${scopeName}, sedangkan pekan sebelumnya tidak ada laporan.`,
    );
  else if (!f.changePercent)
    s.push(
      `Sepanjang pekan masuk ${f.total} laporan di ${scopeName}, sama dengan pekan sebelumnya.`,
    );
  else
    s.push(
      `Sepanjang pekan masuk ${f.total} laporan di ${scopeName}, ${f.changePercent > 0 ? "naik" : "turun"} ${pct(f.changePercent)} dari ${f.previousTotal} laporan pada pekan sebelumnya.`,
    );
  const cat = f.topCategories[0];
  if (cat) s.push(`Kategori terbanyak adalah ${cat.name} (${cat.count} laporan).`);
  const region = f.topRegions[0];
  if (region)
    s.push(`Wilayah dengan laporan terbanyak adalah ${region.name} (${region.count} laporan).`);
  if (f.urgent) s.push(`Ada ${f.urgent} laporan mendesak yang perlu perhatian.`);
  const waiting = f.total - f.accepted - f.rejected;
  s.push(
    waiting === f.total
      ? "Semua laporan masih menunggu tinjauan petugas."
      : `Dari jumlah itu, ${f.accepted} diterima, ${f.rejected} ditolak, dan ${waiting} masih menunggu tinjauan.`,
  );
  return s.join(" ");
}

export function summaryPrompt(input: {
  scopeName: string;
  weekStart: string;
  weekEnd: string;
  facts: Facts;
  excerpts: string[];
  previous: string | null;
}) {
  return [
    `Wilayah: ${input.scopeName}. Periode: ${input.weekStart} sampai ${input.weekEnd} (Senin sampai Minggu, WIB).`,
    `Data agregat (JSON): ${JSON.stringify(input.facts)}`,
    input.excerpts.length
      ? `Cuplikan laporan dari kategori terbanyak (sudah disamarkan, jangan dikutip):\n${input.excerpts.map((e) => `- ${e}`).join("\n")}`
      : "Tidak ada cuplikan laporan.",
    input.previous
      ? `Ringkasan minggu lalu (hanya untuk kesinambungan, jangan diulang): ${input.previous}`
      : "Belum ada ringkasan minggu lalu.",
  ].join("\n\n");
}

export const SYSTEM_PROMPT = `Kamu analis data Forum Kewaspadaan Dini Masyarakat (FKDM) DKI Jakarta.
Tulis ringkasan eksekutif 3 sampai 4 kalimat dalam Bahasa Indonesia yang formal tetapi mudah dibaca untuk petugas wilayah.
Sebutkan tren jumlah laporan (naik atau turun, berapa persen), kategori dan wilayah yang paling menonjol, dan hal yang perlu diperhatikan seperti laporan mendesak.
Jenis keluhan dari cuplikan boleh disinggung secara umum, tetapi jangan mengutip kata demi kata dan jangan menyebut nama orang atau alamat.
Jangan menebak makna label yang tidak jelas dan jangan menambah fakta yang tidak ada di data.
Tulis hanya paragraf ringkasan, tanpa kalimat pembuka, tanpa markdown, tanpa daftar, dan tanpa tanda pisah panjang.`;

/** Plain text even if the model adds markdown or long dashes anyway. */
export function cleanSummary(text: string) {
  return text
    .replace(/^\s*#+\s*/gm, "")
    .replace(/\*\*(.+?)\*\*/gs, "$1")
    .replace(/(?<!\w)\*(.+?)\*(?!\w)/gs, "$1")
    .replace(/\s*[—–]\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}
