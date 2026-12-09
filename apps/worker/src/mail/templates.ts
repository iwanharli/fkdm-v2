// Email templates: table layout with inline styles, which mail clients render reliably.
// Every email also has a plain-text part. Values are escaped; only `url`s become links.
// Tone: formal Indonesian, the same frame for every email (salutation "Yth.", status label,
// title, body, action, signature of the secretariat, footer). No em dashes.
import type { EmailJob } from "@fkdm/shared";

const WEB_URL = process.env.WEB_URL ?? "http://localhost:3000";
const NAVY = "#0b1736";
const GOLD = "#f5b82e";
const RED = "#d62839";
const GREEN = "#1f8a5b";
const INK = "#1b1b2f";
const MUTED = "#6b6b7b";
const CREAM = "#f6f1e6";
const LINE = "#eee8db";

const ORG = "FKDM Provinsi DKI Jakarta";
const SIGNATURE = "Sekretariat FKDM Provinsi DKI Jakarta";
const subjectOf = (topic: string) => `${topic} | ${ORG}`;

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );

type Rendered = { subject: string; html: string; text: string };
type Tone = "info" | "success" | "danger" | "warning";

const TONES: Record<Tone, { fg: string; bg: string }> = {
  info: { fg: NAVY, bg: "#e8ecf6" },
  success: { fg: GREEN, bg: "#e3f3ea" },
  danger: { fg: RED, bg: "#fbe4e6" },
  warning: { fg: "#8a5a00", bg: "#fdf1d4" },
};

/** Small coloured label above the title, e.g. "Keamanan Akun". */
const badge = (label: string, tone: Tone) =>
  `<span style="display:inline-block;background:${TONES[tone].bg};color:${TONES[tone].fg};font-size:12px;font-weight:700;padding:5px 12px;border-radius:999px">${esc(label)}</span>`;

