"use client";

import { createReportInput } from "@fkdm/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheckBig,
  Copy,
  Send,
  TriangleAlert,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { KembangKelapa } from "@/components/landing/ornaments";
import { scrollMemberTop } from "@/components/member-shell";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AttachmentsStep } from "./attachments-step";
import { CategoryStep } from "./category-step";
import { EventStep } from "./event-step";
import { nowLocal, type ReportForm, reportFormSchema, STEPS } from "./form-schema";
import { LocationStep } from "./location-step";

const ease = [0.22, 1, 0.36, 1] as const;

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

export function ReportWizard() {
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

  const values = useWatch({ control: form.control });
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
      });
      setCreated(result.code);
    } catch (error) {
      const e = error as { message?: string; data?: { issues?: { message: string }[] } };
      setSubmitError(
        e.data?.issues?.[0]?.message ?? e.message ?? "Laporan gagal dikirim. Coba lagi.",
      );
    }
  }

  function startOver() {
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
      <div className="mb-10">
        <p className="text-xs font-bold tracking-[0.3em] text-ondel uppercase">Laporan baru</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-malam sm:text-4xl">
          Apa yang Anda lihat?
        </h1>
        <p className="mt-2 max-w-2xl text-tinta/60">
          Laporan diteruskan ke petugas wilayah setelah dikirim. Isi sejujur dan sejelas mungkin.
        </p>
      </div>

      {/* Stepper */}
      <ol className="mb-8 grid grid-cols-4 gap-2 sm:gap-3">
        {STEPS.map((s, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li key={s.title}>
              <button
                type="button"
                onClick={() => i < step && goTo(i)}
                disabled={i > step}
                aria-current={current ? "step" : undefined}
                className="group w-full text-left disabled:cursor-default"
              >
                <span className="block h-1.5 overflow-hidden rounded-full bg-malam/10">
                  <motion.span
                    className="block h-full rounded-full bg-gradient-to-r from-emas to-ondel"
                    initial={false}
                    animate={{ width: done || current ? "100%" : "0%" }}
                    transition={{ duration: 0.5, ease }}
                  />
                </span>
                <span className="mt-2.5 flex items-center gap-2">
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold transition",
                      done
                        ? "bg-kelapa text-white"
                        : current
                          ? "bg-malam text-emas"
                          : "bg-malam/10 text-tinta/60",
                    )}
                  >
                    {done ? <Check className="size-3.5" aria-hidden="true" /> : i + 1}
                  </span>
                  <span
                    className={cn(
                      "hidden text-sm font-bold sm:inline",
                      current ? "text-malam" : "text-tinta/60",
                      done && "group-hover:text-malam",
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

      <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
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
          <div className="rounded-[2rem] bg-white/80 p-5 shadow-[0_30px_80px_-50px_rgba(11,23,54,0.6)] ring-1 ring-malam/10 backdrop-blur sm:p-8">
            <h2 className="mb-6 text-xl font-extrabold text-malam">
              {step + 1}. {STEPS[step]?.title}
            </h2>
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
          </div>

          {/* Navigation: sticky on phones so it stays under the thumb */}
          <div className="sticky bottom-0 z-10 -mx-5 mt-6 flex items-center justify-between gap-3 border-t border-malam/10 bg-krem/95 px-5 py-4 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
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
                  Kirim laporan <Send className="size-4" aria-hidden="true" />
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
          <div className="sticky top-6 overflow-hidden rounded-[2rem] bg-malam p-6 text-white">
            <KembangKelapa className="absolute -right-14 -bottom-14 size-40 animate-spin-slow opacity-20" />
            <p className="text-xs font-bold tracking-[0.3em] text-emas uppercase">Ringkasan</p>
            <dl className="relative mt-5 space-y-4 text-sm">
              <Summary
                label="Kategori"
                value={categoryPath
                  .map((id) => categoryName(id))
                  .filter(Boolean)
                  .join(" › ")}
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
              <Summary label="Urgensi" value={values.urgency === "high" ? "Mendesak" : "Biasa"} />
              <Summary label="Lokasi" value={values.locationText} />
              <Summary label="Lampiran" value={files.length ? `${files.length} file` : ""} />
            </dl>
          </div>
        </aside>
      </div>
    </FormProvider>
  );
}

function Summary({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <dt className="text-xs text-white/65">{label}</dt>
      <dd className={cn("mt-0.5 font-semibold break-words", !value && "text-white/65")}>
        {value || "-"}
      </dd>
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
