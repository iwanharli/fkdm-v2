"use client";

import type { AreaAlert } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, History, Megaphone, Send, Users } from "lucide-react";
import { useState } from "react";
import { useStaff } from "@/components/admin/admin-shell";
import { PageHeader } from "@/components/admin/page-header";
import { RegionPicker } from "@/components/admin/region-picker";
import { ListSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Field, Input, Spinner, Textarea } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { Toast, useToast } from "@/components/ui/toast";
import { apiErrorMessage, orpc } from "@/lib/api";
import { ago, dateTime, nf, shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";

const DURATIONS = [3, 6, 12, 24, 48, 72];

/** Warnings to the pelapor of a region: send one, and see (and end) the ones sent. */
export function AlertsView() {
  const me = useStaff();
  const canSend = me.role !== "viewer";
  const list = useQuery(orpc.admin.alerts.list.queryOptions());
  const toast = useToast();

  return (
    <>
      <PageHeader
        title="Peringatan wilayah"
        subtitle="Imbauan untuk pelapor, tampil di beranda mereka sampai berakhir"
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {canSend ? (
          <SendForm
            scope={me.role === "superadmin" ? null : (me.regionCode ?? null)}
            onSent={toast.show}
          />
        ) : (
          <Card title="Kirim peringatan" icon={Megaphone}>
            <p className="text-sm text-tinta/60">
              Pemantau dapat melihat peringatan, tetapi tidak mengirimnya.
            </p>
          </Card>
        )}
        <Card title="Riwayat peringatan" icon={History} busy={list.isFetching && !!list.data}>
          {list.isError ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} compact />
          ) : !list.data ? (
            <ListSkeleton label="peringatan" count={3} />
          ) : !list.data.length ? (
            <p className="py-6 text-center text-sm text-tinta/55">Belum ada peringatan.</p>
          ) : (
            <ul className="divide-y divide-malam/[0.06]">
              {list.data.map((a) => (
                <AlertRow key={a.id} alert={a} canEnd={canSend} onEnded={toast.show} />
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Toast message={toast.message} />
    </>
  );
}

function SendForm({ scope, onSent }: { scope: string | null; onSent: (m: string) => void }) {
  const queryClient = useQueryClient();
  const [regionCode, setRegionCode] = useState(scope ?? "");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [hours, setHours] = useState(12);
  const [error, setError] = useState<string>();
  const create = useMutation(orpc.admin.alerts.create.mutationOptions());

  async function send() {
    setError(undefined);
    try {
      const { recipients } = await create.mutateAsync({
        regionCode: regionCode || null,
        title,
        body,
        hours,
      });
      await queryClient.invalidateQueries({ queryKey: orpc.admin.alerts.key() });
      setTitle("");
      setBody("");
      onSent(`Peringatan terkirim ke ${nf.format(recipients)} pelapor`);
    } catch (e) {
      setError(apiErrorMessage(e, "Peringatan gagal dikirim."));
    }
  }

  return (
    <Card title="Kirim peringatan" subtitle="Notifikasi ke pelapor di wilayah ini" icon={Megaphone}>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <fieldset>
          <legend className="mb-2 text-sm font-bold text-malam">Wilayah</legend>
          <RegionPicker idPrefix="alert-region" value={regionCode} onChange={setRegionCode} />
          <p className="mt-1.5 text-xs text-tinta/55">
            {scope
              ? "Hanya wilayah tugas Anda. Pelapor tingkat di atasnya ikut menerima."
              : "Kosongkan untuk seluruh Jakarta. Pelapor tingkat di atasnya ikut menerima."}
          </p>
        </fieldset>
        <Field label="Judul" htmlFor="alert-title">
          <Input
            id="alert-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            placeholder="Contoh: Waspada rencana tawuran malam ini"
          />
        </Field>
        <Field label="Isi imbauan" htmlFor="alert-body">
          <Textarea
            id="alert-body"
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={1000}
            placeholder="Apa yang perlu diwaspadai, di mana, dan apa yang diminta dari pelapor"
          />
        </Field>
        <Field label="Tampil selama" htmlFor="alert-hours">
          <Select
            id="alert-hours"
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
            className="sm:max-w-48"
          >
            {DURATIONS.map((h) => (
              <option key={h} value={h}>
                {h < 24 ? `${h} jam` : `${h / 24} hari`}
              </option>
            ))}
          </Select>
        </Field>
        {error && (
          <p role="alert" className="text-sm font-semibold text-ondel">
            {error}
          </p>
        )}
        <button type="submit" disabled={create.isPending} className={buttonClass.primary}>
          {create.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
          Kirim ke pelapor
        </button>
      </form>
    </Card>
  );
}

function AlertRow({
  alert: a,
  canEnd,
  onEnded,
}: {
  alert: AreaAlert;
  canEnd: boolean;
  onEnded: (m: string) => void;
}) {
  const queryClient = useQueryClient();
  const end = useMutation(orpc.admin.alerts.end.mutationOptions());
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl",
            a.active ? "bg-emas/20 text-[#8a5a00]" : "bg-malam/[0.06] text-tinta/50",
          )}
        >
          <BellRing className="size-[18px]" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-malam">{a.title}</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs font-bold",
                a.active ? "bg-kelapa/12 text-[#1d6b4c]" : "bg-malam/[0.06] text-tinta/60",
              )}
            >
              {a.active ? `Aktif sampai ${dateTime(a.endsAt)}` : "Berakhir"}
            </span>
          </p>
          <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-tinta/75">{a.body}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-tinta/55">
            <span>{a.regionName ? shortRegion(a.regionName) : "Seluruh Jakarta"}</span>
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" aria-hidden="true" /> {nf.format(a.recipients)} pelapor
            </span>
            <span>
              {a.createdBy} · {ago(a.createdAt)}
            </span>
          </p>
        </div>
        {canEnd && a.active && (
          <button
            type="button"
            disabled={end.isPending}
            onClick={async () => {
              await end.mutateAsync({ id: a.id });
              await queryClient.invalidateQueries({ queryKey: orpc.admin.alerts.key() });
              onEnded("Peringatan diakhiri");
            }}
            className="shrink-0 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-ondel ring-1 ring-ondel/30 transition hover:bg-ondel/5"
          >
            Akhiri
          </button>
        )}
      </div>
    </li>
  );
}
