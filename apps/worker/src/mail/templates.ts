// Email templates: table layout with inline styles, which mail clients render reliably.
// Every email also has a plain-text part. Values are escaped; only `url`s become links.
import type { EmailJob } from "@fkdm/shared";

const WEB_URL = process.env.WEB_URL ?? "http://localhost:3000";
const NAVY = "#0b1736";
const GOLD = "#f5b82e";
const RED = "#d62839";

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );

type Rendered = { subject: string; html: string; text: string };

/** Branded frame: navy header with the logo, white card, quiet footer. */
function layout({ preview, body }: { preview: string; body: string }) {
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>FKDM Jakarta</title></head>
<body style="margin:0;padding:0;background:#f6f1e6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1b1b2f">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preview)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f1e6;padding:32px 12px">
<tr><td align="center">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px">
    <tr><td style="background:${NAVY};border-radius:16px 16px 0 0;padding:22px 28px;border-bottom:4px solid ${GOLD}">
      <table role="presentation" cellspacing="0" cellpadding="0"><tr>
        <td style="padding-right:12px"><img src="${WEB_URL}/logo-fkdm-dki.png" width="40" height="40" alt="FKDM" style="display:block;border:0"></td>
        <td style="color:#ffffff;font-size:17px;font-weight:800;letter-spacing:.2px">FKDM <span style="color:${GOLD}">Jakarta</span>
          <div style="color:rgba(255,255,255,.6);font-size:12px;font-weight:500;margin-top:2px">Forum Kewaspadaan Dini Masyarakat</div></td>
      </tr></table>
    </td></tr>
    <tr><td style="background:#ffffff;border-radius:0 0 16px 16px;padding:32px 28px;font-size:15px;line-height:1.6">
      ${body}
    </td></tr>
    <tr><td style="padding:20px 8px;text-align:center;color:#8a8a99;font-size:12px;line-height:1.6">
      Email ini dikirim otomatis oleh sistem pelaporan FKDM DKI Jakarta. Mohon tidak membalas email ini.
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

const button = (url: string, label: string) =>
  `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0"><tr>
  <td style="background:${NAVY};border-radius:12px"><a href="${esc(url)}" style="display:inline-block;padding:14px 26px;color:#ffffff;font-weight:700;font-size:15px;text-decoration:none">${esc(label)}</a></td>
</tr></table>`;

const note = (html: string) =>
  `<p style="margin:24px 0 0;padding:14px 16px;background:#fbf3e4;border-radius:12px;font-size:13px;color:#5b5b6b">${html}</p>`;

/** Label/value rows for report facts. */
const facts = (list: [string, string][]) =>
  `<table role="presentation" cellspacing="0" cellpadding="0" width="100%" style="margin:20px 0 0;border-collapse:collapse;font-size:14px">${list
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 12px 8px 0;color:#8a8a99;white-space:nowrap;vertical-align:top;border-top:1px solid #eee8db">${esc(k)}</td><td style="padding:8px 0;font-weight:600;border-top:1px solid #eee8db">${esc(v)}</td></tr>`,
    )
    .join("")}</table>`;

const factsText = (list: [string, string][]) => list.map(([k, v]) => `${k}: ${v}`).join("\n");

export function renderEmail(job: EmailJob): Rendered {
  switch (job.template) {
    case "reset-password": {
      const { name, url, expiresInMinutes } = job.data;
      return {
        subject: "Buat kata sandi baru | FKDM Jakarta",
        html: layout({
          preview: "Tautan untuk membuat kata sandi baru akun FKDM Anda.",
          body: `<h1 style="margin:0 0 8px;font-size:22px;color:${NAVY}">Buat kata sandi baru</h1>
<p style="margin:0">Halo ${esc(name)},</p>
<p style="margin:12px 0 0">Kami menerima permintaan untuk mengatur ulang kata sandi akun FKDM Anda. Klik tombol di bawah untuk membuat kata sandi baru.</p>
${button(url, "Buat kata sandi baru")}
<p style="margin:0;font-size:13px;color:#5b5b6b">Tautan berlaku <b>${expiresInMinutes} menit</b> dan hanya bisa dipakai sekali. Jika tombol tidak berfungsi, salin alamat ini ke browser:<br>
<a href="${esc(url)}" style="color:${NAVY};word-break:break-all">${esc(url)}</a></p>
${note(`<b style="color:${RED}">Bukan Anda yang meminta?</b> Abaikan email ini. Kata sandi Anda tidak berubah sampai tautan di atas dipakai.`)}`,
        }),
        text: `Halo ${name},

Kami menerima permintaan untuk mengatur ulang kata sandi akun FKDM Anda.
Buka tautan berikut untuk membuat kata sandi baru (berlaku ${expiresInMinutes} menit, sekali pakai):

${url}

Bukan Anda yang meminta? Abaikan email ini. Kata sandi Anda tidak berubah.

