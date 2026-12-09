import { expect, test } from "vitest";
import { renderEmail } from "./templates.ts";

test("reset email links to the reset page and escapes the name", () => {
  const mail = renderEmail({
    template: "reset-password",
    to: "a@b.id",
    data: {
      name: "Siti <b>",
      url: "https://fkdm.test/reset-password?token=abc",
      expiresInMinutes: 60,
    },
  });
  expect(mail.subject).toContain("kata sandi baru");
  expect(mail.html).toContain('href="https://fkdm.test/reset-password?token=abc"');
  expect(mail.html).toContain("Siti &lt;b&gt;");
  expect(mail.html).not.toContain("Siti <b>");
  expect(mail.text).toContain("https://fkdm.test/reset-password?token=abc");
  expect(mail.text).toContain("60 menit");
});

test("password-changed email says how it changed", () => {
  const reset = renderEmail({
    template: "password-changed",
    to: "a@b.id",
    data: { name: "Budi", at: "8 Des 2026, 14.05 WIB", how: "reset" },
  });
  expect(reset.text).toContain("diatur ulang lewat tautan email");
  expect(reset.html).toContain("dikeluarkan");
  const change = renderEmail({
    template: "password-changed",
    to: "a@b.id",
    data: { name: "Budi", at: "8 Des 2026, 14.05 WIB", how: "change" },
  });
  expect(change.text).toContain("diubah dari halaman profil");
});

test("urgent report email escapes the title and links to the report", () => {
  const mail = renderEmail({
    template: "report-urgent",
    to: "a@b.id",
    data: {
      name: "Admin",
      code: "LAP-1",
      title: "Tawuran <script>",
      region: "Jakarta Selatan › Tebet",
      category: null,
      reporter: "Siti",
      at: "8 Des 2026, 14.05 WIB",
      url: "https://fkdm.test/admin/reports/LAP-1",
    },
  });
  expect(mail.subject).toContain("[Mendesak]");
  expect(mail.html).toContain("Tawuran &lt;script&gt;");
  expect(mail.html).not.toContain("<script>");
  expect(mail.html).not.toContain("Kategori");
  expect(mail.text).toContain("Wilayah: Jakarta Selatan › Tebet");
});

test("reviewed email shows the decision and the note", () => {
  const mail = renderEmail({
    template: "report-reviewed",
    to: "a@b.id",
    data: {
      name: "Siti",
      code: "LAP-1",
      title: "Banjir",
      decision: "rejected",
      note: "Foto <kurang>\njelas",
      url: "https://fkdm.test/reports/LAP-1",
    },
  });
  expect(mail.subject).toBe("Laporan LAP-1 ditolak | FKDM Provinsi DKI Jakarta");
  expect(mail.html).toContain("Foto &lt;kurang&gt;<br>jelas");
  expect(mail.text).toContain("Catatan petugas:\nFoto <kurang>\njelas");
});

test("daily summary lists yesterday's figures and spikes", () => {
  const mail = renderEmail({
    template: "daily-summary",
    to: "a@b.id",
    data: {
      name: "Pemantau",
      region: "Jakarta Pusat",
      date: "Selasa, 8 Desember 2026",
      incoming: 12,
      urgent: 2,
      accepted: 5,
      rejected: 1,
      waiting: 7,
      late: 3,
      topFields: [{ name: "Kesbang", count: 4 }],
      spikes: ["Lonjakan Ideologi di Kec. Gambir (4 laporan)"],
      url: "https://fkdm.test/admin",
    },
  });
  expect(mail.subject).toContain("12 laporan di Jakarta Pusat");
  expect(mail.text).toContain("12 (2 mendesak)");
  expect(mail.text).toContain("7 (3 lewat tenggat)");
  expect(mail.html).toContain("Lonjakan Ideologi di Kec. Gambir");
});

test("email change emails link to the confirm page and name the new address", () => {
  const verify = renderEmail({
    template: "email-change-verify",
    to: "baru@b.id",
    data: {
      name: "Budi",
      newEmail: "baru@b.id",
      url: "https://fkdm.test/verify-email?token=abc",
      expiresInHours: 24,
      kind: "change",
    },
  });
  expect(verify.html).toContain('href="https://fkdm.test/verify-email?token=abc"');
  expect(verify.text).toContain("24 jam");
  const changed = renderEmail({
    template: "email-changed",
    to: "lama@b.id",
    data: { name: "Budi", newEmail: "baru@b.id", at: "9 Des 2026, 23.00 WIB" },
  });
  expect(changed.text).toContain("baru@b.id");
  expect(changed.html).toContain("Bukan Anda?");
});

test("verify email asks to confirm the current address", () => {
  const mail = renderEmail({
    template: "email-change-verify",
    to: "budi@b.id",
    data: {
      name: "Budi",
      newEmail: "budi@b.id",
      url: "https://fkdm.test/verify-email?token=abc",
      expiresInHours: 24,
      kind: "verify",
    },
  });
  expect(mail.subject).toContain("Verifikasi email");
  expect(mail.html).toContain('href="https://fkdm.test/verify-email?token=abc"');
});

test("every email uses the same formal frame", () => {
  const url = "https://fkdm.test/x";
  const jobs = [
    { template: "reset-password", to: "a@b.id", data: { name: "A", url, expiresInMinutes: 60 } },
    { template: "password-changed", to: "a@b.id", data: { name: "A", at: "1 Des", how: "change" } },
    {
      template: "email-change-verify",
      to: "a@b.id",
      data: { name: "A", newEmail: "a@b.id", url, expiresInHours: 24, kind: "verify" },
    },
    {
      template: "email-change-verify",
      to: "a@b.id",
      data: { name: "A", newEmail: "a@b.id", url, expiresInHours: 24, kind: "change" },
    },
    {
      template: "email-changed",
      to: "a@b.id",
      data: { name: "A", newEmail: "c@d.id", at: "1 Des" },
    },
    {
      template: "report-reviewed",
      to: "a@b.id",
      data: { name: "A", code: "L-1", title: "T", decision: "accepted", note: null, url },
    },
  ] as Parameters<typeof renderEmail>[0][];
  for (const job of jobs) {
    const mail = renderEmail(job);
    expect(mail.subject).toMatch(/\| FKDM Provinsi DKI Jakarta$/);
    for (const part of [mail.html, mail.text]) {
      expect(part).toContain("Yth.");
      expect(part).toContain("Sekretariat FKDM Provinsi DKI Jakarta");
      expect(part).not.toMatch(/[—–]/);
    }
  }
});
