// The analysis page as a briefing document: cover, contents, then one page per section.
// Every section is exactly one A4 page (long lists are cut to their top rows), so the page
// numbers in the contents are known in advance. Charts are inline SVG; no network needed.
import type { Analysis } from "@fkdm/shared";
import { esc, shortRegion } from "./html.ts";

const NAVY = "#0b1736";
const GOLD = "#f5b82e";
const INK = "#1c2f63";
const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#6a4ce2"];
const NEUTRAL = "#b8bcc6";
const STATUS = { submitted: "#fbb315", accepted: "#0aac23", rejected: "#dc3c3d" };
const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const LEVEL_TEXT = { normal: "Normal", waspada: "Waspada", siaga: "Siaga", awas: "Awas" } as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

const nf = new Intl.NumberFormat("id-ID");
const n = (v: number) => nf.format(v);
const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

export function hoursText(h: number | null) {
  if (h === null) return "-";
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} menit`;
  return h < 48 ? `${Math.round(h)} jam` : `${Math.round(h / 24)} hari`;
}

/** "+12%", "-5%", "tetap", "+3 (sebelumnya 0)"; empty without a previous period. */
export function change(now: number, before: number | null | undefined) {
  if (before === null || before === undefined) return "";
  if (before === 0) return now ? `+${n(now)} dari 0` : "tetap";
  const p = Math.round(((now - before) / before) * 100);
  return p ? `${p > 0 ? "+" : ""}${p}%` : "tetap";
}

function bucketLabel(start: string, bucket: Analysis["trend"]["bucket"]) {
  const [y, m, d] = start.split("-").map(Number);
  const mon = MONTHS[(m ?? 1) - 1];
  if (bucket === "year") return String(y);
  if (bucket === "month") return `${mon} ${String(y).slice(2)}`;
  return `${d} ${mon}`;
}

/** The main findings in plain sentences, for the executive summary. */
export function findings(a: Analysis): string[] {
  const out: string[] = [];
  const where = shortRegion(a.scope.name);
  const diff = a.previous ? change(a.total, a.previous.total) : "";
  out.push(
    `Tercatat ${n(a.total)} laporan di ${where}${diff && diff !== "tetap" ? ` (${diff} dibanding periode sebelumnya)` : diff === "tetap" ? ", sama dengan periode sebelumnya" : ""}.`,
  );
  const field = a.fields.find((f) => f.code !== "-");
  if (field && a.total)
    out.push(
      `Bidang terbanyak: ${field.name}, ${n(field.count)} laporan (${pct(field.count, a.total)}%).`,
    );
  const region = a.regions.rows.find((r) => r.code !== "-");
  if (region)
    out.push(
      `Wilayah dengan laporan terbanyak: ${shortRegion(region.name)} (${n(region.count)} laporan${region.high ? `, ${n(region.high)} mendesak` : ""}).`,
    );
  if (a.urgency.high)
    out.push(
      `${n(a.urgency.high)} laporan mendesak (${pct(a.urgency.high, a.total)}% dari total).`,
    );
  const decided = a.status.accepted + a.status.rejected;
  if (decided)
    out.push(
      `${pct(a.status.accepted, decided)}% laporan yang sudah diputuskan diterima; ${n(a.status.submitted)} masih menunggu tinjauan.`,
    );
  if (a.kpis.medianHours !== null)
    out.push(`Separuh laporan diputuskan dalam ${hoursText(a.kpis.medianHours)} atau kurang.`);
  const peak = [...a.rhythm].sort((x, y) => y.count - x.count)[0];
  if (peak && peak.count > 1)
    out.push(
      `Kejadian paling sering dilaporkan pada ${DAYS[peak.dow - 1]} sekitar pukul ${String(peak.hour).padStart(2, "0")}.00 WIB.`,
    );
  if (a.kpis.reporters)
    out.push(
      `${n(a.kpis.reporters)} pelapor aktif, ${n(a.kpis.newReporters)} di antaranya baru pertama kali melapor.`,
    );
  return out;
}

// ---------------- Charts (SVG) ----------------

/** Columns over time, stacked by series; y gridlines; a label every few columns. */
function columns(
  labels: string[],
  series: { name: string; color: string; values: number[] }[],
  w = 680,
  h = 250,
) {
  const pad = { l: 34, r: 8, t: 10, b: 26 };
  const totals = labels.map((_, i) => series.reduce((a, s) => a + (s.values[i] ?? 0), 0));
  const max = Math.max(1, ...totals);
  const step = max <= 5 ? 1 : Math.ceil(max / 4);
  const top = Math.ceil(max / step) * step;
  const iw = w - pad.l - pad.r;
  const ih = h - pad.t - pad.b;
  const bw = iw / Math.max(1, labels.length);
  const y = (v: number) => pad.t + ih - (v / top) * ih;
  let out = "";
  for (let v = 0; v <= top; v += step)
    out += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="#ece5d6"/><text x="${pad.l - 6}" y="${y(v) + 3}" font-size="9" text-anchor="end" fill="#6b6b7b">${v}</text>`;
  const every = Math.ceil(labels.length / 12);
  labels.forEach((label, i) => {
    let base = 0;
    const x = pad.l + i * bw + bw * 0.15;
    const width = Math.max(1, bw * 0.7);
    for (const s of series) {
      const v = s.values[i] ?? 0;
      if (!v) continue;
      out += `<rect x="${x}" y="${y(base + v)}" width="${width}" height="${y(base) - y(base + v)}" fill="${s.color}" stroke="#fff" stroke-width="0.6"/>`;
      base += v;
    }
    if (i % every === 0)
      out += `<text x="${x + width / 2}" y="${h - 8}" font-size="9" text-anchor="middle" fill="#6b6b7b">${esc(label)}</text>`;
  });
  return `<svg viewBox="0 0 ${w} ${h}" width="100%">${out}</svg>`;
}

