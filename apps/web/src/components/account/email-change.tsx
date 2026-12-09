"use client";

import { isPlaceholderEmail } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AtSign, CircleAlert, MailCheck, Send, X } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { EmailLabel } from "@/components/account/email-label";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { Field, Input, Spinner } from "@/components/ui/form";
import { PasswordInput } from "@/components/ui/password-input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiErrorMessage, orpc } from "@/lib/api";

/**
 * Change the sign-in email: new address plus current password; it only takes effect
 * after the link mailed to the new address is clicked. Role and region stay with the superadmin.
 */
export function EmailChangeCard({ hideWhenUnset = false }: { hideWhenUnset?: boolean }) {
  const queryClient = useQueryClient();
  const profile = useQuery(orpc.profile.get.queryOptions()).data;
  const security = useQuery(orpc.profile.security.queryOptions()).data;
  const pending = useQuery(orpc.profile.emailChange.queryOptions());
  const request = useMutation(orpc.profile.requestEmailChange.mutationOptions());
  const cancel = useMutation(orpc.profile.cancelEmailChange.mutationOptions());
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Hidden pages stay alive (React Activity): never keep a typed password when leaving.
  useEffect(() => () => setPassword(""), []);

  if (!profile || !security || pending.isPending)
    return <Skeleton className="h-40 w-full rounded-3xl" />;
  const placeholder = isPlaceholderEmail(profile.email);
  // Pelapor type their first email in the biodata form; this card only replaces one.
  if (hideWhenUnset && placeholder && !pending.data) return null;
  const wait = pending.data;
  const setPending = (v: typeof wait) =>
    queryClient.setQueryData(orpc.profile.emailChange.queryKey(), v ?? null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Format email tidak valid.");
    if (security?.hasPassword && !password) return setError("Masukkan kata sandi saat ini.");
    setError(null);
    try {
      setPending(
        await request.mutateAsync({
          newEmail: email.trim(),
          password: password || undefined,
        }),
      );
      setOpen(false);
      setEmail("");
      setPassword("");
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  async function resend() {
    if (!wait) return;
    setError(null);
    // Without the password again only when the account has none; otherwise open the form.
    if (security?.hasPassword) {
      setEmail(wait.newEmail);
      setOpen(true);
      return;
    }
    try {
      setPending(await request.mutateAsync({ newEmail: wait.newEmail }));
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  return (
    <Card
      icon={AtSign}
      title="Alamat email"
      subtitle="Untuk masuk, pemulihan kata sandi, dan pemberitahuan"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-krem/50 px-4 py-3 ring-1 ring-malam/[0.06]">
          <div className="min-w-0">
            <p className="text-xs font-bold text-tinta/60">Email saat ini</p>
            <p className="truncate font-bold text-malam">
              <EmailLabel email={profile.email} />
            </p>
          </div>
          {!open && (
            <button
              type="button"
              onClick={() => {
                setOpen(true);
                setError(null);
              }}
              className={buttonClass.secondary}
            >
              {placeholder ? "Tambah email" : "Ganti email"}
            </button>
          )}
        </div>

        {placeholder && !wait && (
          <p className="flex gap-2 text-sm text-[#b45309]">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            Akun ini belum punya email yang bisa menerima pesan, jadi lupa kata sandi dan
            pemberitahuan email tidak bisa dipakai.
          </p>
        )}

        {wait && (
          <div className="flex flex-wrap items-start gap-3 rounded-2xl bg-[#eaf1ff] px-4 py-3 ring-1 ring-[#1f6fd1]/15">
            <MailCheck className="mt-0.5 size-5 shrink-0 text-[#1f6fd1]" aria-hidden="true" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-bold text-malam">Menunggu konfirmasi ke {wait.newEmail}</p>
              <p className="text-tinta/70">
                Buka email itu dan klik tautan konfirmasi. Berlaku sampai{" "}
                {wait.expiresAt.toLocaleString("id-ID", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "Asia/Jakarta",
                })}{" "}
                WIB. Sampai saat itu email lama tetap dipakai.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={resend}
                disabled={request.isPending}
                className={buttonClass.secondary}
              >
                <Send className="size-4" aria-hidden="true" /> Kirim ulang
              </button>
              <button
                type="button"
                onClick={async () => {
                  await cancel.mutateAsync({});
                  setPending(null);
                }}
                disabled={cancel.isPending}
                className={buttonClass.secondary}
              >
                <X className="size-4" aria-hidden="true" /> Batalkan
              </button>
            </div>
          </div>
        )}

        {open && (
          <form onSubmit={submit} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Email baru" htmlFor="em-new">
                <Input
                  id="em-new"
                  type="email"
                  autoComplete="email"
                  placeholder="nama@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              {security.hasPassword && (
                <Field label="Kata sandi saat ini" htmlFor="em-pw">
                  <PasswordInput
                    id="em-pw"
                    autoComplete="current-password"
                    placeholder="Untuk memastikan ini Anda"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
              )}
            </div>
            <p className="text-xs text-tinta/65">
              Kami kirim tautan konfirmasi ke email baru. Email baru berlaku setelah tautan diklik,
              dan email lama mendapat pemberitahuan.
            </p>
            {error && (
              <p role="alert" className="text-sm font-semibold text-ondel">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={request.isPending} className={buttonClass.primary}>
                {request.isPending ? (
                  <Spinner className="size-4" />
                ) : (
                  <Send className="size-4" aria-hidden="true" />
                )}
                Kirim tautan konfirmasi
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setError(null);
                  setPassword("");
                }}
                className={buttonClass.secondary}
              >
                Batal
              </button>
            </div>
          </form>
        )}
        {!open && error && (
          <p role="alert" className="text-sm font-semibold text-ondel">
            {error}
          </p>
        )}
      </div>
    </Card>
  );
}
