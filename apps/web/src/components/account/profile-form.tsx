"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, UserRound } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { FormSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Field, Input, Spinner } from "@/components/ui/form";
import { apiErrorMessage, orpc } from "@/lib/api";
import { initials, ROLE_LABEL, shortRegion } from "@/lib/format";

function ReadOnly({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs font-bold text-tinta/55">{label}</dt>
      <dd className={`mt-1 text-sm font-semibold text-malam ${mono ? "font-mono" : ""}`}>
        {value}
      </dd>
    </div>
  );
}

/** The signed-in account: editable name and phone, the rest read-only. */
export function ProfileForm({ tone = "plain" }: { tone?: "plain" | "navy" }) {
  const qc = useQueryClient();
  const profile = useQuery(orpc.profile.get.queryOptions());
  const save = useMutation(orpc.profile.update.mutationOptions());
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const p = profile.data;

  useEffect(() => {
    if (!p) return;
    setName(p.name);
    setPhone(p.phone ?? "");
  }, [p]);

  const dirty = !!p && (name.trim() !== p.name || phone.trim() !== (p.phone ?? ""));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    setSaved(false);
    try {
      await save.mutateAsync({ name, phone });
      await Promise.all([
        qc.invalidateQueries({ queryKey: orpc.profile.key() }),
        qc.invalidateQueries({ queryKey: orpc.me.key() }),
      ]);
      setSaved(true);
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  return (
    <Card tone={tone} icon={UserRound} title="Informasi profil">
      {!p ? (
        profile.isError ? (
          <ErrorState error={profile.error} onRetry={() => profile.refetch()} compact />
        ) : (
          <FormSkeleton label="profil" fields={4} />
        )
      ) : (
        <>
          <div className="flex items-center gap-4 border-b border-malam/[0.07] pb-5">
            <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-emas text-xl font-extrabold text-malam ring-4 ring-emas/20">
              {initials(p.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-lg font-extrabold text-malam">{p.name}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-tinta/60">
                <span className="rounded-full bg-malam px-2.5 py-0.5 text-xs font-bold text-emas">
                  {ROLE_LABEL[p.role] ?? p.role}
                </span>
                <span className="font-mono text-xs">{p.code}</span>
              </p>
            </div>
          </div>

          <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama lengkap" htmlFor="pf-name">
                <Input
                  id="pf-name"
                  placeholder="Masukkan nama lengkap sesuai KTP"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={120}
                />
              </Field>
              <Field label="Nomor HP" htmlFor="pf-phone" optional>
                <Input
                  id="pf-phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Contoh: 0812 3456 7890"
                />
              </Field>
            </div>
            <dl className="grid gap-4 rounded-xl bg-krem/50 p-4 sm:grid-cols-3">
              <ReadOnly label="Email" value={p.email} />
              <ReadOnly label="Peran" value={ROLE_LABEL[p.role] ?? p.role} />
              <ReadOnly
                label="Wilayah tugas"
                value={
                  p.regionName
                    ? p.regionName.split(" › ").map(shortRegion).join(" › ")
                    : "Seluruh Jakarta"
                }
              />
            </dl>
            <p className="text-xs text-tinta/55">
              Email, peran, dan wilayah tugas diatur oleh superadmin. Hubungi superadmin bila perlu
              diubah.
            </p>
            {error && (
              <p role="alert" className="text-sm font-semibold text-ondel">
                {error}
              </p>
            )}
            {saved && !dirty && (
              <p className="flex items-center gap-2 text-sm font-semibold text-[#1d6b4c]">
                <CircleCheck className="size-4" aria-hidden="true" /> Profil tersimpan.
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={!dirty || save.isPending}
                className={buttonClass.primary}
              >
                {save.isPending && <Spinner className="size-4" />} Simpan perubahan
              </button>
              {dirty && (
                <button
                  type="button"
                  onClick={() => {
                    setName(p.name);
                    setPhone(p.phone ?? "");
                    setError(undefined);
                  }}
                  className={buttonClass.secondary}
                >
                  Batal
                </button>
              )}
            </div>
          </form>
        </>
      )}
    </Card>
  );
}