const legend = (items: { name: string; color: string }[]) =>
  `<div class="legend">${items.map((i) => `<span><i style="background:${i.color}"></i>${esc(i.name)}</span>`).join("")}</div>`;

/** One whole split into parts: a segmented bar and a legend with counts and shares. */
function split(parts: { name: string; count: number; color: string }[]) {
  const total = parts.reduce((a, p) => a + p.count, 0);
  if (!total) return `<p class="muted">Tidak ada data.</p>`;
  return `<div class="seg">${parts
    .filter((p) => p.count)
    .map((p) => `<i style="flex:${p.count};background:${p.color}"></i>`)
    .join("")}</div><table class="mini">${parts
    .map(
      (p) =>
        `<tr><td><i class="dot" style="background:${p.color}"></i>${esc(p.name)}</td><td class="n">${n(p.count)}</td><td class="n muted">${pct(p.count, total)}%</td></tr>`,
    )
    .join("")}</table>`;
}

/** Ranked horizontal bars. */
function ranked(rows: { name: string; count: number; color?: string; extra?: string }[]) {
  if (!rows.length) return `<p class="muted">Tidak ada data.</p>`;
  const max = Math.max(1, ...rows.map((r) => r.count));
  return `<div class="ranked">${rows
    .map(
      (r) =>
        `<div class="row"><span class="name">${r.color ? `<i class="dot" style="background:${r.color}"></i>` : ""}${esc(r.name)}</span><span class="bar"><i style="width:${(r.count / max) * 100}%;background:${r.color ?? INK}"></i></span><b>${n(r.count)}</b><span class="extra">${r.extra ?? ""}</span></div>`,
    )
    .join("")}</div>`;
}

const heat = (v: number, max: number) =>
  v ? `rgba(37,125,224,${(0.18 + 0.82 * (v / max)).toFixed(2)})` : "#f3efe6";

function heatmap(a: Analysis) {
  const cells = new Map(a.rhythm.map((r) => [`${r.dow}-${r.hour}`, r.count]));
  const max = Math.max(1, ...a.rhythm.map((r) => r.count));
  const cw = 26;
  const ch = 24;
  const lx = 52;
  let out = "";
  for (let h = 0; h < 24; h += 3)
    out += `<text x="${lx + h * cw + cw / 2}" y="10" font-size="9" text-anchor="middle" fill="#6b6b7b">${String(h).padStart(2, "0")}</text>`;
  DAYS.forEach((d, di) => {
    const y = 16 + di * (ch + 3);
    out += `<text x="0" y="${y + 15}" font-size="9.5" font-weight="700" fill="#3b3b4f">${d}</text>`;
    for (let h = 0; h < 24; h++) {
      const v = cells.get(`${di + 1}-${h}`) ?? 0;
      out += `<rect x="${lx + h * cw}" y="${y}" width="${cw - 3}" height="${ch}" rx="4" fill="${heat(v, max)}"/>`;
      if (v)
        out += `<text x="${lx + h * cw + (cw - 3) / 2}" y="${y + 15.5}" font-size="8.5" text-anchor="middle" fill="${v / max > 0.55 ? "#fff" : NAVY}" font-weight="700">${v}</text>`;
    }
  });
  return `<svg viewBox="0 0 ${lx + 24 * cw} ${16 + 7 * (ch + 3)}" width="100%">${out}</svg>`;
}

// ---------------- Document ----------------

export type AnalysisDoc = {
  data: Analysis;
  logo: string | null;
  /** The view in words: region, period, issue filters. */
  scope: { label: string; value: string }[];
  printedBy: string;
  printedAt: string;
};

type Section = { id: string; title: string; lead: string; body: string };

export function analysisHtml(doc: AnalysisDoc) {
  const a = doc.data;
  const where = shortRegion(a.scope.name);
  const p = a.previous;
  const sections = buildSections(a);

  const cover = `<div class="page cover">
    <div class="cover-top">${doc.logo ? `<img src="${doc.logo}" alt="">` : ""}<div><b>FKDM <span>Jakarta</span></b><small>Forum Kewaspadaan Dini Masyarakat Provinsi DKI Jakarta</small></div></div>
    <div class="cover-mid">
      <p class="kicker">Laporan Analisis</p>
      <h1>Analisis Laporan<br>Kewaspadaan Dini</h1>
      <p class="where">${esc(where)}</p>
      <div class="cover-kpis">
        <div><b>${n(a.total)}</b><span>laporan</span></div>
        <div><b>${n(a.urgency.high)}</b><span>mendesak</span></div>
        <div><b>${n(a.kpis.reporters)}</b><span>pelapor aktif</span></div>
      </div>
    </div>
    <dl class="cover-meta">${doc.scope.map((s) => `<div><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join("")}
      <div><dt>Disusun oleh</dt><dd>${esc(doc.printedBy)}</dd></div>
      <div><dt>Dibuat</dt><dd>${esc(doc.printedAt)}</dd></div>
    </dl>
    <p class="cover-note">Dokumen internal. Hanya untuk petugas FKDM yang berwenang.</p>
    <svg class="skyline" viewBox="0 0 600 80" preserveAspectRatio="none"><path fill="rgba(255,255,255,.07)" d="M0 80V52h30V36h22v16h18V28h26v24h14V44h30v36h20V20h12V8h6v12h12v60h24V40h30v40h18V30h28v50h22V48h26v32h16V24h34v56h20V38h24v42h30V50h22v30h26V34h30v46h20V56h40v24z"/></svg>
  </div>`;

  const toc = `<div class="page">
    ${head("Daftar isi", "")}
    <ol class="toc">${sections
      .map(
        (s, i) =>
          `<li><span class="no">${String(i + 1).padStart(2, "0")}</span><span class="t"><b>${esc(s.title)}</b><small>${esc(s.lead)}</small></span><span class="dots"></span><span class="pg">${i + 3}</span></li>`,
      )
      .join("")}</ol>
    <div class="callout"><b>Cara membaca dokumen ini.</b> Angka perubahan membandingkan periode ini dengan periode sebelumnya yang sama panjang${p ? "" : " (tidak tersedia untuk rentang semua waktu)"}. Waktu dalam WIB. Daftar panjang dipotong ke baris teratas; data lengkap tersedia di halaman Analitik dan Ekspor Data panel petugas.</div>
  </div>`;

  const pages = sections
    .map(
      (s, i) =>
        `<div class="page">${head(s.title, `Bagian ${i + 1} dari ${sections.length}`, i + 1)}<p class="lead">${esc(s.lead)}</p>${s.body}</div>`,
    )
    .join("");

  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Analisis Laporan FKDM ${esc(where)}</title><style>${CSS}</style></head><body>${cover}${toc}${pages}</body></html>`;
}

