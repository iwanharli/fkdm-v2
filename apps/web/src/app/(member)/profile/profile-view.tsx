"use client";

import { CircleCheck, KeyRound } from "lucide-react";
import { type FormEvent, useState } from "react";
import { ROLE_LABEL } from "@/components/admin/nav";
import { useMe } from "@/components/member-shell";
import { Field, Input, Spinner } from "@/components/ui/form";
import { authClient } from "@/lib/auth";

export function ProfileView() {
  const me = useMe();
  return (
    <>
      <div className="mb-8">
        <p className="text-xs font-bold tracking-[0.25em] text-ondel uppercase">Akun</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-malam sm:text-3xl">
          Profil
        </h1>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <section className="rounded-3xl bg-malam p-6 text-white">
          <span className="flex size-16 items-center justify-center rounded-full bg-emas text-2xl font-extrabold text-malam">
            {me.name.trim().charAt(0).toUpperCase()}
          </span>
          <p className="mt-4 text-xl font-extrabold">{me.name}</p>
          <p className="text-sm text-white/60">{ROLE_LABEL[me.role] ?? me.role}</p>
          <dl className="mt-6 space-y-4 text-sm">
            <div>
              <dt className="text-xs text-white/50">ID Anggota</dt>
              <dd className="font-mono font-bold text-emas">{me.code}</dd>
            </div>
            <div>
              <dt className="text-xs text-white/50">Email</dt>
              <dd className="font-semibold">{me.email}</dd>
            </div>
          </dl>
          <p className="mt-6 text-xs leading-relaxed text-white/50">
            Untuk mengubah nama, email, atau wilayah tugas, hubungi koordinator FKDM wilayah Anda.
          </p>
        </section>
        <ChangePassword />
      </div>
    </>
  );
}

function ChangePassword() {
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
    <section className="rounded-3xl bg-white p-6 ring-1 ring-malam/[0.07]">
      <h2 className="flex items-center gap-2 font-extrabold text-malam">
        <KeyRound className="size-5 text-ondel" aria-hidden="true" /> Ganti kata sandi
      </h2>
      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        <Field label="Kata sandi saat ini" htmlFor="current">
          <Input
            id="current"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </Field>
        <Field label="Kata sandi baru" htmlFor="new" hint="Minimal 8 karakter.">
          <Input
            id="new"
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </Field>
        <Field label="Ulangi kata sandi baru" htmlFor="confirm">
          <Input
            id="confirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </Field>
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
          className="inline-flex items-center gap-2 rounded-full bg-malam px-6 py-3 font-bold text-white transition hover:bg-malam-2 disabled:opacity-60"
        >
          {pending && <Spinner className="size-4" />} Simpan kata sandi
        </button>
      </form>
    </section>
  );
}
