// Printable HTML for PDF exports: one report in full, or a documentation pack of many reports.
// Everything is inline (styles, logo and photos as data URIs) so Chrome needs no network.
import type { ReportDetail } from "@fkdm/shared";
import type { ExportRow } from "./data.ts";
import { STATUS_TEXT } from "./format.ts";

export const esc = (s: unknown) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );
const text = (s: string | null | undefined) => esc(s).replace(/\n/g, "<br>");
/** "Kota Administrasi Jakarta Selatan" → "Jakarta Selatan", as in the app. */
export const shortRegion = (s: string) =>
  s.replace("Kota Administrasi ", "").replace("Kabupaten Administrasi ", "Kab. ");

/** "8 Des 2026, 14.45 WIB" */
export const wib = (d: Date | null | undefined) =>
  d
    ? `${d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })} WIB`
    : "-";

export type Photo = { name: string; src: string };

const CSS = `
*{box-sizing:border-box}
body{margin:0;font:10.5pt/1.5 "Helvetica Neue",Helvetica,Arial,sans-serif;color:#1b1b2f;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1{font-size:18pt;line-height:1.25;margin:6px 0 4px;color:#0b1736}
h2{font-size:11pt;margin:0 0 8px;color:#0b1736;text-transform:uppercase;letter-spacing:.06em}
.brand{display:flex;align-items:center;justify-content:space-between;background:#0b1736;color:#fff;border-radius:10px;padding:10px 14px;border-bottom:3px solid #f5b82e}
.brand .l{display:flex;align-items:center;gap:10px}
.brand img{width:34px;height:34px}
.brand b{font-size:12pt}.brand b span{color:#f5b82e}
.brand small{display:block;color:rgba(255,255,255,.65);font-size:8pt}
.brand .r{text-align:right;font-size:8pt;color:rgba(255,255,255,.75)}
.tags{display:flex;gap:6px;align-items:center;margin-top:14px}
.tag{display:inline-block;border-radius:99px;padding:2px 9px;font-size:8pt;font-weight:700}
.st-submitted{background:#fdf1d6;color:#8a5a00}.st-accepted{background:#ddf2e7;color:#1d6b4c}.st-rejected{background:#fbe1e4;color:#b01f30}
.urgent{background:#d62839;color:#fff}
.code{font-family:Menlo,Consolas,monospace;font-size:9pt;color:#5b5b6b}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;margin:12px 0;padding:10px 12px;background:#f6f1e6;border-radius:10px}
.grid div{min-width:0}.grid dt{font-size:7.5pt;color:#7a7a88;text-transform:uppercase;letter-spacing:.05em}.grid dd{margin:0;font-weight:600}
section{margin-top:14px;break-inside:avoid-page}
section.flow{break-inside:auto}
.box{border:1px solid #e7e1d4;border-radius:10px;padding:10px 12px}
.decision{border-left:4px solid #1f8a5b;background:#f1faf5}
.decision.rej{border-left-color:#d62839;background:#fdf3f4}
.muted{color:#7a7a88;font-size:8.5pt}
.timeline{list-style:none;margin:0;padding:0}
.timeline li{padding:6px 0 6px 14px;border-left:2px solid #e7e1d4;position:relative}
.timeline li:before{content:"";position:absolute;left:-5px;top:11px;width:8px;height:8px;border-radius:50%;background:#0b1736}
.timeline p{margin:3px 0 0;background:#f6f1e6;border-radius:6px;padding:4px 8px}
.photos{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.photos.small{grid-template-columns:1fr 1fr 1fr}
.photos figure{margin:0;break-inside:avoid}
.photos img{width:100%;height:auto;max-height:240px;object-fit:cover;border-radius:6px;border:1px solid #e7e1d4}
.photos.small img{max-height:150px}
.photos figcaption{font-size:7.5pt;color:#7a7a88;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.report{break-before:page}
.kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:12px 0}
.kpi{border-radius:10px;padding:10px;background:#f6f1e6}.kpi b{display:block;font-size:16pt;color:#0b1736}.kpi span{font-size:8pt;color:#5b5b6b}
table{width:100%;border-collapse:collapse;font-size:9pt}
th{text-align:left;background:#0b1736;color:#fff;padding:5px 8px;font-weight:600}
td{padding:5px 8px;border-bottom:1px solid #eee8db}
td.n{text-align:right;font-variant-numeric:tabular-nums}
a{color:#1d4ed8;text-decoration:none}
`;

const page = (title: string, body: string) =>
  `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`;

const brand = (logo: string | null, right: string) =>
  `<div class="brand"><div class="l">${
    logo ? `<img src="${logo}" alt="">` : ""
  }<div><b>FKDM <span>Jakarta</span></b><small>Forum Kewaspadaan Dini Masyarakat DKI Jakarta</small></div></div><div class="r">${right}</div></div>`;