const head = (title: string, right: string, no?: number) =>
  `<div class="head"><span class="brandline">FKDM <b>Jakarta</b> · Analisis Laporan</span><span>${esc(right)}</span></div><h2>${no ? `<span class="no">${String(no).padStart(2, "0")}</span>` : ""}${esc(title)}</h2>`;

function kpi(label: string, value: string, sub: string, tone: string) {
  return `<div class="kpi" style="--tone:${tone}"><span class="l">${esc(label)}</span><b>${esc(value)}</b><span class="s">${esc(sub)}</span></div>`;
}

type Highlight = { value: string; text: string };

/** "Sorotan": up to four cards, a big number and what it means. */
function highlights(items: (Highlight | null | false | undefined)[]) {
  const list = items.filter((i): i is Highlight => !!i).slice(0, 4);
  if (!list.length) return "";
  return `<div class="hl"><p class="hl-t">Sorotan</p><div class="hl-g">${list
    .map(
      (i, k) =>
        `<div><em>${String(k + 1).padStart(2, "0")}</em><b>${esc(i.value)}</b><span>${esc(i.text)}</span></div>`,
    )
    .join("")}</div></div>`;
}

function buildSections(a: Analysis): Section[] {
  const p = a.previous;
  const decided = a.status.accepted + a.status.rejected;
  const fields = a.fields.filter((f) => f.code !== "-");
  const top = fields.slice(0, 5);
  const colorOf = (code: string) => {
    const i = fields.findIndex((f) => f.code === code);
    return i >= 0 && i < 6 ? (SERIES[i] ?? NEUTRAL) : NEUTRAL;
  };
  const labels = a.trend.points.map((pt) => bucketLabel(pt.start, a.trend.bucket));

  // 1. Executive summary
  const summary: Section = {
    id: "ringkasan",
    title: "Ringkasan eksekutif",
    lead: "Angka utama periode ini dan temuan yang perlu diperhatikan.",
    body: `<div class="kpis">
      ${kpi("Laporan", n(a.total), change(a.total, p?.total) || "sepanjang waktu", "#3d7bf0")}
      ${kpi("Diterima", n(a.status.accepted), decided ? `${pct(a.status.accepted, decided)}% dari yang diputuskan` : "-", "#2fc28a")}
      ${kpi("Mendesak", n(a.urgency.high), change(a.urgency.high, p?.high) || `${pct(a.urgency.high, a.total)}% dari laporan`, "#f2575f")}
      ${kpi("Pelapor aktif", n(a.kpis.reporters), `${n(a.kpis.newReporters)} pelapor baru`, "#a06cf5")}
      ${kpi("Median tinjau", hoursText(a.kpis.medianHours), p?.medianHours != null ? `sebelumnya ${hoursText(p.medianHours)}` : "dari masuk ke keputusan", "#f8b52c")}
    </div>
    <h3>Temuan utama</h3>
    <ul class="findings">${findings(a)
      .map((f) => `<li>${esc(f)}</li>`)
      .join("")}</ul>
    ${
      a.aiSummary?.analysis
        ? `<h3>Analisis AI pekan terakhir</h3><div class="quote"><small>Pekan ${esc(a.aiSummary.weekStart)} s.d. ${esc(a.aiSummary.weekEnd)} · tingkat ${esc(LEVEL_TEXT[a.aiSummary.analysis.level])}</small><p><b>${esc(a.aiSummary.analysis.headline)}</b></p><ol class="recs">${a.aiSummary.analysis.recommendations
            .slice(0, 3)
            .map((r) => `<li>${esc(r)}</li>`)
            .join("")}</ol></div>`
        : a.aiSummary
          ? `<h3>Ringkasan mingguan terakhir</h3><div class="quote"><small>Pekan ${esc(a.aiSummary.weekStart)} s.d. ${esc(a.aiSummary.weekEnd)}</small><p>${esc(a.aiSummary.summary)}</p></div>`
          : ""
    }
    <div class="glance"><p class="hl-t">Sekilas</p><div class="cols3">
      <div><h3>Bidang teratas</h3>${ranked(fields.slice(0, 3).map((f) => ({ name: f.name, count: f.count, color: colorOf(f.code) })))}</div>
      <div><h3>Wilayah teratas</h3>${ranked(
        a.regions.rows
          .filter((r) => r.code !== "-")
          .slice(0, 3)
          .map((r) => ({ name: shortRegion(r.name), count: r.count })),
      )}</div>
      <div><h3>Status keputusan</h3>${split([
        { name: "Menunggu", count: a.status.submitted, color: STATUS.submitted },
        { name: "Diterima", count: a.status.accepted, color: STATUS.accepted },
        { name: "Ditolak", count: a.status.rejected, color: STATUS.rejected },
      ])}</div>
    </div></div>`,
  };

  // 2. Trend
  const others = a.total - top.reduce((s, f) => s + f.count, 0);
  const byStart = new Map<string, Map<string, number>>();
  for (const r of a.fieldTrend) {
    const m = byStart.get(r.start) ?? new Map<string, number>();
    const key = top.some((f) => f.code === r.code) ? r.code : "other";
    m.set(key, (m.get(key) ?? 0) + r.count);
    byStart.set(r.start, m);
  }
  const stacked = [
    ...top.map((f) => ({
      name: f.name,
      color: colorOf(f.code),
      values: a.trend.points.map((pt) => byStart.get(pt.start)?.get(f.code) ?? 0),
    })),
    ...(others > 0
      ? [
          {
            name: "Lainnya",
            color: NEUTRAL,
            values: a.trend.points.map((pt) => byStart.get(pt.start)?.get("other") ?? 0),
          },
        ]
      : []),
  ];
  const busiest = [...a.trend.points].sort((x, y) => y.count - x.count)[0];
  const rising = fields
    .filter((f) => f.previous !== null && f.count > (f.previous ?? 0))
    .sort((x, y) => y.count - (y.previous ?? 0) - (x.count - (x.previous ?? 0)))[0];
  const pts = a.trend.points;
  const lastTwo =
    pts.length >= 2
      ? ([pts[pts.length - 2]?.count ?? 0, pts[pts.length - 1]?.count ?? 0] as const)
      : null;
  const trend: Section = {
    id: "tren",
    title: "Tren laporan",
    lead: "Jumlah laporan masuk per satuan waktu, total dan per bidang.",
    body: `<h3>Total laporan</h3>${columns(labels, [{ name: "Laporan", color: INK, values: a.trend.points.map((pt) => pt.count) }])}
      ${busiest?.count ? `<p class="muted">Puncak: ${esc(bucketLabel(busiest.start, a.trend.bucket))} dengan ${n(busiest.count)} laporan.</p>` : ""}
      <h3>Per bidang</h3>${columns(labels, stacked, 680, 210)}${legend(stacked)}
      ${highlights([
        busiest?.count
          ? {
              value: n(busiest.count),
              text: `laporan pada ${bucketLabel(busiest.start, a.trend.bucket)}, titik tertinggi periode ini`,
            }
          : null,
        rising
          ? {
              value: change(rising.count, rising.previous),
              text: `${rising.name} naik paling banyak dibanding periode sebelumnya`,
            }
          : null,
        lastTwo
          ? {
              value: change(lastTwo[1], lastTwo[0]) || "-",
              text: "perubahan satuan waktu terakhir dibanding sebelumnya",
            }
          : null,
        top[0]
          ? {
              value: `${pct(top[0].count, a.total)}%`,
              text: `laporan berasal dari bidang ${top[0].name}`,
            }
          : null,
      ])}`,
  };

  // 3. Composition
  const composition: Section = {
    id: "komposisi",
    title: "Komposisi laporan",
    lead: "Status keputusan, tingkat urgensi, jenis laporan, dan sub-kategori terbanyak.",
    body: `<div class="cols3">
      <div><h3>Status</h3>${split([
        { name: "Menunggu", count: a.status.submitted, color: STATUS.submitted },
        { name: "Diterima", count: a.status.accepted, color: STATUS.accepted },
        { name: "Ditolak", count: a.status.rejected, color: STATUS.rejected },
      ])}</div>
      <div><h3>Urgensi</h3>${split([
        { name: "Biasa", count: a.urgency.normal, color: NEUTRAL },
        { name: "Mendesak", count: a.urgency.high, color: STATUS.rejected },
      ])}</div>
      <div><h3>Jenis laporan</h3>${split(
        a.reportType.slice(0, 3).map((t, i) => ({
          name: t.name,
          count: t.count,
          color: t.code === "-" ? NEUTRAL : (SERIES[i] ?? NEUTRAL),
        })),
      )}</div>
    </div>
    <h3>Sub-kategori teratas</h3>${ranked(a.subCategories.map((c) => ({ name: c.name, count: c.count, color: c.color ?? undefined })))}
    ${highlights([
      decided
        ? {
            value: `${pct(a.status.accepted, decided)}%`,
            text: "laporan yang diputuskan dinilai layak dan diterima",
          }
        : null,
      a.total
        ? {
            value: `${pct(a.status.submitted, a.total)}%`,
            text: `laporan (${n(a.status.submitted)}) masih menunggu tinjauan petugas`,
          }
        : null,
      a.subCategories[0] && a.total
        ? {
            value: `${pct(a.subCategories[0].count, a.total)}%`,
            text: `laporan masuk kategori ${a.subCategories[0].name}`,
          }
        : null,
      a.total
        ? {
            value: `${pct(a.urgency.high, a.total)}%`,
            text: "laporan ditandai mendesak oleh pelapor",
          }
        : null,
    ])}`,
  };

  // 4. Rhythm
  const byDay = DAYS.map((_, d) =>
    a.rhythm.filter((r) => r.dow === d + 1).reduce((s, r) => s + r.count, 0),
  );
  const night = a.rhythm.filter((r) => r.hour >= 18 || r.hour < 6).reduce((s, r) => s + r.count, 0);
  const peak = [...a.rhythm].sort((x, y) => y.count - x.count)[0];
  const byHour = Array.from({ length: 24 }, (_, h) =>
    a.rhythm.filter((r) => r.hour === h).reduce((s, r) => s + r.count, 0),
  );
  const window3 = a.total
    ? byHour
        .map((_, h) => ({
          start: h,
          count: (byHour[h] ?? 0) + (byHour[(h + 1) % 24] ?? 0) + (byHour[(h + 2) % 24] ?? 0),
        }))
        .sort((x, y) => y.count - x.count)[0]
    : undefined;
  const rhythm: Section = {
    id: "waktu",
    title: "Pola waktu kejadian",
    lead: "Kapan kejadian yang dilaporkan terjadi, per hari dan jam (WIB). Makin gelap, makin sering.",
    body: `<div class="facts">
      <div><span>Paling rawan</span><b>${peak ? `${DAYS[peak.dow - 1]}, ${String(peak.hour).padStart(2, "0")}.00` : "-"}</b></div>
      <div><span>Hari tersibuk</span><b>${a.total ? DAYS[byDay.indexOf(Math.max(...byDay))] : "-"}</b></div>
      <div><span>Malam (18.00-06.00)</span><b>${pct(night, a.total)}%</b></div>
    </div>${heatmap(a)}
    <h3>Per hari</h3>${ranked(DAYS.map((d, i) => ({ name: d, count: byDay[i] ?? 0 })))}
    ${highlights([
      a.total
        ? {
            value: `${pct((byDay[5] ?? 0) + (byDay[6] ?? 0), a.total)}%`,
            text: "kejadian terjadi pada akhir pekan (Sabtu dan Minggu)",
          }
        : null,
      window3
        ? {
            value: `${String(window3.start).padStart(2, "0")}.00-${String((window3.start + 3) % 24).padStart(2, "0")}.00`,
            text: `rentang 3 jam paling rawan, ${pct(window3.count, a.total)}% kejadian`,
          }
        : null,
      a.total
        ? {
            value: `${pct(night, a.total)}%`,
            text: "kejadian terjadi malam hari, saat pengawasan biasanya lebih longgar",
          }
        : null,
    ])}`,
  };

  // 5. Regions
  const level = { kota: "kota/kabupaten", kecamatan: "kecamatan", kelurahan: "kelurahan" }[
    a.regions.level
  ];
  const rows = a.regions.rows.slice(0, 12);
  const mRegions = a.regions.rows.filter((r) => r.code !== "-").slice(0, 8);
  const mFields = fields.slice(0, 5);
  const cell = new Map(a.matrix.map((m) => [`${m.region}|${m.field}`, m.count]));
  const mMax = Math.max(
    1,
    ...mRegions.flatMap((r) => mFields.map((f) => cell.get(`${r.code}|${f.code}`) ?? 0)),
  );
  const firstRegion = a.regions.rows.find((r) => r.code !== "-");
  const noDetail = a.regions.rows.find((r) => r.code === "-");
  const regionUp = a.regions.rows
    .filter((r) => r.code !== "-" && r.previous !== null && r.count > (r.previous ?? 0))
    .sort((x, y) => y.count - (y.previous ?? 0) - (x.count - (x.previous ?? 0)))[0];
  const regions: Section = {
    id: "wilayah",
    title: "Sebaran wilayah",
    lead: `Laporan per ${level} di ${shortRegion(a.scope.name)}, dan bidang yang terkumpul di tiap wilayah.`,
    body: `${ranked(
      rows.map((r) => ({
        name: r.code === "-" ? r.name : shortRegion(r.name),
        count: r.count,
        color: r.code === "-" ? NEUTRAL : undefined,
        extra: [change(r.count, r.previous), r.high ? `${r.high} mendesak` : ""]
          .filter(Boolean)
          .join(" · "),
      })),
    )}${a.regions.rows.length > rows.length ? `<p class="muted">${a.regions.rows.length - rows.length} wilayah lain tidak ditampilkan.</p>` : ""}
    ${
      mRegions.length && mFields.length
        ? `<h3>Isu × wilayah</h3><table class="matrix"><tr><th></th>${mFields.map((f) => `<th><i class="dot" style="background:${colorOf(f.code)}"></i>${esc(f.name)}</th>`).join("")}</tr>${mRegions
            .map(
              (r) =>
                `<tr><th>${esc(shortRegion(r.name))}</th>${mFields
                  .map((f) => {
                    const v = cell.get(`${r.code}|${f.code}`) ?? 0;
                    return `<td style="background:${heat(v, mMax)};color:${v / mMax > 0.55 ? "#fff" : NAVY}">${v || "·"}</td>`;
                  })
                  .join("")}</tr>`,
            )
            .join("")}</table>`
        : ""
    }
    ${highlights([
      firstRegion && a.total
        ? {
            value: `${pct(firstRegion.count, a.total)}%`,
            text: `laporan terpusat di ${shortRegion(firstRegion.name)}`,
          }
        : null,
      {
        value: n(a.regions.rows.filter((r) => r.code !== "-" && r.high > 0).length),
        text: `${level} memiliki laporan mendesak`,
      },
      regionUp
        ? {
            value: change(regionUp.count, regionUp.previous),
            text: `${shortRegion(regionUp.name)} naik paling banyak dibanding periode sebelumnya`,
          }
        : null,
      noDetail && a.total
        ? {
            value: `${pct(noDetail.count, a.total)}%`,
            text: `laporan lokasinya tidak sampai tingkat ${level}`,
          }
        : null,
    ])}`,
  };

  // 6. Fields
  const mostRejected = fields
    .filter((f) => f.accepted + f.rejected >= 2 && f.rejected > 0)
    .sort(
      (x, y) => y.rejected / (y.accepted + y.rejected) - x.rejected / (x.accepted + x.rejected),
    )[0];
  const mostUrgent = [...fields].sort((x, y) => y.high - x.high)[0];
  const timed = fields.filter((f) => f.medianHours !== null);
  const fastest = [...timed].sort((x, y) => (x.medianHours ?? 0) - (y.medianHours ?? 0))[0];
  const slowest = [...timed].sort((x, y) => (y.medianHours ?? 0) - (x.medianHours ?? 0))[0];
  const quality: Section = {
    id: "bidang",
    title: "Kualitas & respons per bidang",
    lead: "Volume, perubahan, hasil tinjauan, laporan mendesak, dan kecepatan keputusan per bidang.",
    body: `<table class="data"><tr><th>Bidang</th><th class="n">Laporan</th><th class="n">Perubahan</th><th class="n">Diterima</th><th class="n">Ditolak</th><th class="n">Mendesak</th><th class="n">Median tinjau</th></tr>${a.fields
      .slice(0, 18)
      .map((f) => {
        const d = f.accepted + f.rejected;
        return `<tr><td><i class="dot" style="background:${colorOf(f.code)}"></i>${esc(f.name)}</td><td class="n"><b>${n(f.count)}</b></td><td class="n">${change(f.count, f.previous) || "-"}</td><td class="n">${d ? `${pct(f.accepted, d)}%` : "-"}</td><td class="n">${d ? `${pct(f.rejected, d)}%` : "-"}</td><td class="n">${f.high || "0"}</td><td class="n">${hoursText(f.medianHours)}</td></tr>`;
      })
      .join("")}</table>
      <p class="muted">Persentase diterima dan ditolak dihitung dari laporan yang sudah diputuskan. Median tinjau: waktu dari laporan masuk sampai diputuskan.</p>
      ${a.fields.length <= 10 ? `<h3>Volume per bidang</h3>${ranked(a.fields.map((f) => ({ name: f.name, count: f.count, color: colorOf(f.code), extra: f.high ? `${f.high} mendesak` : "" })))}` : ""}
      ${highlights([
        mostRejected
          ? {
              value: `${pct(mostRejected.rejected, mostRejected.accepted + mostRejected.rejected)}%`,
              text: `laporan ${mostRejected.name} ditolak, tertinggi di antara bidang`,
            }
          : null,
        mostUrgent?.high
          ? {
              value: n(mostUrgent.high),
              text: `laporan mendesak di bidang ${mostUrgent.name}, terbanyak`,
            }
          : null,
        fastest
          ? {
              value: hoursText(fastest.medianHours),
              text: `median tinjau ${fastest.name}, paling cepat`,
            }
          : null,
        slowest && slowest !== fastest
          ? {
              value: hoursText(slowest.medianHours),
              text: `median tinjau ${slowest.name}, paling lama`,
            }
          : null,
      ])}`,
  };

  // 7. Community
  const per = a.kpis.reporters ? (a.total / a.kpis.reporters).toFixed(1).replace(".", ",") : "-";
  const community: Section = {
    id: "komunitas",
    title: "Komunitas pelapor",
    lead: "Siapa yang melapor pada periode ini dan frasa yang paling sering mereka gunakan.",
    body: `<div class="facts">
      <div><span>Pelapor aktif</span><b>${n(a.kpis.reporters)}</b></div>
      <div><span>Pelapor baru</span><b>${n(a.kpis.newReporters)}</b></div>
      <div><span>Laporan per pelapor</span><b>${per}</b></div>
    </div>
    <div class="cols2"><div><h3>Jenis kelamin pelapor</h3>${split([
      { name: "Laki-laki", count: a.gender.male, color: SERIES[0] ?? NEUTRAL },
      { name: "Perempuan", count: a.gender.female, color: SERIES[1] ?? NEUTRAL },
      { name: "Tidak diisi", count: a.gender.unknown, color: NEUTRAL },
    ])}</div><div><h3>Pelapor paling aktif</h3>${
      a.topReporters.length
        ? `<table class="data"><tr><th>#</th><th>Pelapor</th><th class="n">Laporan</th><th class="n">Diterima</th></tr>${a.topReporters
            .map(
              (r, i) =>
                `<tr><td>${i + 1}</td><td>${esc(r.name)}<br><span class="code">${esc(r.code)}</span></td><td class="n">${n(r.count)}</td><td class="n">${n(r.accepted)}</td></tr>`,
            )
            .join("")}</table>`
        : `<p class="muted">Tidak ada data.</p>`
    }</div></div>
    <h3>Kata kunci tersering</h3><div class="chips">${
      a.keywords
        .slice(0, 30)
        .map(
          (k) =>
            `<span><i class="dot" style="background:${k.color ?? NEUTRAL}"></i>${esc(k.phrase)} <small>${k.count}</small></span>`,
        )
        .join("") || `<p class="muted">Belum ada frasa yang berulang.</p>`
    }</div>
    ${highlights([
      a.total && a.topReporters.length
        ? {
            value: `${pct(
              a.topReporters.reduce((s, r) => s + r.count, 0),
              a.total,
            )}%`,
            text: `laporan dikirim oleh ${a.topReporters.length} pelapor paling aktif`,
          }
        : null,
      a.kpis.reporters
        ? {
            value: `${pct(a.kpis.newReporters, a.kpis.reporters)}%`,
            text: "pelapor aktif baru pertama kali melapor",
          }
        : null,
      a.gender.male + a.gender.female
        ? {
            value: `${pct(a.gender.female, a.gender.male + a.gender.female + a.gender.unknown)}%`,
            text: "laporan dikirim pelapor perempuan",
          }
        : null,
    ])}`,
  };

  // 8. Method
  const method: Section = {
    id: "metode",
    title: "Catatan metodologi",
    lead: "Sumber data, definisi angka, dan batasan dokumen ini.",
    body: `<dl class="defs">
      <dt>Sumber data</dt><dd>Laporan masyarakat di aplikasi FKDM yang tidak dihapus, dalam wilayah tugas penyusun dokumen. Wilayah di luar tugas tidak ikut dihitung.</dd>
      <dt>Periode</dt><dd>Dihitung dari waktu laporan masuk (WIB). Periode pembanding adalah rentang yang sama panjang tepat sebelumnya, dengan filter yang sama.</dd>
      <dt>Pola waktu kejadian</dt><dd>Memakai waktu kejadian yang diisi pelapor, bukan waktu laporan masuk.</dd>
      <dt>Bidang</dt><dd>Kelompok kategori di bawah jenis laporan (Informasi Awal, Laporan Kejadian). Kategori versi lama dikelompokkan menurut induknya.</dd>
      <dt>Wilayah</dt><dd>Satu tingkat di bawah wilayah yang dianalisis. Laporan lama yang lokasinya tidak sampai tingkat itu dihitung sebagai "Tanpa rincian".</dd>
      <dt>Median tinjau</dt><dd>Waktu tengah dari laporan masuk sampai diterima atau ditolak, untuk laporan yang sudah diputuskan.</dd>
      <dt>Pelapor baru</dt><dd>Pelapor yang laporan pertamanya sepanjang masa jatuh pada periode ini.</dd>
      <dt>Pelapor paling aktif</dt><dd>Laporan sensitif hanya dihitung bila penyusun berhak melihat identitas pelapornya.</dd>
      <dt>Kata kunci</dt><dd>Frasa dua kata yang paling sering muncul di judul dan uraian 500 laporan terbaru.</dd>
    </dl>`,
  };

  return [summary, trend, composition, rhythm, regions, quality, community, method];
}

const CSS = `
@page{size:A4;margin:14mm 14mm 16mm}
*{box-sizing:border-box}
body{margin:0;font:9.5pt/1.5 "Helvetica Neue",Helvetica,Arial,sans-serif;color:#1b1b2f;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{height:266mm;overflow:hidden;break-after:page;position:relative}
.page:last-child{break-after:auto}
h2{font-size:20pt;line-height:1.15;margin:10px 0 4px;color:${NAVY};letter-spacing:-.01em}
h3{font-size:10pt;margin:16px 0 6px;color:${NAVY}}
.head{display:flex;justify-content:space-between;align-items:center;font-size:8pt;color:#7a7a88;padding-bottom:6px;border-bottom:2px solid ${GOLD}}
.brandline b{color:${NAVY}}
.lead{margin:0 0 10px;color:#5b5b6b;font-size:10pt}
.muted{color:#7a7a88;font-size:8.5pt}
.code{font-family:Menlo,Consolas,monospace;font-size:7.5pt;color:#7a7a88}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;vertical-align:0}
/* Cover */
.cover{background:${NAVY};color:#fff;border-radius:14px;padding:22mm 16mm;display:flex;flex-direction:column}
.cover:before{content:"";position:absolute;right:-60mm;top:-50mm;width:150mm;height:150mm;border-radius:50%;background:radial-gradient(circle,rgba(245,184,46,.35),transparent 65%)}
.cover-top{display:flex;align-items:center;gap:12px;position:relative}
.cover-top img{width:48px;height:48px}
.cover-top b{font-size:15pt}.cover-top b span{color:${GOLD}}
.cover-top small{display:block;color:rgba(255,255,255,.65);font-size:8.5pt}
.cover-mid{margin-top:42mm;position:relative}
.kicker{display:inline-block;margin:0;padding:4px 12px;border-radius:99px;background:rgba(245,184,46,.15);color:${GOLD};font-weight:700;font-size:9pt;letter-spacing:.08em;text-transform:uppercase}
.cover h1{font-size:34pt;line-height:1.08;margin:12px 0 8px;letter-spacing:-.02em}
.where{font-size:15pt;color:${GOLD};margin:0;font-weight:700}
.cover-kpis{display:flex;gap:12px;margin-top:16mm}
.cover-kpis div{flex:1;border:1px solid rgba(255,255,255,.15);border-radius:12px;padding:12px 14px;background:rgba(255,255,255,.04)}
.cover-kpis b{display:block;font-size:22pt}.cover-kpis span{color:rgba(255,255,255,.7);font-size:9pt}
.cover-meta{margin:auto 0 0;display:grid;grid-template-columns:1fr 1fr;gap:10px 20px;position:relative;padding-top:12px;border-top:1px solid rgba(255,255,255,.15)}
.cover-meta dt{font-size:7.5pt;color:rgba(255,255,255,.55);text-transform:uppercase;letter-spacing:.06em}
.cover-meta dd{margin:2px 0 0;font-weight:700;font-size:10pt}
.cover-note{position:relative;margin:12px 0 0;font-size:8pt;color:rgba(255,255,255,.55)}
.skyline{position:absolute;left:0;right:0;bottom:0;width:100%;height:30mm}
/* Contents */
.toc{list-style:none;margin:18px 0 0;padding:0}
.toc li{display:flex;align-items:flex-end;gap:12px;padding:11px 0;border-bottom:1px solid #eee8db}
.toc .no{font-size:18pt;font-weight:800;color:${GOLD};width:40px;line-height:1}
.toc .t{display:flex;flex-direction:column}.toc .t b{font-size:12pt;color:${NAVY}}.toc .t small{color:#7a7a88;font-size:8.5pt}
.toc .dots{flex:1;border-bottom:1.5px dotted #cfc6b3;margin-bottom:5px}
.toc .pg{font-weight:800;color:${NAVY};font-size:12pt}
.callout{margin-top:22px;background:#f6f1e6;border-left:4px solid ${GOLD};border-radius:8px;padding:12px 14px;font-size:9pt;color:#3b3b4f}
/* Blocks */
.kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:6px 0 4px}
.kpi{border-radius:12px;padding:10px 11px;background:#fff;border:1px solid #ece5d6;border-top:4px solid var(--tone)}
.kpi .l{display:block;font-size:8pt;color:#5b5b6b;font-weight:700}
.kpi b{display:block;font-size:17pt;color:${NAVY};margin:2px 0}
.kpi .s{font-size:7.5pt;color:#7a7a88}
.findings{margin:0;padding:0;list-style:none}
.findings li{padding:7px 10px 7px 30px;position:relative;border-radius:8px;margin-bottom:5px;background:#f8f5ee}
.findings li:before{content:"";position:absolute;left:11px;top:12px;width:8px;height:8px;border-radius:2px;background:${GOLD};transform:rotate(45deg)}
.quote{background:${NAVY};color:#fff;border-radius:12px;padding:12px 14px}
.quote small{color:${GOLD};font-weight:700}.quote p{margin:4px 0 0}
.recs{margin:6px 0 0;padding-left:16px;font-size:8.5pt;color:rgba(255,255,255,.82)}.recs li{margin-top:2px}
.legend{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:8pt;color:#3b3b4f;margin-top:4px}
.legend i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px}
.seg{display:flex;gap:2px;height:18px;border-radius:6px;overflow:hidden;margin-bottom:8px}.seg i{display:block}
table{width:100%;border-collapse:collapse}
.mini td{padding:3px 0;font-size:8.5pt;border-bottom:1px solid #f1ece1}
td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
.cols3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px}
.cols2{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.ranked .row{display:grid;grid-template-columns:42% 1fr 34px 30%;align-items:center;gap:8px;padding:4px 0;font-size:8.5pt}
.ranked .name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600;color:${NAVY}}
.ranked .bar{height:8px;background:#f1ece1;border-radius:4px;overflow:hidden}.ranked .bar i{display:block;height:100%;border-radius:4px}
.ranked b{text-align:right;color:${NAVY}}
.ranked .extra{color:#7a7a88;font-size:7.5pt;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.facts{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px}
.facts div{background:#f6f1e6;border-radius:10px;padding:9px 12px}.facts span{display:block;font-size:8pt;color:#7a7a88}.facts b{font-size:13pt;color:${NAVY}}
.matrix{border-collapse:separate;border-spacing:3px;font-size:8.5pt;table-layout:fixed}
.matrix th{font-size:8pt;text-align:left;color:#3b3b4f;font-weight:700;vertical-align:bottom}
.matrix td{text-align:center;height:24px;border-radius:5px;font-weight:700}
.data{font-size:8.5pt}
.glance{position:absolute;left:0;right:0;bottom:0;border:1px solid #ece5d6;border-radius:14px;padding:12px 14px;background:#fffdf8}
.glance .hl-t{color:#b07a00}.glance h3{margin-top:4px}
.glance .ranked .row{grid-template-columns:48% 1fr 26px 0}
h2 .no{display:inline-grid;place-items:center;width:34px;height:34px;margin-right:10px;border-radius:10px;background:${NAVY};color:${GOLD};font-size:13pt;vertical-align:3px}
.mini td:first-child{width:auto}.mini td.n{width:38px;white-space:nowrap}
.hl{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(135deg,${NAVY} 0%,#1c2f63 100%);border-radius:14px;padding:13px 14px 14px;color:#fff;overflow:hidden}
.hl:after{content:"";position:absolute;right:-30px;top:-40px;width:140px;height:140px;border-radius:50%;background:radial-gradient(circle,rgba(245,184,46,.22),transparent 65%)}
.hl-t{margin:0 0 9px;font-size:8pt;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:${GOLD};position:relative}
/* Cards share the full width whatever their number. */
.hl-g{display:flex;gap:10px;position:relative}
.hl-g div{flex:1 1 0;min-width:0;position:relative;display:flex;flex-direction:column;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:10px 11px}
.hl-g div:before{content:"";position:absolute;top:-1px;left:11px;width:28px;height:3px;border-radius:0 0 3px 3px;background:${GOLD}}
.hl-g em{font-style:normal;font-size:7pt;font-weight:800;color:rgba(255,255,255,.45);letter-spacing:.08em}
.hl-g b{display:block;font-size:16pt;color:#fff;line-height:1.1;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hl-g span{display:block;margin-top:4px;font-size:7.8pt;color:rgba(255,255,255,.78);line-height:1.4}
.data th{background:${NAVY};color:#fff;padding:6px 8px;text-align:left;font-weight:600}
.data td{padding:6px 8px;border-bottom:1px solid #eee8db}
.data tr:nth-child(even) td{background:#fbf9f4}
.chips{display:flex;flex-wrap:wrap;gap:5px}
.chips span{background:#f6f1e6;border-radius:99px;padding:3px 10px;font-size:8.5pt}
.chips small{color:#7a7a88}
.defs{display:grid;grid-template-columns:42mm 1fr;gap:9px 14px;margin:6px 0 0}
.defs dt{font-weight:700;color:${NAVY}}.defs dd{margin:0;color:#3b3b4f}
`;
