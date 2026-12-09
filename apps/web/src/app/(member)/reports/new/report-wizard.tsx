"use client";

import {
  type CreateReportInput,
  createReportInput,
  MAX_GPS_AGE_MS,
  MAX_INCIDENT_DISTANCE_M,
  needsOnSite,
} from "@fkdm/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardCheck,
  ClipboardList,
  FileText,
  History,
  Lightbulb,
  type LucideIcon,
  MapPin,
  Paperclip,
  Save,
  Send,
  Tags,
  TriangleAlert,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { scrollMemberTop, useMe } from "@/components/member-shell";
import { OUTBOX_EVENT } from "@/components/report-outbox-banner";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { isNetworkError, putOutbox } from "@/lib/report-outbox";
import { cn } from "@/lib/utils";
import { AttachmentsStep } from "./attachments-step";
import { CategoryStep } from "./category-step";
import { EventStep } from "./event-step";
import { emptyForm, type ReportForm, reportFormSchema, STEPS } from "./form-schema";
import { FromPrevious, type Template } from "./from-previous";
import { LocationStep } from "./location-step";
import { ReportQueued, ReportSent } from "./report-sent";
import { ReviewStep } from "./review-step";
import { useReportDraft } from "./use-report-draft";

const ease = [0.22, 1, 0.36, 1] as const;

/** Per step: its icon, a one-line purpose, and a tip shown beside the form. */
const STEP_INFO: { icon: LucideIcon; hint: string; tip: string; tipEarly?: string }[] = [
  {
    icon: Tags,
    hint: "Pilih jenis dan bidang laporan",
    tip: "Pilih bidang yang paling dekat dengan kejadian. Petugas dapat memindahkannya bila perlu.",
  },
  {
    icon: FileText,
    hint: "Ceritakan apa yang terjadi",
    tip: "Tulis fakta yang Anda lihat sendiri: apa yang terjadi, siapa yang terlibat, dan kondisinya sekarang.",
    tipEarly:
      "Sebutkan dari mana Anda tahu (melihat sendiri, mendengar dari warga, media sosial) dan kapan, agar petugas bisa menilai kebenarannya.",
  },
  {
    icon: MapPin,
    hint: "Tandai titik kejadian di peta",
    tip: `Titik kejadian paling jauh ${MAX_INCIDENT_DISTANCE_M} m dari posisi Anda, dan posisi Anda harus diperbarui paling lama ${MAX_GPS_AGE_MS / 60_000} menit sebelum laporan dikirim.`,
    tipEarly: `Informasi awal tidak harus dilaporkan dari lokasinya: geser penanda ke wilayah yang dimaksud. Posisi Anda tetap dicatat dan harus diperbarui paling lama ${MAX_GPS_AGE_MS / 60_000} menit sebelum dikirim.`,
  },
  {
    icon: Paperclip,
    hint: "Tambahkan foto atau dokumen",
    tip: "Foto yang jelas mempercepat verifikasi. Usulan penanganan dan pihak terkait boleh dikosongkan.",
  },
  {
    icon: ClipboardCheck,
    hint: "Periksa sekali lagi, lalu kirim",
    tip: "Tanpa sinyal? Tetap tekan Kirim: laporan disimpan di ponsel dan terkirim otomatis saat sinyal kembali.",
  },
];

const fmtClock = (t: number) =>
  new Date(t).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

