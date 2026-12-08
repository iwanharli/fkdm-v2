"use client";

import { Copy, Download, ShieldCheck, ShieldOff, Smartphone } from "lucide-react";
import QRCode from "qrcode";
import { type FormEvent, useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { Field, Input, Spinner } from "@/components/ui/form";
import { PasswordInput } from "@/components/ui/password-input";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { authClient } from "@/lib/auth";
import { cn } from "@/lib/utils";

type Step =
  | { name: "idle" }
  | { name: "password"; action: "enable" | "disable" | "codes" }
  | { name: "scan"; uri: string; codes: string[] }
  | { name: "codes"; codes: string[] };

const errorText = (code?: string, status?: number) =>
  code === "INVALID_PASSWORD"
    ? "Kata sandi salah."
    : status === 401
      ? "Kode salah atau sudah kedaluwarsa."
      : "Gagal. Coba lagi.";

/** Two-step sign-in with an authenticator app: turn on (QR + backup codes), new codes, turn off. */
export function TwoFactorCard({ tone = "plain" }: { tone?: "plain" | "navy" }) {
  const session = authClient.useSession();
  const enabled = !!(session.data?.user as { twoFactorEnabled?: boolean } | undefined)
    ?.twoFactorEnabled;
  const [step, setStep] = useState<Step>({ name: "idle" });
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string>();

  useEffect(() => {
    if (step.name === "scan")
      QRCode.toDataURL(step.uri, { margin: 1, width: 200 }).then(setQr, () => setQr(null));
  }, [step]);

  const reset = () => {
    setStep({ name: "idle" });
    setPassword("");
    setCode("");
    setError(undefined);
  };

  async function withPassword(e: FormEvent) {
    e.preventDefault();
    if (step.name !== "password") return;
    setPending(true);
    setError(undefined);
    const action = step.action;
    if (action === "enable") {
      const { data, error: err } = await authClient.twoFactor.enable({ password });
      setPending(false);
      if (err || !data || !("totpURI" in data)) return setError(errorText(err?.code, err?.status));
      setPassword("");
      setStep({ name: "scan", uri: data.totpURI, codes: data.backupCodes });
    } else if (action === "codes") {
      const { data, error: err } = await authClient.twoFactor.generateBackupCodes({ password });
      setPending(false);
      if (err || !data) return setError(errorText(err?.code, err?.status));
      setPassword("");
      setStep({ name: "codes", codes: data.backupCodes });
    } else {
      const { error: err } = await authClient.twoFactor.disable({ password });
      setPending(false);
      if (err) return setError(errorText(err.code, err.status));
      await session.refetch();
      reset();
      setNotice("Verifikasi dua langkah dinonaktifkan.");
    }
  }

  async function confirm(e: FormEvent) {
    e.preventDefault();
    if (step.name !== "scan") return;
    setPending(true);
    setError(undefined);
    const { error: err } = await authClient.twoFactor.verifyTotp({ code: code.replace(/\D/g, "") });
    setPending(false);
    if (err) return setError(errorText(err.code, err.status));
    setCode("");
    await session.refetch();
    setStep({ name: "codes", codes: step.codes });
  }

  return (
    <Card tone={tone} icon={ShieldCheck} title="Verifikasi dua langkah">
      {session.isPending ? (
        <div className="flex items-start gap-3" aria-hidden="true">
          <Skeleton className="size-9 rounded-xl" />
          <SkeletonText lines={2} className="flex-1" />
        </div>
      ) : step.name === "idle" ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <span
              className={cn(
                "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl",
                enabled ? "bg-kelapa/15 text-[#1d6b4c]" : "bg-malam/[0.06] text-tinta/50",
              )}
            >
              {enabled ? (
                <ShieldCheck className="size-5" aria-hidden="true" />
              ) : (
                <ShieldOff className="size-5" aria-hidden="true" />
              )}
            </span>
            <p className="text-sm leading-relaxed text-tinta/70">
              {enabled ? (
                <>
                  <b className="text-[#1d6b4c]">Aktif.</b> Setiap masuk dari perangkat baru, Anda
                  diminta kode dari aplikasi autentikator selain kata sandi.
                </>
              ) : (
                <>
                  <b className="text-malam">Belum aktif.</b> Lindungi akun dengan kode dari aplikasi
                  autentikator (Google Authenticator, Microsoft Authenticator, dan sejenisnya),
                  sehingga kata sandi saja tidak cukup untuk masuk.
                </>
              )}
            </p>
          </div>
          {notice && <p className="text-sm font-semibold text-[#1d6b4c]">{notice}</p>}
          <div className="flex flex-wrap gap-2">
            {enabled ? (
              <>
                <button
                  type="button"
                  className={buttonClass.secondary}
                  onClick={() => {
                    setNotice(undefined);
                    setStep({ name: "password", action: "codes" });
                  }}
                >
                  Buat kode cadangan baru
                </button>
                <button
                  type="button"
                  className={cn(buttonClass.secondary, "text-ondel")}
                  onClick={() => {
                    setNotice(undefined);
                    setStep({ name: "password", action: "disable" });
                  }}
                >
                  Nonaktifkan
                </button>
              </>
            ) : (
              <button
                type="button"
                className={buttonClass.primary}
                onClick={() => {
                  setNotice(undefined);
                  setStep({ name: "password", action: "enable" });
                }}
              >
                <Smartphone className="size-4" aria-hidden="true" /> Aktifkan
              </button>
            )}
          </div>
        </div>
      ) : step.name === "password" ? (
        <form onSubmit={withPassword} className="space-y-4" noValidate>
          <p className="text-sm text-tinta/70">
            {step.action === "enable"
              ? "Masukkan kata sandi untuk mulai mengaktifkan."
              : step.action === "codes"
                ? "Masukkan kata sandi. Kode cadangan lama tidak berlaku lagi."
                : "Masukkan kata sandi untuk menonaktifkan verifikasi dua langkah."}
          </p>
          <Field label="Kata sandi" htmlFor="tfa-password" error={error}>
            <PasswordInput
              id="tfa-password"
              placeholder="Masukkan kata sandi Anda"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
            />
          </Field>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending || !password}
              className={step.action === "disable" ? buttonClass.danger : buttonClass.primary}
            >
              {pending && <Spinner className="size-4" />} Lanjut
            </button>
            <button type="button" className={buttonClass.secondary} onClick={reset}>
              Batal
            </button>
          </div>
        </form>
      ) : step.name === "scan" ? (
        <form onSubmit={confirm} className="space-y-4" noValidate>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-tinta/75">
            <li>Pindai kode QR ini dengan aplikasi autentikator.</li>
            <li>Masukkan 6 digit kode yang muncul untuk FKDM Jakarta.</li>
          </ol>
          <div className="flex flex-wrap items-center gap-5">
            <div className="flex size-[200px] items-center justify-center rounded-2xl bg-white p-2 ring-1 ring-malam/10">
              {qr ? (
                // biome-ignore lint/performance/noImgElement: a generated data URL, nothing to optimise
                <img src={qr} alt="Kode QR untuk aplikasi autentikator" width={184} height={184} />
              ) : (
                <Spinner className="size-6" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-2 text-sm">
              <p className="text-tinta/60">
                Tidak bisa memindai? Masukkan kunci ini secara manual:
              </p>
              <code className="block rounded-lg bg-krem/70 px-3 py-2 font-mono text-xs break-all text-malam">
                {new URL(step.uri).searchParams.get("secret")}
              </code>
            </div>
          </div>
          <Field label="Kode dari aplikasi" htmlFor="tfa-code" error={error}>
            <Input
              id="tfa-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              placeholder="Masukkan 6 digit kode"
              className="max-w-48 font-mono text-lg tracking-[0.3em]"
            />
          </Field>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending || code.replace(/\D/g, "").length !== 6}
              className={buttonClass.primary}
            >
              {pending && <Spinner className="size-4" />} Aktifkan
            </button>
            <button type="button" className={buttonClass.secondary} onClick={reset}>
              Batal
            </button>
          </div>
        </form>
      ) : (
        <BackupCodes codes={step.codes} onDone={reset} />
      )}
    </Card>
  );
}

function BackupCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = `Kode cadangan FKDM Jakarta (masing-masing sekali pakai)\n\n${codes.join("\n")}\n`;
  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-tinta/75">
        <b className="text-malam">Simpan kode cadangan ini sekarang.</b> Pakai salah satunya untuk
        masuk bila ponsel hilang. Setiap kode hanya berlaku sekali, dan kode ini tidak akan
        ditampilkan lagi.
      </p>
      <ul className="grid grid-cols-2 gap-2 rounded-2xl bg-krem/60 p-4 font-mono text-sm text-malam sm:grid-cols-2">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={buttonClass.secondary}
          onClick={async () => {
            await navigator.clipboard?.writeText(text).catch(() => {});
            setCopied(true);
          }}
        >
          <Copy className="size-4" aria-hidden="true" /> {copied ? "Tersalin" : "Salin"}
        </button>
        <a
          href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}
          download="kode-cadangan-fkdm.txt"
          className={buttonClass.secondary}
        >
          <Download className="size-4" aria-hidden="true" /> Unduh
        </a>
        <button type="button" className={buttonClass.primary} onClick={onDone}>
          Sudah saya simpan
        </button>
      </div>
    </div>
  );
}
