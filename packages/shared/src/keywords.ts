// Frequent two-word phrases in report texts (v1's word cloud and AI fact sheet), e.g. "jalan rusak".

/** Indonesian filler words, report boilerplate, days and months (v1's list, extended). */
const STOP_WORDS = new Set(
  `dan yang di ke dari ini itu untuk dengan adalah pada juga saya kami mereka kita kamu dia anda sudah bisa ada
  akan dalam tidak tersebut oleh sebagai jika karena maka namun tetapi setelah sebelum serta atau bahwa hal ia nya
  laporan masalah kondisi terjadi mengalami terdapat telah dapat secara agar antara umum lebih semua para rapat
  saat tahun dua tiga jumlah beberapa lain lainnya masih kepada tentang sekitar merupakan menjadi dilakukan
  melakukan berada memiliki banyak sangat sampai hingga guna demi supaya lalu kemudian wib wita wit adm kel kec
  kab rt rw bpk ibu sdr yth cc no jl gg pak bapak warga tsb dgn yg utk krn sdh blm tdk ada pukul tanggal hari
  senin selasa rabu kamis jumat sabtu minggu januari februari maret april mei juni juli agustus september
  oktober november desember`.split(/\s+/),
);

/** Lower-case words of a text without punctuation, filler and very short words. */
export function keywordTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
}

export type Phrase = {
  phrase: string;
  count: number /** Most frequent tag (e.g. category) among texts using it. */;
  tag: string | null;
};

/**
 * Two-word phrases counted once per text (so one long report cannot dominate), most frequent
 * first; phrases found in a single text are left out.
 */
export function topPhrases(
  texts: { text: string; tag?: string | null }[],
  limit: number,
): Phrase[] {
  const counts = new Map<string, { count: number; tags: Map<string, number> }>();
  for (const { text, tag } of texts) {
    const words = keywordTokens(text);
    const seen = new Set<string>();
    for (let i = 0; i < words.length - 1; i++) {
      const phrase = `${words[i]} ${words[i + 1]}`;
      if (words[i] === words[i + 1] || seen.has(phrase)) continue;
      seen.add(phrase);
      const entry = counts.get(phrase) ?? { count: 0, tags: new Map() };
      entry.count += 1;
      if (tag) entry.tags.set(tag, (entry.tags.get(tag) ?? 0) + 1);
      counts.set(phrase, entry);
    }
  }
  return [...counts]
    .filter(([, e]) => e.count > 1)
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([phrase, e]) => ({
      phrase,
      count: e.count,
      tag: [...e.tags].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    }));
}

/** Removes what looks like phone numbers and emails before text leaves our servers (AI prompts). */
export function redactText(text: string, max = 220) {
  const clean = text
    .replace(/\b\d{8,}\b/g, "[nomor]")
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email]")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}
