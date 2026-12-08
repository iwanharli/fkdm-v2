"use client";

import { CircleCheck, KeyRound } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { Field, Spinner } from "@/components/ui/form";
import { PasswordInput, StrengthMeter } from "@/components/ui/password-input";
import { authClient } from "@/lib/auth";

/** Change the signed-in account's password; other devices are signed out. */
export function ChangePasswordCard({ tone = "plain" }: { tone?: "plain" | "navy" }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setDone(false);
    if (next.length < 8) return setError("Kata sandi baru minimal 8 karakter.");
    if (next !== confirm) return setError("Konfirmasi kata sandi tidak sama.");
    if (next === current) return setError("Kata sandi baru harus berbeda dari yang lama.");
    setError(undefined);
    setPending(true);
    const { error: err } = await authClient.changePassword({
      currentPassword: current,
      newPassword: next,
      // Sign out every other device, in case the old password leaked.
      revokeOtherSessions: true,
    });
    setPending(false);
    if (err) {
      setError(
        err.code === "INVALID_PASSWORD"
          ? "Kata sandi saat ini salah."
          : "Gagal mengubah kata sandi. Coba lagi.",
      );
      return;
    }
    setCurrent("");
    setNext("");
    setConfirm("");
    setDone(true);
  }

  return (
    <Card tone={tone} icon={KeyRound} title="Ganti kata sandi">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Kata sandi saat ini" htmlFor="pw-current">
          <PasswordInput
            id="pw-current"
            placeholder="Masukkan kata sandi saat ini"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kata sandi baru" htmlFor="pw-new">
            <PasswordInput
              id="pw-new"
              placeholder="Masukkan kata sandi baru"
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
            <StrengthMeter password={next} />
          </Field>
          <Field label="Ulangi kata sandi baru" htmlFor="pw-confirm">
            <PasswordInput
              id="pw-confirm"
              placeholder="Ulangi kata sandi baru"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              aria-invalid={(!!confirm && confirm !== next) || undefined}
            />
          </Field>
        </div>
        {error && (
          <p role="alert" className="text-sm font-semibold text-ondel">
            {error}
          </p>
        )}
        {done && (
          <p className="flex items-center gap-2 text-sm font-semibold text-[#1d6b4c]">
            <CircleCheck className="size-4" aria-hidden="true" /> Kata sandi berhasil diubah.
            Perangkat lain telah dikeluarkan.
          </p>
        )}
        <button
          type="submit"
          disabled={pending || !current || !next}
          className={buttonClass.primary}
        >
          {pending && <Spinner className="size-4" />} Simpan kata sandi
        </button>
      </form>
    </Card>
  );
}