Salam,
FKDM DKI Jakarta`,
      };
    }
    case "password-changed": {
      const { name, at, how } = job.data;
      const what =
        how === "reset" ? "diatur ulang lewat tautan email" : "diubah dari halaman profil";
      return {
        subject: "Kata sandi akun Anda telah diubah | FKDM Jakarta",
        html: layout({
          preview: `Kata sandi akun FKDM Anda ${what} pada ${at}.`,
          body: `<h1 style="margin:0 0 8px;font-size:22px;color:${NAVY}">Kata sandi telah diubah</h1>
<p style="margin:0">Halo ${esc(name)},</p>
<p style="margin:12px 0 0">Kata sandi akun FKDM Anda ${what} pada <b>${esc(at)}</b>.${how === "reset" ? " Semua perangkat yang sebelumnya masuk telah dikeluarkan." : ""}</p>
${note(`<b style="color:${RED}">Bukan Anda?</b> Segera <a href="${WEB_URL}/forgot-password" style="color:${NAVY};font-weight:700">atur ulang kata sandi</a> dan hubungi koordinator wilayah Anda.`)}`,
        }),
        text: `Halo ${name},

Kata sandi akun FKDM Anda ${what} pada ${at}.

Bukan Anda? Segera atur ulang kata sandi di ${WEB_URL}/forgot-password dan hubungi koordinator wilayah Anda.

Salam,
FKDM DKI Jakarta`,
      };
    }
    case "email-change-verify": {
      const { name, newEmail, url, expiresInHours, kind } = job.data;
      if (kind === "verify")
        return {
          subject: "Verifikasi email akun Anda | FKDM Jakarta",
          html: layout({
            preview: "Klik tautan untuk memastikan email ini milik Anda.",
            body: `<h1 style="margin:0 0 8px;font-size:22px;color:${NAVY}">Verifikasi email Anda</h1>
<p style="margin:0">Halo ${esc(name)},</p>
<p style="margin:12px 0 0"><b>${esc(newEmail)}</b> tercatat sebagai email akun FKDM Anda. Klik tombol di bawah untuk memastikan alamat ini benar dan milik Anda, agar email pemulihan kata sandi dan pemberitahuan sampai.</p>
${button(url, "Verifikasi email")}
<p style="margin:0;font-size:13px;color:#5b5b6b">Tautan berlaku <b>${expiresInHours} jam</b> dan hanya bisa dipakai sekali. Jika tombol tidak berfungsi, salin alamat ini ke browser:<br>
<a href="${esc(url)}" style="color:${NAVY};word-break:break-all">${esc(url)}</a></p>
${note(`<b style="color:${RED}">Tidak merasa mendaftar?</b> Abaikan email ini.`)}`,
          }),
          text: `Halo ${name},

${newEmail} tercatat sebagai email akun FKDM Anda. Buka tautan berikut untuk memverifikasinya (berlaku ${expiresInHours} jam, sekali pakai):

${url}

Tidak merasa mendaftar? Abaikan email ini.

Salam,
FKDM DKI Jakarta`,
        };
      return {
        subject: "Konfirmasi email baru akun Anda | FKDM Jakarta",
        html: layout({
          preview: "Klik tautan untuk memakai alamat ini sebagai email akun FKDM Anda.",
          body: `<h1 style="margin:0 0 8px;font-size:22px;color:${NAVY}">Konfirmasi email baru</h1>
<p style="margin:0">Halo ${esc(name)},</p>
<p style="margin:12px 0 0">Anda meminta agar <b>${esc(newEmail)}</b> menjadi email akun FKDM Anda. Klik tombol di bawah untuk mengonfirmasi. Email lama tetap dipakai sampai tautan ini diklik.</p>
${button(url, "Konfirmasi email baru")}
<p style="margin:0;font-size:13px;color:#5b5b6b">Tautan berlaku <b>${expiresInHours} jam</b> dan hanya bisa dipakai sekali. Jika tombol tidak berfungsi, salin alamat ini ke browser:<br>
<a href="${esc(url)}" style="color:${NAVY};word-break:break-all">${esc(url)}</a></p>
${note(`<b style="color:${RED}">Bukan Anda yang meminta?</b> Abaikan email ini. Email akun tidak berubah tanpa tautan di atas.`)}`,
        }),
        text: `Halo ${name},

Anda meminta agar ${newEmail} menjadi email akun FKDM Anda.
Buka tautan berikut untuk mengonfirmasi (berlaku ${expiresInHours} jam, sekali pakai):

${url}

Bukan Anda yang meminta? Abaikan email ini. Email akun tidak berubah.

Salam,
FKDM DKI Jakarta`,
      };
    }
    case "email-changed": {
      const { name, newEmail, at } = job.data;
      return {
        subject: "Email akun Anda telah diganti | FKDM Jakarta",
        html: layout({
          preview: `Email akun FKDM Anda diganti pada ${at}.`,
          body: `<h1 style="margin:0 0 8px;font-size:22px;color:${NAVY}">Email akun telah diganti</h1>
