import { afterEach, describe, expect, it } from "vitest";
import { encryptSecret } from "./ai-settings.ts";
import { mailTransportOf, type StoredMail } from "./mail-settings.ts";

process.env.BETTER_AUTH_SECRET ??= "test-secret";

const base: StoredMail = {
  enabled: true,
  host: "smtp.gmail.com",
  port: 587,
  security: "starttls",
  username: "akun@fkdmjakarta.id",
  passwordEnc: null,
  fromName: "FKDM Jakarta",
  fromAddress: "",
};

describe("mailTransportOf", () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
  });

  it("uses the saved server, decrypting the password, sender defaults to the username", () => {
    const t = mailTransportOf({ ...base, passwordEnc: encryptSecret("rahasia") });
    expect(t.source).toBe("settings");
    expect(t.transport).toMatchObject({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: "akun@fkdmjakarta.id", pass: "rahasia" },
    });
    expect(t.from).toBe("FKDM Jakarta <akun@fkdmjakarta.id>");
  });

  it("ssl and none map to secure / ignoreTLS, no auth without a username", () => {
    const ssl = mailTransportOf({ ...base, security: "ssl", port: 465 });
    expect(ssl.transport).toMatchObject({ secure: true, requireTLS: false });
    const plain = mailTransportOf({
      ...base,
      security: "none",
      username: "",
      fromAddress: "a@b.id",
    });
    expect(plain.transport).toMatchObject({ ignoreTLS: true });
    expect(plain.transport).not.toHaveProperty("auth");
    expect(plain.from).toBe("FKDM Jakarta <a@b.id>");
  });

  it("falls back to SMTP_URL when off, and to logging only without it", () => {
    process.env.SMTP_URL = "smtp://127.0.0.1:1025";
    process.env.MAIL_FROM = "FKDM <no-reply@localhost>";
    const env1 = mailTransportOf({ ...base, enabled: false });
    expect(env1).toEqual({
      transport: "smtp://127.0.0.1:1025",
      from: "FKDM <no-reply@localhost>",
      source: "env",
    });
    delete process.env.SMTP_URL;
    expect(mailTransportOf({ ...base, host: "" }).source).toBe("none");
  });
});
