"use client";

import { AVATAR_PRESETS, avatarPresetOf } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Camera, Check, Clock3, IdCard, MapPin, Trash2, Upload } from "lucide-react";
import { motion } from "motion/react";
import { type ReactNode, useRef, useState } from "react";
import { EmailLabel } from "@/components/account/email-label";
import { buttonClass, Dialog } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import { orpc } from "@/lib/api";
import { API_URL } from "@/lib/auth";
import { ago, ROLE_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Avatar, ROLE_COLOR } from "./avatar";
import { PresetArt } from "./avatar-presets";

/** Uploads a photo to the API (square WebP made there); returns the new image path. */
async function uploadAvatar(file: File): Promise<string> {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch(`${API_URL}/files/avatar`, {
    method: "POST",
    body,
    credentials: "include",
  });
  const data = (await res.json().catch(() => null)) as { image?: string; message?: string } | null;
  if (!res.ok || !data?.image) throw new Error(data?.message ?? "Foto gagal diunggah.");
  return data.image;
}

/**
 * Who this account is, at the top of the profile: photo (click to change), name, role, ID,
 * region, joined and last active. `children` adds a row below (stats).
 */
export function IdentityCard({ children }: { children?: ReactNode }) {
  const queryClient = useQueryClient();
  const profile = useQuery(orpc.profile.get.queryOptions());
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: orpc.profile.get.key() });
    queryClient.invalidateQueries({ queryKey: orpc.me.key() });
  };
  const upload = useMutation({
    mutationFn: uploadAvatar,
    onSuccess: () => {
      setError(null);
      refresh();
    },
    onError: (e) => setError((e as Error).message),
  });
  const remove = useMutation({
    ...orpc.profile.removeAvatar.mutationOptions(),
    onSuccess: refresh,
  });
  const pick = useMutation({
    ...orpc.profile.setAvatarPreset.mutationOptions(),
    onSuccess: () => {
      setError(null);
      setPicking(false);
      refresh();
    },
    onError: (e) => setError((e as Error).message),
  });
  const [picking, setPicking] = useState(false);

  const p = profile.data;
  if (!p) return <Skeleton className="h-52 w-full rounded-3xl" />;
  const busy = upload.isPending || remove.isPending || pick.isPending;
  const current = avatarPresetOf(p.image);

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="relative isolate overflow-hidden rounded-3xl bg-[linear-gradient(120deg,#0b1736_0%,#16285a_60%,#24346e_100%)] text-white shadow-[0_30px_60px_-34px_rgba(11,23,54,0.85)]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-16 -z-10 size-80 rounded-full bg-emas/20 blur-3xl"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(to_left,black,transparent_70%)]"
      />
      <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center lg:p-7">
        <div className="relative shrink-0 self-start sm:self-center">
          <button
            type="button"
            onClick={() => setPicking(true)}
            disabled={busy}
            className="group relative block rounded-full transition hover:scale-[1.03]"
            aria-label="Ubah foto profil"
            title="Ubah foto profil: unggah foto atau pilih avatar"
          >
            <Avatar
              name={p.name}
              image={p.image}
              userRole={p.role}
              ring={4}
              className="size-28 text-3xl"
            />
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-full bg-malam/65 text-xs font-bold opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
              {busy ? (
                <Spinner className="size-5" />
              ) : (
                <>
                  <Camera className="size-5" aria-hidden="true" /> Ubah
                </>
              )}
            </span>
          </button>
          {p.image && !busy && (
            <button
              type="button"
              onClick={() => remove.mutate({})}
              className="absolute -right-1 -bottom-1 grid size-8 place-items-center rounded-full bg-white text-ondel shadow-md ring-2 ring-malam transition hover:scale-110"
              aria-label="Hapus foto profil"
              title="Hapus foto profil"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          )}
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                setPicking(false);
                upload.mutate(file);
              }
              e.target.value = "";
            }}
          />
          <Dialog
            open={picking}
            onClose={() => setPicking(false)}
            title="Foto profil"
            description="Unggah foto Anda sendiri, atau pilih salah satu avatar."
            size="lg"
          >
            <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-krem/60 p-4 ring-1 ring-malam/[0.06]">
              <Avatar name={p.name} image={p.image} className="size-16 text-xl" />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-malam">Foto sendiri</p>
                <p className="text-xs text-tinta/65">JPG, PNG, atau WebP, maks. 5 MB.</p>
              </div>
              <button
                type="button"
                onClick={() => input.current?.click()}
                className={buttonClass.primary}
              >
                <Upload className="size-4" aria-hidden="true" /> Unggah foto
              </button>
            </div>
            <p className="mt-5 mb-2.5 text-sm font-bold text-malam">Avatar</p>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {AVATAR_PRESETS.map((a) => {
                const on = a.id === current;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => !on && pick.mutate({ preset: a.id })}
                    disabled={pick.isPending}
                    aria-pressed={on}
                    title={a.label}
                    className={cn(
                      "group relative flex flex-col items-center gap-1.5 rounded-2xl p-2 transition",
                      on ? "bg-emas/15 ring-2 ring-emas" : "hover:bg-krem/70",
                    )}
                  >
                    <span className="block size-16 overflow-hidden rounded-full ring-1 ring-malam/10 transition group-hover:scale-105">
                      <PresetArt preset={a.id} className="size-full" />
                    </span>
                    <span className="text-center text-[11px] leading-tight font-semibold text-tinta/75">
                      {a.label}
                    </span>
                    {on && (
                      <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-emas text-malam">
                        <Check className="size-3.5" aria-hidden="true" />
                      </span>
                    )}
                    {pick.isPending && pick.variables?.preset === a.id && (
                      <span className="absolute inset-0 grid place-items-center rounded-2xl bg-white/60">
                        <Spinner className="size-5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </Dialog>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-extrabold tracking-tight break-words sm:text-3xl">
              {p.name}
            </h2>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-extrabold",
                ROLE_COLOR[p.role]?.badge ?? "bg-emas text-malam",
              )}
            >
              {ROLE_LABEL[p.role] ?? p.role}
            </span>
          </div>
          <p className="mt-1.5 text-sm break-all text-white/70">
            <EmailLabel email={p.email} badgeClassName="bg-emas/20 text-emas" />
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
            <Fact icon={IdCard} label="ID Anggota" value={p.code} mono />
            <Fact
              icon={MapPin}
              label="Wilayah"
              value={p.regionName?.split(" › ").pop() ?? "Seluruh DKI Jakarta"}
            />
            <Fact
              icon={CalendarDays}
              label="Bergabung"
              value={p.createdAt.toLocaleDateString("id-ID", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            />
            <Fact
              icon={Clock3}
              label="Terakhir aktif"
              value={p.lastActiveAt ? ago(p.lastActiveAt) : "baru saja"}
            />
          </dl>
          {error && (
            <p role="alert" className="mt-3 text-sm font-semibold text-[#ffb4b4]">
              {error}
            </p>
          )}
        </div>
      </div>
      {children && (
        <div className="border-t border-white/10 bg-white/[0.03] p-5 lg:px-7">{children}</div>
      )}
    </motion.section>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
  mono = false,
}: {
  icon: typeof MapPin;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-2xl bg-white/[0.07] py-2 pr-4 pl-2 ring-1 ring-white/10">
      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-emas/15 text-emas">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="leading-tight">
        <dt className="text-[11px] font-semibold text-white/55">{label}</dt>
        <dd className={mono ? "font-mono text-sm text-white" : "text-sm font-semibold text-white"}>
          {value}
        </dd>
      </div>
    </div>
  );
}