const tags = (status: keyof typeof STATUS_TEXT, urgent: boolean, code: string) =>
  `<div class="tags"><span class="tag st-${status}">${STATUS_TEXT[status]}</span>${
    urgent ? `<span class="tag urgent">Mendesak</span>` : ""
  }<span class="code">${esc(code)}</span></div>`;

const field = (label: string, value: string) =>
  `<div><dt>${esc(label)}</dt><dd>${value}</dd></div>`;

const photoGrid = (photos: Photo[], small = false) =>
  photos.length
    ? `<div class="photos${small ? " small" : ""}">${photos
        .map(
          (p) =>
            `<figure><img src="${p.src}" alt=""><figcaption>${esc(p.name)}</figcaption></figure>`,
        )
        .join("")}</div>`
    : "";

const EVENT_LABEL = {
  created: "Laporan dibuat",
  comment: "Komentar",
  assigned: "Pelapor ditandai",
  unassigned: "Tanda pelapor dilepas",
  status_changed: "Status diubah",
} as const;

export function reportHtml(
  r: ReportDetail,
  opts: {
    logo: string | null;
    photos: Photo[];
    documents: string[];
    printedBy: string;
    link: string;
  },
) {
  const region = r.regionPath.map((g) => shortRegion(g.name)).join(" › ") || "-";
  const category = r.categoryPath.map((c) => c.name).join(" › ") || r.customCategory || "-";
  const contact = [r.reporter.email, r.reporter.phone].filter(Boolean).join(" · ");
  const decided = r.status !== "submitted";
  const note = [...r.events].reverse().find((e) => e.type === "status_changed")?.body;
  const maps = r.location
    ? `https://www.google.com/maps?q=${r.location.lat},${r.location.lng}`
    : null;

  const body = `
${brand(opts.logo, `Dicetak ${esc(wib(new Date()))}<br>oleh ${esc(opts.printedBy)}`)}
${tags(r.status, r.urgency === "high", r.code)}
<h1>${esc(r.title)}</h1>
<dl class="grid">
  ${field("Waktu kejadian", esc(wib(r.occurredAt)))}
  ${field("Waktu laporan", esc(wib(r.createdAt)))}
  ${field("Wilayah", esc(region))}
  ${field("Kategori", esc(category))}
  ${field("Pelapor", `${esc(r.reporter.name)} <span class="code">${esc(r.reporter.code)}</span>${contact ? `<br><span class="muted">${esc(contact)}</span>` : ""}`)}
  ${field("Peninjau", r.reviewer ? `${esc(r.reviewer.name)}<br><span class="muted">${esc(wib(r.reviewer.reviewedAt))}</span>` : r.status === "submitted" ? "Belum ditinjau" : "-")}
</dl>
${
  decided
    ? `<section class="box decision${r.status === "rejected" ? " rej" : ""}"><h2>Keputusan: ${STATUS_TEXT[r.status]}</h2>${note ? text(note) : '<span class="muted">Tanpa catatan.</span>'}</section>`
    : ""
}
<section class="flow"><h2>Uraian kejadian</h2>${text(r.description)}</section>
${r.suggestedAction ? `<section><h2>Usulan penanganan</h2>${text(r.suggestedAction)}</section>` : ""}
${r.stakeholder ? `<section><h2>Pihak terkait</h2>${text(r.stakeholder)}</section>` : ""}
<section><h2>Lokasi kejadian</h2>${text(r.locationText)}<br><span class="muted">${esc(region)}${
    r.location
      ? ` · ${r.location.lat.toFixed(6)}, ${r.location.lng.toFixed(6)} · <a href="${esc(maps)}">Google Maps</a>`
      : ""
  }${r.distanceM !== null ? ` · ${Math.round(r.distanceM)} m dari posisi pelapor` : ""}</span></section>
${
  r.assignees.length
    ? `<section><h2>Pelapor ditandai</h2>${r.assignees.map((a) => `${esc(a.name)} <span class="code">${esc(a.code)}</span>`).join(", ")}</section>`
    : ""
}
<section class="flow"><h2>Riwayat</h2><ul class="timeline">${r.events
    .map((e) => {
      const label =
        e.type === "status_changed" && e.toStatus
          ? `Laporan ${STATUS_TEXT[e.toStatus].toLowerCase()}`
          : EVENT_LABEL[e.type];
      return `<li><b>${esc(label)}</b> <span class="muted">· ${esc(e.actorName ?? "Sistem")} · ${esc(wib(e.createdAt))}</span>${e.body ? `<p>${text(e.body)}</p>` : ""}</li>`;
    })
    .join("")}</ul></section>
<section class="flow"><h2>Lampiran (${r.attachments.length})</h2>${
    r.attachments.length ? "" : '<span class="muted">Tidak ada lampiran.</span>'
  }${photoGrid(opts.photos)}${
    opts.documents.length
      ? `<p class="muted">Dokumen: ${opts.documents.map(esc).join(", ")}</p>`
      : ""
  }${
    r.attachments.length > opts.photos.length + opts.documents.length
      ? `<p class="muted">${r.attachments.length - opts.photos.length - opts.documents.length} foto tidak dimuat di PDF ini; lihat di halaman laporan: <a href="${esc(opts.link)}">${esc(opts.link)}</a></p>`
      : ""
  }</section>`;
  return page(`Laporan ${r.code}`, body);
}

