"use client";

import { randomPassword, type UserRow, userRoles } from "@fkdm/shared";
import { useMutation } from "@tanstack/react-query";
import { Copy, Dices } from "lucide-react";
import { type FormEvent, useState } from "react";
import { RegionPicker } from "@/components/admin/region-picker";
import { buttonClass, Dialog } from "@/components/ui/dialog";
import { Field, Input, Spinner } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";

type ApiError = { message?: string; data?: { issues?: { message: string; path?: string[] }[] } };
const errorText = (e: unknown) => {
  const err = e as ApiError;
  return err.data?.issues?.[0]?.message ?? err.message ?? "Gagal menyimpan. Coba lagi.";
};

function PasswordField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Field
      label="Kata sandi"
      htmlFor={id}
      hint="Minimal 8 karakter. Sampaikan ke pengguna secara langsung, lalu minta mereka menggantinya."
    >
      <div className="flex gap-2">
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="new-password"
          className="font-mono"
        />
        <button
          type="button"
          className={buttonClass.secondary}
          onClick={() => onChange(randomPassword())}
          title="Buat sandi acak"
        >
          <Dices className="size-4" aria-hidden="true" /> Acak
        </button>
        <button
          type="button"
          className={buttonClass.secondary}
          onClick={() => navigator.clipboard?.writeText(value)}
          disabled={!value}
          aria-label="Salin kata sandi"
        >
          <Copy className="size-4" aria-hidden="true" />
        </button>
      </div>
    </Field>
  );
}

/** Create a user, or edit one when `user` is given. */
export function UserFormDialog({
  open,
  user,
  isSelf,
  onClose,
  onSaved,
}: {
  open: boolean;
  user: UserRow | null;
  isSelf: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const editing = !!user;
  const [form, setForm] = useState(() => ({
    name: user?.name ?? "",
    email: user?.email ?? "",
    phone: user?.phone ?? "",
    role: user?.role ?? ("member" as UserRow["role"]),
    regionCode: user?.regionCode ?? "",
    status: user?.status ?? ("active" as UserRow["status"]),
    password: editing ? "" : randomPassword(),
  }));
  const [error, setError] = useState<string>();
  const create = useMutation(orpc.admin.users.create.mutationOptions());
  const update = useMutation(orpc.admin.users.update.mutationOptions());
  const pending = create.isPending || update.isPending;
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    try {
      if (user) {
        const { password: _, ...fields } = form;
        await update.mutateAsync({ ...fields, id: user.id });
        onSaved(`Data ${form.name} disimpan.`);
      } else {
        const { status: _, ...fields } = form;
        const created = await create.mutateAsync(fields);
        onSaved(`Pengguna ${form.name} dibuat dengan ID ${created.code}.`);
      }
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? "Ubah pengguna" : "Tambah pengguna"}
      description={
        editing
          ? `${user.code} · ${user.email}`
          : "Akun langsung aktif dan bisa masuk dengan email atau ID Anggota."
      }
      size="lg"
      footer={
        <>
          <button type="button" className={buttonClass.secondary} onClick={onClose}>
            Batal
          </button>
          <button type="submit" form="user-form" className={buttonClass.primary} disabled={pending}>
            {pending && <Spinner className="size-4" />} {editing ? "Simpan perubahan" : "Buat akun"}
          </button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit} className="space-y-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama lengkap" htmlFor="u-name">
            <Input
              id="u-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              autoFocus
            />
          </Field>
          <Field label="Email" htmlFor="u-email">
            <Input
              id="u-email"
              type="email"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
            />
          </Field>
          <Field label="Nomor HP" htmlFor="u-phone" optional>
            <Input
              id="u-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
              placeholder="08…"
            />
          </Field>
          <Field
            label="Peran"
            htmlFor="u-role"
            hint={
              isSelf
                ? "Anda tidak dapat mengubah peran akun sendiri."
                : "Pemantau hanya dapat melihat, tidak meninjau."
            }
          >
            <Select
              id="u-role"
              value={form.role}
              disabled={isSelf}
              onChange={(e) => set("role", e.target.value as UserRow["role"])}
            >
              {userRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-bold text-malam">Wilayah</legend>
          <RegionPicker
            idPrefix="u-region"
            value={form.regionCode}
            onChange={(code) => set("regionCode", code)}
          />
          <p className="mt-1.5 text-xs text-tinta/55">
            Petugas hanya melihat laporan di wilayahnya. Kosongkan untuk seluruh Jakarta.
          </p>
        </fieldset>

        {editing ? (
          <Field
            label="Status"
            htmlFor="u-status"
            hint={isSelf ? "Anda tidak dapat menonaktifkan akun sendiri." : undefined}
          >
            <Select
              id="u-status"
              value={form.status}
              disabled={isSelf}
              onChange={(e) => set("status", e.target.value as UserRow["status"])}
              className="sm:max-w-xs"
            >
              <option value="active">Aktif</option>
              <option value="suspended">Nonaktif (tidak bisa masuk)</option>
            </Select>
          </Field>
        ) : (
          <PasswordField
            id="u-password"
            value={form.password}
            onChange={(v) => set("password", v)}
          />
        )}

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-ondel/[0.07] px-4 py-3 text-sm font-semibold text-ondel-2"
          >
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}

export function ResetPasswordDialog({
  user,
  onClose,
  onSaved,
}: {
  user: UserRow | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [password, setPassword] = useState(() => randomPassword());
  const [error, setError] = useState<string>();
  const reset = useMutation(orpc.admin.users.resetPassword.mutationOptions());

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(undefined);
    try {
      await reset.mutateAsync({ id: user.id, password });
      onSaved(`Kata sandi ${user.name} direset.`);
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <Dialog
      open={!!user}
      onClose={onClose}
      title="Reset kata sandi"
      description={
        user ? `${user.name} · ${user.code}. Semua sesi pengguna ini akan dikeluarkan.` : undefined
      }
      size="sm"
      footer={
        <>
          <button type="button" className={buttonClass.secondary} onClick={onClose}>
            Batal
          </button>
          <button
            type="submit"
            form="reset-form"
            className={buttonClass.primary}
            disabled={reset.isPending}
          >
            {reset.isPending && <Spinner className="size-4" />} Reset kata sandi
          </button>
        </>
      }
    >
      <form id="reset-form" onSubmit={submit} noValidate>
        <PasswordField id="r-password" value={password} onChange={setPassword} />
        {error && (
          <p role="alert" className="mt-3 text-sm font-semibold text-ondel">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}