/** Branded frame: navy header with the logo, gold rule, white card, signature, quiet footer. */
function layout({
  preview,
  label,
  tone,
  title,
  body,
}: {
  preview: string;
  label: string;
  tone: Tone;
  title: string;
  body: string;
}) {
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>${esc(ORG)}</title></head>
<body style="margin:0;padding:0;background:${CREAM};font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${INK}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preview)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${CREAM};padding:32px 12px">
<tr><td align="center">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px">
    <tr><td style="background:${NAVY};border-radius:18px 18px 0 0;padding:22px 30px">
      <table role="presentation" cellspacing="0" cellpadding="0" width="100%"><tr>
        <td width="52" style="padding-right:14px"><img src="${WEB_URL}/logo-fkdm-dki.png" width="44" height="44" alt="Logo FKDM" style="display:block;border:0"></td>
        <td style="color:#ffffff">
          <div style="font-size:17px;font-weight:800;letter-spacing:.2px">FKDM <span style="color:${GOLD}">Provinsi DKI Jakarta</span></div>
          <div style="color:rgba(255,255,255,.65);font-size:12px;margin-top:2px">Forum Kewaspadaan Dini Masyarakat</div>
        </td>
      </tr></table>
    </td></tr>
    <tr><td style="height:5px;background:${GOLD};line-height:5px;font-size:0">&nbsp;</td></tr>
    <tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:32px 30px 28px;font-size:15px;line-height:1.65">
      ${badge(label, tone)}
      <h1 style="margin:14px 0 18px;font-size:22px;line-height:1.3;color:${NAVY}">${esc(title)}</h1>
      ${body}
      <p style="margin:28px 0 0;padding-top:18px;border-top:1px solid ${LINE}">Hormat kami,<br><b style="color:${NAVY}">${SIGNATURE}</b></p>
    </td></tr>
    <tr><td style="padding:20px 12px 8px;text-align:center;color:#8a8a99;font-size:12px;line-height:1.7">
      Email ini dikirim secara otomatis oleh Sistem Pelaporan ${ORG}.<br>Mohon untuk tidak membalas email ini.<br>
      <a href="${WEB_URL}" style="color:${NAVY};font-weight:600;text-decoration:none">${esc(WEB_URL.replace(/^https?:\/\//, ""))}</a>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

const p = (html: string, first = false) =>
  `<p style="margin:${first ? 0 : "12px"} 0 0">${html}</p>`;
const greet = (name: string) => p(`Yth. <b>${esc(name)}</b>,`, true);
const small = (text: string) =>
  `<p style="margin:14px 0 0;font-size:13px;color:${MUTED}">${text}</p>`;

const button = (url: string, label: string) =>
  `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:26px 0 6px"><tr>
  <td style="background:${NAVY};border-radius:12px;border-bottom:3px solid ${GOLD}"><a href="${esc(url)}" style="display:inline-block;padding:14px 28px;color:#ffffff;font-weight:700;font-size:15px;text-decoration:none">${esc(label)}</a></td>
</tr></table>`;

/** Validity of a one-time link and the address to paste when the button does not work. */
const linkFallback = (url: string, validity: string) =>
  small(`Tautan berlaku selama <b>${esc(validity)}</b> dan hanya dapat digunakan satu kali. Apabila tombol tidak berfungsi, salin alamat berikut ke peramban Anda:<br>
<a href="${esc(url)}" style="color:${NAVY};word-break:break-all">${esc(url)}</a>`);

/** Highlighted box: a title in the tone colour and a short explanation. */
const box = (tone: Tone, title: string, html: string) =>
  `<table role="presentation" cellspacing="0" cellpadding="0" width="100%" style="margin:24px 0 0"><tr>
  <td style="background:${TONES[tone].bg};border-left:4px solid ${TONES[tone].fg};border-radius:10px;padding:14px 16px;font-size:13px;line-height:1.6;color:${INK}">
    <b style="color:${TONES[tone].fg}">${esc(title)}</b><br>${html}
  </td></tr></table>`;

/** Label/value rows for report facts. */
const facts = (list: [string, string][]) =>
  `<table role="presentation" cellspacing="0" cellpadding="0" width="100%" style="margin:20px 0 0;border-collapse:collapse;font-size:14px;background:#fbf8f1;border-radius:12px">${list
    .map(
      ([k, v], i) =>
        `<tr><td style="padding:10px 12px 10px 16px;color:${MUTED};white-space:nowrap;vertical-align:top;${i ? `border-top:1px solid ${LINE}` : ""}">${esc(k)}</td><td style="padding:10px 16px 10px 0;font-weight:600;${i ? `border-top:1px solid ${LINE}` : ""}">${esc(v)}</td></tr>`,
    )
    .join("")}</table>`;

const factsText = (list: [string, string][]) => list.map(([k, v]) => `${k}: ${v}`).join("\n");

/** Plain-text part in the same order as the HTML. */
const plain = (name: string, ...parts: string[]) =>
  `Yth. ${name},\n\n${parts.filter(Boolean).join("\n\n")}\n\nHormat kami,\n${SIGNATURE}\n\n--\nEmail ini dikirim secara otomatis. Mohon untuk tidak membalas email ini.\n${WEB_URL}`;

export function renderEmail(job: EmailJob): Rendered {
  switch (job.template) {
    case "reset-password": {
      const { name, url, expiresInMinutes } = job.data;
      return {
        subject: subjectOf("Permintaan pembuatan kata sandi baru"),
        html: layout({
          preview: "Tautan untuk membuat kata sandi baru akun FKDM Anda.",
          label: "Keamanan Akun",
          tone: "info",
          title: "Pembuatan kata sandi baru",
          body: `${greet(name)}
${p("Kami menerima permintaan untuk mengatur ulang kata sandi akun FKDM Anda. Silakan klik tombol di bawah ini untuk membuat kata sandi baru.")}
${button(url, "Buat kata sandi baru")}
${linkFallback(url, `${expiresInMinutes} menit`)}
${box("danger", "Tidak merasa meminta?", "Abaikan email ini. Kata sandi Anda tidak akan berubah selama tautan di atas tidak digunakan.")}`,
        }),
        text: plain(
          name,
          "Kami menerima permintaan untuk mengatur ulang kata sandi akun FKDM Anda. Silakan buka tautan berikut untuk membuat kata sandi baru:",
          url,
          `Tautan berlaku selama ${expiresInMinutes} menit dan hanya dapat digunakan satu kali.`,
          "Tidak merasa meminta? Abaikan email ini. Kata sandi Anda tidak akan berubah.",
        ),
      };
    }
    case "password-changed": {
      const { name, at, how } = job.data;
      const what =
        how === "reset" ? "diatur ulang lewat tautan email" : "diubah dari halaman profil";
      const signedOut =
        how === "reset"
          ? " Demi keamanan, semua perangkat yang sebelumnya masuk telah dikeluarkan."
          : "";
      return {
        subject: subjectOf("Kata sandi akun Anda telah diubah"),
        html: layout({
          preview: `Kata sandi akun FKDM Anda ${what} pada ${at}.`,
          label: "Keamanan Akun",
          tone: "info",
          title: "Kata sandi telah diubah",
          body: `${greet(name)}
${p(`Dengan ini kami memberitahukan bahwa kata sandi akun FKDM Anda telah ${what} pada <b>${esc(at)}</b>.${signedOut}`)}
${p("Apabila perubahan ini memang Anda lakukan, tidak ada tindakan lebih lanjut yang diperlukan.")}
${box("danger", "Bukan Anda?", `Segera <a href="${WEB_URL}/forgot-password" style="color:${RED};font-weight:700">atur ulang kata sandi</a> dan hubungi koordinator wilayah Anda.`)}`,
        }),
        text: plain(
          name,
          `Dengan ini kami memberitahukan bahwa kata sandi akun FKDM Anda telah ${what} pada ${at}.${signedOut}`,
          "Apabila perubahan ini memang Anda lakukan, tidak ada tindakan lebih lanjut yang diperlukan.",
          `Bukan Anda? Segera atur ulang kata sandi di ${WEB_URL}/forgot-password dan hubungi koordinator wilayah Anda.`,
        ),
      };
    }
    case "email-change-verify": {
      const { name, newEmail, url, expiresInHours, kind } = job.data;
      if (kind === "verify")
        return {
          subject: subjectOf("Verifikasi email akun Anda"),
          html: layout({
            preview: "Mohon verifikasi alamat email akun FKDM Anda.",
            label: "Verifikasi Email",
            tone: "warning",
            title: "Verifikasi alamat email",
            body: `${greet(name)}
${p(`Alamat <b>${esc(newEmail)}</b> tercatat sebagai email akun FKDM Anda. Mohon klik tombol di bawah ini untuk memastikan alamat tersebut benar dan milik Anda.`)}
${p("Setelah terverifikasi, Anda dapat menerima email pemulihan kata sandi dan pemberitahuan, serta masuk menggunakan akun Google dengan alamat yang sama.")}
${button(url, "Verifikasi email")}
${linkFallback(url, `${expiresInHours} jam`)}
${box("danger", "Tidak merasa mendaftar?", "Abaikan email ini. Alamat Anda tidak akan dipakai tanpa verifikasi.")}`,
          }),
          text: plain(
            name,
            `Alamat ${newEmail} tercatat sebagai email akun FKDM Anda. Mohon buka tautan berikut untuk memverifikasinya:`,
            url,
            `Tautan berlaku selama ${expiresInHours} jam dan hanya dapat digunakan satu kali.`,
            "Tidak merasa mendaftar? Abaikan email ini.",
          ),
        };
      return {
        subject: subjectOf("Konfirmasi email baru akun Anda"),
        html: layout({
          preview: "Mohon konfirmasi alamat email baru akun FKDM Anda.",
          label: "Perubahan Email",
          tone: "warning",
          title: "Konfirmasi email baru",
          body: `${greet(name)}
${p(`Kami menerima permintaan agar <b>${esc(newEmail)}</b> digunakan sebagai email akun FKDM Anda. Silakan klik tombol di bawah ini untuk mengonfirmasi.`)}
${p("Email lama tetap digunakan sampai tautan ini dikonfirmasi.")}
${button(url, "Konfirmasi email baru")}
${linkFallback(url, `${expiresInHours} jam`)}
${box("danger", "Tidak merasa meminta?", "Abaikan email ini. Email akun Anda tidak akan berubah tanpa konfirmasi.")}`,
        }),
        text: plain(
          name,
          `Kami menerima permintaan agar ${newEmail} digunakan sebagai email akun FKDM Anda. Silakan buka tautan berikut untuk mengonfirmasi:`,
          url,
          `Tautan berlaku selama ${expiresInHours} jam dan hanya dapat digunakan satu kali. Email lama tetap digunakan sampai tautan ini dikonfirmasi.`,
          "Tidak merasa meminta? Abaikan email ini. Email akun Anda tidak akan berubah.",
        ),
      };
    }
    case "email-changed": {
      const { name, newEmail, at } = job.data;
      return {
        subject: subjectOf("Email akun Anda telah diganti"),
        html: layout({
          preview: `Email akun FKDM Anda diganti pada ${at}.`,
          label: "Keamanan Akun",
          tone: "info",
          title: "Email akun telah diganti",
          body: `${greet(name)}
${p(`Dengan ini kami memberitahukan bahwa email akun FKDM Anda telah diganti menjadi <b>${esc(newEmail)}</b> pada <b>${esc(at)}</b>. Alamat ini tidak lagi menerima email dari akun tersebut.`)}
${box("danger", "Bukan Anda?", "Segera hubungi superadmin atau koordinator wilayah Anda agar akun dapat diamankan.")}`,
        }),
        text: plain(
          name,
          `Dengan ini kami memberitahukan bahwa email akun FKDM Anda telah diganti menjadi ${newEmail} pada ${at}. Alamat ini tidak lagi menerima email dari akun tersebut.`,
          "Bukan Anda? Segera hubungi superadmin atau koordinator wilayah Anda agar akun dapat diamankan.",
        ),
      };
    }
    case "report-urgent": {
      const d = job.data;
      const list: [string, string][] = [
        ["Kode", d.code],
        ["Wilayah", d.region],
        ...(d.category ? [["Kategori", d.category] as [string, string]] : []),
        ["Pelapor", d.reporter],
        ["Diterima", d.at],
      ];
      return {
        subject: `[Mendesak] ${d.title} (${d.code}) | ${ORG}`,
        html: layout({
          preview: `Laporan mendesak di ${d.region} menunggu tinjauan.`,
          label: "Laporan Mendesak",
          tone: "danger",
          title: d.title,
          body: `${greet(d.name)}
${p("Terdapat laporan dengan status <b>mendesak</b> di wilayah Anda yang memerlukan peninjauan segera.")}
${facts(list)}
${button(d.url, "Tinjau laporan")}
${small("Rincian lengkap, lampiran, dan lokasi kejadian tersedia pada halaman laporan. Anda perlu masuk sebagai petugas.")}`,
        }),
        text: plain(
          d.name,
          "Terdapat laporan dengan status MENDESAK di wilayah Anda yang memerlukan peninjauan segera.",
          `${d.title}\n${factsText(list)}`,
          `Tinjau laporan: ${d.url}`,
        ),
      };
    }
    case "daily-summary": {
      const d = job.data;
      const list: [string, string][] = [
        ["Laporan masuk", `${d.incoming}${d.urgent ? ` (${d.urgent} mendesak)` : ""}`],
        ["Diputuskan", `${d.accepted} diterima, ${d.rejected} ditolak`],
        ["Menunggu tinjauan", `${d.waiting}${d.late ? ` (${d.late} lewat tenggat)` : ""}`],
        ...(d.topFields.length
          ? [
              ["Bidang terbanyak", d.topFields.map((f) => `${f.name} (${f.count})`).join(", ")] as [
                string,
                string,
              ],
            ]
          : []),
      ];
      return {
        subject: subjectOf(`Ringkasan ${d.date}: ${d.incoming} laporan di ${d.region}`),
        html: layout({
          preview: `${d.incoming} laporan masuk, ${d.waiting} menunggu tinjauan.`,
          label: "Ringkasan Harian",
          tone: "info",
          title: `Ringkasan laporan ${d.date}`,
          body: `${greet(d.name)}
${p(`Berikut kami sampaikan ringkasan situasi laporan di <b>${esc(d.region)}</b> untuk tanggal ${esc(d.date)}.`)}
${facts(list)}
${
  d.spikes.length
    ? box("warning", "Peringatan dini", d.spikes.map((s) => `&bull; ${esc(s)}`).join("<br>"))
    : ""
}
${button(d.url, "Buka dasbor")}
${small("Ringkasan ini dikirim setiap pagi kepada pemantau FKDM.")}`,
        }),
        text: plain(
          d.name,
          `Berikut kami sampaikan ringkasan situasi laporan di ${d.region} untuk tanggal ${d.date}:`,
          factsText(list),
          d.spikes.length ? `Peringatan dini:\n${d.spikes.map((s) => `- ${s}`).join("\n")}` : "",
          `Dasbor: ${d.url}`,
        ),
      };
    }
    case "report-reviewed": {
      const d = job.data;
      const accepted = d.decision === "accepted";
      const label = accepted ? "diterima" : "ditolak";
      return {
        subject: subjectOf(`Laporan ${d.code} ${label}`),
        html: layout({
          preview: `Laporan "${d.title}" telah ${label} oleh petugas.`,
          label: accepted ? "Laporan Diterima" : "Laporan Ditolak",
          tone: accepted ? "success" : "danger",
          title: `Laporan Anda ${label}`,
          body: `${greet(d.name)}
${p(`Laporan <b>${esc(d.title)}</b> (<span style="font-family:monospace">${esc(d.code)}</span>) telah <b>${label}</b> oleh petugas wilayah.`)}
${p(accepted ? "Terima kasih atas kewaspadaan dan partisipasi Anda dalam menjaga lingkungan." : "Anda dapat mengirim laporan baru dengan melengkapi keterangan sesuai catatan petugas.")}
${d.note ? box(accepted ? "success" : "warning", "Catatan petugas", esc(d.note).replace(/\n/g, "<br>")) : ""}
${button(d.url, "Lihat laporan")}`,
        }),
        text: plain(
          d.name,
          `Laporan "${d.title}" (${d.code}) telah ${label} oleh petugas wilayah.`,
          accepted
            ? "Terima kasih atas kewaspadaan dan partisipasi Anda dalam menjaga lingkungan."
            : "Anda dapat mengirim laporan baru dengan melengkapi keterangan sesuai catatan petugas.",
          d.note ? `Catatan petugas:\n${d.note}` : "",
          `Lihat laporan: ${d.url}`,
        ),
      };
    }
  }
}