export type Summary = {
  total: number;
  submitted: number;
  accepted: number;
  rejected: number;
  urgent: number;
  byArea: { name: string; count: number }[];
};

export function documentationHtml(opts: {
  logo: string | null;
  rows: (ExportRow & { photos: Photo[]; documents: number })[];
  summary: Summary;
  filters: [string, string][];
  printedBy: string;
  limit: number;
}) {
  const s = opts.summary;
  const pct = (n: number) => (s.total ? `${Math.round((n / s.total) * 100)}%` : "0%");
  const cover = `
${brand(opts.logo, `Dicetak ${esc(wib(new Date()))}<br>oleh ${esc(opts.printedBy)}`)}
<h1 style="margin-top:18px">Dokumentasi Laporan</h1>
<dl class="grid">${opts.filters.map(([k, v]) => field(k, esc(v))).join("")}</dl>
<div class="kpis">
  <div class="kpi"><b>${s.total}</b><span>Total laporan</span></div>
  <div class="kpi"><b>${s.submitted}</b><span>Menunggu · ${pct(s.submitted)}</span></div>
  <div class="kpi"><b>${s.accepted}</b><span>Diterima · ${pct(s.accepted)}</span></div>
  <div class="kpi"><b>${s.rejected}</b><span>Ditolak · ${pct(s.rejected)}</span></div>
  <div class="kpi"><b>${s.urgent}</b><span>Mendesak · ${pct(s.urgent)}</span></div>
</div>
${
  s.byArea.length
    ? `<section><h2>Sebaran wilayah</h2><table><tr><th>Wilayah</th><th style="text-align:right">Laporan</th></tr>${s.byArea
        .map((a) => `<tr><td>${esc(shortRegion(a.name))}</td><td class="n">${a.count}</td></tr>`)
        .join("")}</table></section>`
    : ""
}
${
  s.total > opts.rows.length
    ? `<p class="muted" style="margin-top:12px">Dokumen ini memuat ${opts.rows.length} laporan pertama (urut waktu kejadian) dari ${s.total}. Persempit filter untuk melihat sisanya, atau unduh Excel untuk seluruh data.</p>`
    : ""
}`;

  const reports = opts.rows
    .map((r) => {
      const region = [
        r.city && shortRegion(r.city),
        r.district ? `Kec. ${r.district}` : null,
        r.village,
      ]
        .filter(Boolean)
        .join(" › ");
      const category = [r.kind, r.field, r.category].filter(Boolean).join(" › ");

      return `<article class="report">
${tags(r.status, r.urgency === "high", r.code)}
<h1>${esc(r.title)}</h1>
<dl class="grid">
  ${field("Waktu kejadian", esc(wib(r.occurredAt)))}
  ${field("Waktu laporan", esc(wib(r.createdAt)))}
  ${field("Wilayah", esc(region || "-"))}
  ${field("Kategori", esc(category || "-"))}
  ${field("Pelapor", `${esc(r.reporter)} <span class="code">${esc(r.reporterCode)}</span>`)}
  ${field("Peninjau", r.reviewer ? `${esc(r.reviewer)} · ${esc(wib(r.reviewedAt))}` : r.status === "submitted" ? "Belum ditinjau" : "-")}
</dl>
${r.reviewNote ? `<section class="box decision${r.status === "rejected" ? " rej" : ""}"><h2>Catatan tinjauan</h2>${text(r.reviewNote)}</section>` : ""}
<section class="flow"><h2>Uraian</h2>${text(r.description)}</section>
<section><h2>Lokasi</h2>${text(r.locationText)}${r.lat !== null ? ` <span class="muted">· ${r.lat.toFixed(6)}, ${r.lng?.toFixed(6)}</span>` : ""}</section>
${
  r.photos.length || r.documents
    ? `<section class="flow"><h2>Dokumentasi</h2>${photoGrid(r.photos, true)}${r.documents ? `<p class="muted">${r.documents} lampiran ${r.photos.length ? "lain " : ""}tidak ditampilkan di dokumen ini.</p>` : ""}</section>`
    : ""
}
</article>`;
    })
    .join("");
  return page("Dokumentasi Laporan FKDM", cover + reports);
}
