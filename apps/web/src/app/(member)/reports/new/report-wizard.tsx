"use client";

import { createReportInput, MAX_GPS_AGE_MS, MAX_INCIDENT_DISTANCE_M } from "@fkdm/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheckBig,
  ClipboardList,
  Copy,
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
import Link from "next/link";
import { useEffect, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { KembangKelapa } from "@/components/landing/ornaments";
import { scrollMemberTop, useMe } from "@/components/member-shell";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { clearDraftFiles, loadDraftFiles, saveDraftFiles } from "@/lib/draft-files";
import { readStored, writeStored } from "@/lib/stored-state";
import { cn } from "@/lib/utils";
import { AttachmentsStep } from "./attachments-step";
import { CategoryStep } from "./category-step";
import { EventStep } from "./event-step";
import { nowLocal, type ReportForm, reportFormSchema, STEPS } from "./form-schema";
import { LocationStep } from "./location-step";

const ease = [0.22, 1, 0.36, 1] as const;

/** Per step: its icon, a one-line purpose, and a tip shown beside the form. */
const STEP_INFO: { icon: LucideIcon; hint: string; tip: string }[] = [
  {
    icon: Tags,
    hint: "Pilih jenis dan bidang laporan",
    tip: "Pilih bidang yang paling dekat dengan kejadian. Petugas dapat memindahkannya bila perlu.",
  },
  {
    icon: FileText,
    hint: "Ceritakan apa yang terjadi",
    tip: "Tulis fakta yang Anda lihat sendiri: apa yang terjadi, siapa yang terlibat, dan kondisinya sekarang.",
  },
  {
    icon: MapPin,
    hint: "Tandai titik kejadian di peta",
    tip: `Titik kejadian paling jauh ${MAX_INCIDENT_DISTANCE_M} m dari posisi Anda, dan posisi Anda harus diperbarui paling lama ${MAX_GPS_AGE_MS / 60_000} menit sebelum laporan dikirim.`,
  },
  {
    icon: Paperclip,
    hint: "Tambahkan bukti, lalu kirim",
    tip: "Foto yang jelas mempercepat verifikasi. Periksa ringkasan di samping sebelum mengirim.",
  },
];

function emptyForm(): ReportForm {
  return {
    categoryId: "",
    title: "",
    description: "",
    occurredAt: nowLocal(),
    locationText: "",
    location: null,
    reporterLocation: null,
    suggestedAction: "",
    stakeholder: "",
    urgency: "normal",
  };
}

/** An unsent report kept on this device, so a closed tab or lost connection costs nothing. */
type Draft = {
  values: ReportForm;
  categoryPath: string[];
  step: number;
  key: string;
  savedAt: number;
};

const fmtClock = (t: number) =>
  new Date(t).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

export function ReportWizard() {
  const me = useMe();
  const draftName = `report-draft:${me.id}`;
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
  const create = useMutation(orpc.reports.create.mutationOptions());
  // Sent with the report: a resend after a lost answer returns the saved report, not a copy.
  const [submissionKey, setSubmissionKey] = useState(() => crypto.randomUUID());
  const [ready, setReady] = useState(false);
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const values = useWatch({ control: form.control });

  // Pick up an unsent draft once. The GPS position is not restored: it must be fresh.
  // biome-ignore lint/correctness/useExhaustiveDependencies: restore once on mount
  useEffect(() => {
    const draft = readStored<Draft | null>(draftName, null);
    if (!draft) {
      setReady(true);
      return;
    }
    form.reset({ ...emptyForm(), ...draft.values, reporterLocation: null });
    setCategoryPath(draft.categoryPath);
    setStep(Math.min(draft.step, 2));
    setSubmissionKey(draft.key);
    setRestoredAt(draft.savedAt);
    loadDraftFiles(draftName).then((saved) => {
      setFiles(saved);
      setReady(true);
    });
  }, []);

  const hasContent =
    categoryPath.length > 0 ||
    !!values.title ||
    !!values.description ||
    !!values.locationText ||
    files.length > 0;
  // `values` only triggers the save; the draft itself is read in full from the form.
  // biome-ignore lint/correctness/useExhaustiveDependencies: save after every change
  useEffect(() => {
    if (!ready || created || !hasContent) return;
    const t = setTimeout(() => {
      const now = Date.now();
      writeStored(draftName, {
        values: { ...form.getValues(), reporterLocation: null },
        categoryPath,
        step,
        key: submissionKey,
        savedAt: now,
      } satisfies Draft);
      setSavedAt(now);
    }, 600);
    return () => clearTimeout(t);
  }, [ready, created, hasContent, values, categoryPath, step, submissionKey, draftName]);
  useEffect(() => {
    if (ready && !created) saveDraftFiles(draftName, files);
  }, [ready, created, files, draftName]);

  function discardDraft() {
    writeStored(draftName, null);
    clearDraftFiles(draftName);
    setSubmissionKey(crypto.randomUUID());
    setRestoredAt(null);
    setSavedAt(null);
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
    try {
      const result = await create.mutateAsync({
        ...data,
        occurredAt: new Date(data.occurredAt),
        suggestedAction: data.suggestedAction || undefined,
        stakeholder: data.stakeholder || undefined,
        customCategory: undefined,
        attachments: files,
        submissionKey,
      });
      setCreated(result.code);
      discardDraft();
    } catch (error) {
      const e = error as { message?: string; data?: { issues?: { message: string }[] } };
      setSubmitError(
        e.data?.issues?.[0]?.message ?? e.message ?? "Laporan gagal dikirim. Coba lagi.",
      );
    }
  }

  function startOver() {
    discardDraft();
    form.reset(emptyForm());
    setFiles([]);
    setCategoryPath([]);
    setCreated(null);
    setStep(0);
  }

  if (created) return <Success code={created} onAnother={startOver} />;

  const last = step === STEPS.length - 1;

  return (
    <FormProvider {...form}>
      <div className="mb-5">
        <h1 className="text-2xl font-extrabold tracking-tight text-malam">Buat laporan</h1>
        <p className="mt-0.5 text-sm text-tinta/60">
          Laporan diteruskan ke petugas wilayah setelah dikirim. Isi sejujur dan sejelas mungkin.
        </p>
      </div>

      {/* Stepper */}
      <ol className="mb-5 grid grid-cols-4 gap-1 rounded-2xl bg-white p-1.5 shadow-[0_20px_50px_-40px_rgba(11,23,54,0.5)] ring-1 ring-malam/[0.07]">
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
                        : "bg-malam/[0.06] text-tinta/50",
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
                      current ? "text-white/65" : done ? "text-kelapa" : "text-tinta/55",
                    )}
                  >
                    {done ? "Selesai" : `Langkah ${i + 1}`}
                  </span>
                  <span
                    className={cn(
                      "block truncate text-sm font-bold",
                      current ? "text-white" : done ? "text-malam" : "text-tinta/60",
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
          {restoredAt && (
            <div className="appear mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm text-malam ring-1 ring-malam/[0.07]">
              <History className="size-5 shrink-0 text-ondel" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <b>Draf dari {fmtClock(restoredAt)} dipulihkan.</b> Perbarui lokasi Anda sebelum
                mengirim.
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
              savedAt && (
                <span className="inline-flex items-center gap-1.5 text-xs text-tinta/55">
                  <Save className="size-3.5" aria-hidden="true" /> Draf tersimpan{" "}
                  {new Date(savedAt).toLocaleTimeString("id-ID", {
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
                    <CategoryStep
                      categories={categories.data}
                      path={categoryPath}
                      onPathChange={(path, leaf) => {
                        setCategoryPath(path);
                        form.setValue("categoryId", leaf ?? "", {
                          shouldValidate: form.formState.isSubmitted || !!leaf,
                        });
                      }}
                      error={form.formState.errors.categoryId?.message}
                    />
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
                  value={values.urgency === "high" ? "Mendesak" : "Biasa"}
                  urgent={values.urgency === "high"}
                />
                <Summary label="Lokasi" value={values.locationText} />
                <Summary label="Lampiran" value={files.length ? `${files.length} file` : ""} />
              </dl>
            </Card>
            <p className="flex gap-3 rounded-2xl bg-emas/15 px-4 py-3.5 text-sm leading-relaxed text-malam ring-1 ring-emas/40">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-ondel" aria-hidden="true" />
              {STEP_INFO[step]?.tip}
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
        <dt className="text-xs text-tinta/55">{label}</dt>
        <dd
          className={cn(
            "mt-0.5 font-semibold break-words",
            !value ? "text-tinta/45" : urgent ? "text-ondel" : "text-malam",
          )}
        >
          {value || "Belum diisi"}
        </dd>
      </div>
    </div>
  );
}

function Success({ code, onAnother }: { code: string; onAnother: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease }}
      className="relative mx-auto max-w-xl overflow-hidden rounded-[2rem] bg-malam px-8 py-14 text-center text-white"
    >
      <KembangKelapa className="absolute -top-16 -left-16 size-52 animate-spin-slow opacity-25" />
      <KembangKelapa className="absolute -right-16 -bottom-16 size-52 animate-spin-slower opacity-25" />
      <motion.span
        initial={{ scale: 0, rotate: -30 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.15 }}
        className="relative mx-auto flex size-20 items-center justify-center rounded-full bg-kelapa shadow-[0_0_0_10px_rgba(42,157,111,0.2)]"
      >
        <CircleCheckBig className="size-10" aria-hidden="true" />
      </motion.span>
      <h1 className="relative mt-7 text-3xl font-extrabold">Laporan terkirim</h1>
      <p className="relative mx-auto mt-3 max-w-sm text-white/70">
        Terima kasih telah menjaga Jakarta. Simpan kode berikut untuk memantau tindak lanjutnya.
      </p>
      <button
        type="button"
        onClick={() => navigator.clipboard?.writeText(code).then(() => setCopied(true))}
        className="relative mt-7 inline-flex items-center gap-3 rounded-2xl border border-emas/40 bg-emas/10 px-6 py-4 font-mono text-2xl font-bold tracking-wider text-emas transition hover:bg-emas/20"
      >
        {code}
        {copied ? (
          <Check className="size-5" aria-label="Tersalin" />
        ) : (
          <Copy className="size-5" aria-label="Salin kode" />
        )}
      </button>
      <div className="relative mt-9 flex flex-col justify-center gap-3 sm:flex-row">
        <Link
          href={`/reports/${code}`}
          className="rounded-full bg-emas px-6 py-3 font-bold text-malam transition hover:bg-emas-2"
        >
          Lihat laporan
        </Link>
        <button
          type="button"
          onClick={onAnother}
          className="rounded-full border border-white/25 px-6 py-3 font-semibold transition hover:border-white/50"
        >
          Buat laporan lain
        </button>
      </div>
    </motion.section>
  );
}