<p style="margin:0">Halo ${esc(name)},</p>
<p style="margin:12px 0 0">Email akun FKDM Anda diganti menjadi <b>${esc(newEmail)}</b> pada <b>${esc(at)}</b>. Alamat ini tidak lagi menerima email dari akun tersebut.</p>
${note(`<b style="color:${RED}">Bukan Anda?</b> Segera hubungi superadmin atau koordinator wilayah Anda agar akun diamankan.`)}`,
        }),
        text: `Halo ${name},

Email akun FKDM Anda diganti menjadi ${newEmail} pada ${at}.

Bukan Anda? Segera hubungi superadmin atau koordinator wilayah Anda agar akun diamankan.

Salam,
FKDM DKI Jakarta`,
      };
    }
    case "report-urgent": {
      const d = job.data;
      const list: [string, string][] = [
        ["Kode", d.code],
        ["Wilayah", d.region],
        ...(d.category ? [["Kategori", d.category] as [string, string]] : []),
        ["Pelapor", d.reporter],
        ["Masuk", d.at],
      ];
      return {
        subject: `[Mendesak] ${d.title} (${d.code})`,
        html: layout({
          preview: `Laporan mendesak di ${d.region} menunggu tinjauan.`,
          body: `<p style="margin:0 0 12px"><span style="display:inline-block;background:${RED};color:#ffffff;font-size:12px;font-weight:800;letter-spacing:.4px;padding:4px 10px;border-radius:999px">MENDESAK</span></p>
<h1 style="margin:0 0 8px;font-size:22px;color:${NAVY}">${esc(d.title)}</h1>
<p style="margin:0">Halo ${esc(d.name)}, ada laporan mendesak baru di wilayah Anda yang perlu segera ditinjau.</p>
${facts(list)}
${button(d.url, "Tinjau laporan")}
<p style="margin:0;font-size:13px;color:#5b5b6b">Detail lengkap, lampiran, dan lokasi kejadian ada di halaman laporan. Anda perlu masuk sebagai petugas.</p>`,
        }),
        text: `Halo ${d.name},

Ada laporan MENDESAK baru di wilayah Anda yang perlu segera ditinjau.

${d.title}
${factsText(list)}

Tinjau: ${d.url}

Salam,
FKDM DKI Jakarta`,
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
        subject: `Ringkasan ${d.date}: ${d.incoming} laporan di ${d.region} | FKDM Jakarta`,
        html: layout({
          preview: `${d.incoming} laporan masuk kemarin, ${d.waiting} menunggu tinjauan.`,
          body: `<h1 style="margin:0 0 8px;font-size:22px;color:${NAVY}">Ringkasan harian</h1>
<p style="margin:0">Halo ${esc(d.name)}, berikut situasi laporan di <b>${esc(d.region)}</b> untuk ${esc(d.date)}.</p>
${facts(list)}
${
  d.spikes.length
    ? note(`<b>Peringatan dini:</b><br>${d.spikes.map((s) => esc(s)).join("<br>")}`)
    : ""
}
${button(d.url, "Buka dasbor")}
<p style="margin:0;font-size:13px;color:#5b5b6b">Email ini dikirim setiap pagi untuk pemantau FKDM.</p>`,
        }),
        text: `Halo ${d.name},

Ringkasan laporan di ${d.region} untuk ${d.date}:
${factsText(list)}
${d.spikes.length ? `\nPeringatan dini:\n${d.spikes.map((s) => `- ${s}`).join("\n")}\n` : ""}
Dasbor: ${d.url}

Salam,
FKDM DKI Jakarta`,
      };
    }
    case "report-reviewed": {
      const d = job.data;
      const accepted = d.decision === "accepted";
      const label = accepted ? "diterima" : "ditolak";
      const color = accepted ? "#1f8a5b" : RED;
      return {
        subject: `Laporan ${d.code} ${label} | FKDM Jakarta`,
        html: layout({
          preview: `Laporan "${d.title}" telah ${label} petugas.`,
          body: `<h1 style="margin:0 0 8px;font-size:22px;color:${NAVY}">Laporan Anda <span style="color:${color}">${label}</span></h1>
<p style="margin:0">Halo ${esc(d.name)},</p>
<p style="margin:12px 0 0">Laporan <b>${esc(d.title)}</b> (<span style="font-family:monospace">${esc(d.code)}</span>) telah ${label} oleh petugas wilayah.${accepted ? " Terima kasih atas kewaspadaan Anda." : ""}</p>
${d.note ? note(`<b>Catatan petugas:</b><br>${esc(d.note).replace(/\n/g, "<br>")}`) : ""}
${button(d.url, "Lihat laporan")}`,
        }),
        text: `Halo ${d.name},

Laporan "${d.title}" (${d.code}) telah ${label} oleh petugas wilayah.
${d.note ? `\nCatatan petugas:\n${d.note}\n` : ""}
Lihat: ${d.url}

Salam,
FKDM DKI Jakarta`,
      };
    }
  }
}
