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