export function ReportWizard() {
  const me = useMe();
  const categories = useQuery({ ...orpc.categories.list.queryOptions(), staleTime: 5 * 60_000 });
  const form = useForm<ReportForm>({
    resolver: zodResolver(reportFormSchema),
    defaultValues: emptyForm(),
    mode: "onTouched",
  });
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [categoryPath, setCategoryPath] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [filesError, setFilesError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const [created, setCreated] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  const create = useMutation(orpc.reports.create.mutationOptions());
  const draft = useReportDraft({
    userId: me.id,
    form,
    extras: { categoryPath, step, files },
    onRestore: (d) => {
      setCategoryPath(d.categoryPath);
      setStep(d.step);
      setFiles(d.files);
    },
    paused: !!created,
  });

  const values = useWatch({ control: form.control });
  function pickCategory(path: string[], leaf: string | null) {
    setCategoryPath(path);
    const root = categories.data?.find((c) => c.id === path[0]);
    form.setValue("onSite", needsOnSite(root?.code));
    form.setValue("categoryId", leaf ?? "", {
      shouldValidate: form.formState.isSubmitted || !!leaf,
    });
  }

  function applyTemplate(t: Template) {
    pickCategory(t.path, t.path[t.path.length - 1] ?? null);
    const opts = { shouldDirty: true };
    form.setValue("title", t.title, opts);
    form.setValue("description", t.description, opts);
    form.setValue("urgency", t.urgency, opts);
    form.setValue("sensitive", t.sensitive, opts);
    // Straight to the copied text, so it is read (and the date checked) before going on.
    setDirection(1);
    setStep(1);
    scrollMemberTop("smooth");
  }

  const categoryName = (id?: string) => categories.data?.find((c) => c.id === id)?.name;

  async function goTo(target: number) {
    if (target > step) {
      const ok = await form.trigger([...(STEPS[step]?.fields ?? [])]);
      if (!ok) return;
    }
    setDirection(target > step ? 1 : -1);
    setStep(target);
    scrollMemberTop("smooth");
  }

  async function submit(data: ReportForm) {
    const checkedFiles = createReportInput.shape.attachments.safeParse(files);
    if (!checkedFiles.success) {
      setFilesError(checkedFiles.error.issues[0]?.message);
      return;
    }
    setFilesError(undefined);
    setSubmitError(undefined);
    const { onSite: _form, ...report } = data;
    const input = {
      ...report,
      occurredAt: new Date(data.occurredAt),
      suggestedAction: data.suggestedAction || undefined,
      stakeholder: data.stakeholder || undefined,
      customCategory: undefined,
      attachments: files,
      submissionKey: draft.submissionKey,
      // The GPS age counts to now, also if the report has to wait for signal.
      sentAt: new Date(),
    } as CreateReportInput;
    // No signal: keep it on the phone; the banner sends it when the signal returns.
    const queue = async () => {
      await putOutbox({
        key: draft.submissionKey,
        userId: me.id,
        input,
        queuedAt: Date.now(),
      });
      window.dispatchEvent(new Event(OUTBOX_EVENT));
      draft.discard();
      setQueued(true);
    };
    try {
      if (!navigator.onLine) return await queue();
      const result = await create.mutateAsync(input);
      setCreated(result.code);
      draft.discard();
    } catch (error) {
      if (isNetworkError(error)) {
        try {
          return await queue();
        } catch {
          // Storage blocked: fall through to the plain error, the draft is still kept.
        }
      }
      const e = error as { message?: string; data?: { issues?: { message: string }[] } };
      setSubmitError(
        e.data?.issues?.[0]?.message ?? e.message ?? "Laporan gagal dikirim. Coba lagi.",
      );
    }
  }

  function startOver() {
    draft.discard();
    form.reset(emptyForm());
    setFiles([]);
    setCategoryPath([]);
    setCreated(null);
    setQueued(false);
    setStep(0);
  }

  if (created) return <ReportSent code={created} onAnother={startOver} />;
  if (queued) return <ReportQueued onAnother={startOver} />;

  const last = step === STEPS.length - 1;

  return (
    <FormProvider {...form}>
      <div className="mb-5">
        <h1 className="text-2xl font-extrabold tracking-tight text-malam">Buat laporan</h1>
        <p className="mt-0.5 text-sm text-tinta/70">
          Laporan diteruskan ke petugas wilayah setelah dikirim. Isi sejujur dan sejelas mungkin.
        </p>
      </div>

      {/* Stepper */}
      <ol className="mb-5 grid grid-cols-5 gap-1 rounded-2xl bg-white p-1.5 shadow-[0_20px_50px_-40px_rgba(11,23,54,0.5)] ring-1 ring-malam/[0.07]">
        {STEPS.map((s, i) => {
          const done = i < step;
          const current = i === step;
          const Icon = STEP_INFO[i]?.icon ?? FileText;
          return (
            <li key={s.title} className="min-w-0">
              <button
                type="button"
                onClick={() => i < step && goTo(i)}
                disabled={i > step}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "flex w-full items-center justify-center gap-3 rounded-xl px-2 py-2.5 text-left transition disabled:cursor-default sm:justify-start sm:px-3",
                  current ? "bg-malam text-white" : done && "hover:bg-[#eef1f7]",
                )}
              >
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-lg transition",
                    current
                      ? "bg-emas text-malam"
                      : done
                        ? "bg-kelapa/15 text-kelapa"
                        : "bg-malam/[0.06] text-tinta/65",
                  )}
                >
                  {done ? (
                    <Check className="size-[18px]" aria-hidden="true" />
                  ) : (
                    <Icon className="size-[18px]" aria-hidden="true" />
                  )}
                </span>
                <span className="hidden min-w-0 sm:block">
                  <span
                    className={cn(
                      "block text-xs",
                      current ? "text-white/65" : done ? "text-kelapa" : "text-tinta/65",
                    )}
                  >
                    {done ? "Selesai" : `Langkah ${i + 1}`}
                  </span>
                  <span
                    className={cn(
                      "block truncate text-sm font-bold",
                      current ? "text-white" : done ? "text-malam" : "text-tinta/70",
                    )}
                  >
                    {s.title}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (last)
              form.handleSubmit(submit, (errors) => {
                // Jump back to the first step that still has an error.
                const target = STEPS.findIndex((st) => st.fields.some((f) => f in errors));
                if (target >= 0 && target !== step) {
                  setDirection(-1);
                  setStep(target);
                }
              })(e);
            else goTo(step + 1);
          }}
          noValidate
          className="min-w-0"
        >
          {draft.restoredAt && (
            <div className="appear mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm text-malam ring-1 ring-malam/[0.07]">
              <History className="size-5 shrink-0 text-ondel" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <b>Draf dari {fmtClock(draft.restoredAt)} dipulihkan.</b> Perbarui lokasi Anda
                sebelum mengirim.
              </span>
              <button
                type="button"
                onClick={startOver}
                className="rounded-full px-3 py-1.5 font-bold text-ondel transition hover:bg-ondel/5"
              >
                Mulai baru
              </button>
            </div>
          )}
          <Card
            title={STEPS[step]?.title ?? ""}
            subtitle={`Langkah ${step + 1} dari ${STEPS.length} · ${STEP_INFO[step]?.hint ?? ""}`}
            icon={STEP_INFO[step]?.icon}
            action={
              draft.savedAt && (
                <span className="inline-flex items-center gap-1.5 text-xs text-tinta/65">
                  <Save className="size-3.5" aria-hidden="true" /> Draf tersimpan{" "}
                  {new Date(draft.savedAt).toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              )
            }
          >
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={step}
                custom={direction}
                initial={{ opacity: 0, x: direction * 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -40 }}
                transition={{ duration: 0.35, ease }}
              >
                {step === 0 &&
                  (categories.data ? (
                    <>
                      {/* Only on a blank form: a template never overwrites what was typed. */}
                      {!categoryPath.length && !values.title && !values.description && (
                        <FromPrevious categories={categories.data} onUse={applyTemplate} />
                      )}
                      <CategoryStep
                        categories={categories.data}
                        path={categoryPath}
                        onPathChange={pickCategory}
                        error={form.formState.errors.categoryId?.message}
                      />
                    </>
                  ) : (
                    <div className="flex h-40 items-center justify-center text-malam/60">
                      {categories.isError ? (
                        <ErrorState
                          error={categories.error}
                          onRetry={() => categories.refetch()}
                          compact
                        />
                      ) : (
                        <Spinner />
                      )}
                    </div>
                  ))}
                {step === 1 && <EventStep />}
                {step === 2 && <LocationStep />}
                {step === 3 && (
                  <AttachmentsStep files={files} onFilesChange={setFiles} error={filesError} />
                )}
                {step === 4 && (
                  <ReviewStep
                    categoryLabel={categoryPath
                      .map((id) => categoryName(id))
                      .filter(Boolean)
                      .join(" › ")}
                    files={files}
                    onEdit={goTo}
                  />
                )}
              </motion.div>
            </AnimatePresence>

            {submitError && (
              <p
                role="alert"
                className="mt-6 flex items-start gap-3 rounded-xl border border-ondel/25 bg-ondel/[0.07] px-4 py-3 text-sm font-medium text-ondel-2"
              >
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {submitError}
              </p>
            )}
          </Card>

          {/* Navigation: sticky on phones so it stays under the thumb */}
          <div className="sticky bottom-0 z-10 -mx-5 mt-5 flex items-center justify-between gap-3 border-t border-malam/10 bg-krem/95 px-5 py-4 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
            <button
              type="button"
              onClick={() => goTo(step - 1)}
              disabled={step === 0 || create.isPending}
              className="inline-flex items-center gap-2 rounded-full px-5 py-3 font-bold text-malam transition hover:bg-malam/5 disabled:invisible"
            >
              <ArrowLeft className="size-4" aria-hidden="true" /> Kembali
            </button>
            <button
              type="submit"
              disabled={create.isPending}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-bold shadow-[0_14px_30px_-14px_rgba(11,23,54,0.8)] transition hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-80",
                last
                  ? "bg-ondel text-white hover:bg-ondel-2"
                  : "bg-malam text-white hover:bg-malam-2",
              )}
            >
              {create.isPending ? (
                <>
                  <Spinner className="size-4" /> Mengirim…
                </>
              ) : last ? (
                <>
                  {submitError ? "Coba kirim lagi" : "Kirim laporan"}{" "}
                  <Send className="size-4" aria-hidden="true" />
                </>
              ) : (
                <>
                  Lanjut <ArrowRight className="size-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </form>

        {/* Live summary */}
        <aside className="hidden lg:block">
          <div className="sticky top-0 space-y-4">
            <Card title="Ringkasan" icon={ClipboardList}>
              <dl className="space-y-3.5 text-sm">
                <Summary
                  label="Kategori"
                  value={categoryPath
                    .map((id) => categoryName(id))
                    .filter(Boolean)
                    .join(" › ")}
                  done={!!values.categoryId}
                />
                <Summary label="Judul" value={values.title} />
                <Summary
                  label="Waktu"
                  value={
                    values.occurredAt
                      ? new Date(values.occurredAt).toLocaleString("id-ID", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })
                      : ""
                  }
                />
                <Summary
                  label="Urgensi"
                  value={`${values.urgency === "high" ? "Mendesak" : "Biasa"}${values.sensitive ? " · Sensitif" : ""}`}
                  urgent={values.urgency === "high"}
                />
                <Summary label="Lokasi" value={values.locationText} />
                <Summary label="Lampiran" value={files.length ? `${files.length} file` : ""} />
              </dl>
            </Card>
            <p className="flex gap-3 rounded-2xl bg-emas/15 px-4 py-3.5 text-sm leading-relaxed text-malam ring-1 ring-emas/40">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-ondel" aria-hidden="true" />
              {(!values.onSite && STEP_INFO[step]?.tipEarly) || STEP_INFO[step]?.tip}
            </p>
          </div>
        </aside>
      </div>
    </FormProvider>
  );
}

function Summary({
  label,
  value,
  done = !!value,
  urgent = false,
}: {
  label: string;
  value?: string;
  done?: boolean;
  urgent?: boolean;
}) {
  return (
    <div className="flex gap-3">
      <span
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full",
          done ? "bg-kelapa text-white" : "ring-2 ring-malam/15 ring-inset",
        )}
      >
        {done && <Check className="size-3" aria-hidden="true" />}
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-tinta/65">{label}</dt>
        <dd
          className={cn(
            "mt-0.5 font-semibold break-words",
            !value ? "text-tinta/65" : urgent ? "text-ondel" : "text-malam",
          )}
        >
          {value || "Belum diisi"}
        </dd>
      </div>
    </div>
  );
}
