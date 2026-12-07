"use client";

import type { ReportDetail } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  CircleCheck,
  CircleX,
  ClipboardList,
  Clock,
  Copy,
  FileText,
  History,
  Lock,
  type LucideIcon,
  Mail,
  MapPin,
  Paperclip,
  Pencil,
  Phone,
  Printer,
  Share2,
  ShieldCheck,
  Tags,
  UserRound,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { CategoryIcon } from "@/components/report/category-icon";
import { Attachments, LocationCard, Timeline } from "@/components/report/parts";
import { STATUS_LABEL, StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { Spinner, Textarea } from "@/components/ui/form";
import { Toast, useToast } from "@/components/ui/toast";
import { apiErrorMessage, orpc } from "@/lib/api";
import { dateTime, initials, shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Scroll to the review panel (the "Ubah status" button and the list's review shortcut). */
function scrollToReview() {
  document
    .querySelector("[data-review-panel]")
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function ReportDetailView() {
  const { code } = useParams<{ code: string }>();
  const toast = useToast();
  const report = useQuery({
    ...orpc.admin.reports.get.queryOptions({ input: { code } }),
    retry: false,
  });
  const loaded = !!report.data;

  // "#tinjauan" (the review shortcut in the list) opens the page at the review panel.
  useEffect(() => {
    if (loaded && window.location.hash === "#tinjauan") scrollToReview();
  }, [loaded]);

  if (report.isError) {
    return (
      <div className="mx-auto max-w-md py-24 text-center">
        <p className="text-xl font-extrabold text-malam">Laporan tidak ditemukan</p>
        <p className="mt-2 text-tinta/60">
          Laporan ini tidak ada atau berada di luar wilayah Anda.
        </p>
        <Link
          href="/admin/reports"
          className="mt-6 inline-block font-bold text-ondel hover:underline"
        >
          ← Kembali ke daftar laporan
        </Link>
      </div>
    );
  }
  if (!report.data) {
    return (
      <div className="flex h-80 items-center justify-center text-malam/60">
        <Spinner className="size-7" />
      </div>
    );
  }

  const r = report.data;
  const field = r.categoryPath[1] ?? r.categoryPath[0];
  const color = [...r.categoryPath].reverse().find((c) => c.color)?.color ?? null;
  const copy = async (text: string, message: string) => {
    await navigator.clipboard?.writeText(text).catch(() => {});
    toast.show(message);
  };

  return (
    <>
      <PageHeader
        title="Detail laporan"
        subtitle={
          <Link href="/admin/reports" className="inline-flex items-center gap-1 hover:text-ondel">
            <ArrowLeft className="size-3.5" aria-hidden="true" /> Semua laporan
          </Link>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => copy(window.location.href, "Tautan laporan disalin.")}
              className={buttonClass.secondary}
            >
              <Share2 className="size-4" aria-hidden="true" /> Bagikan
            </button>
            <button type="button" onClick={() => window.print()} className={buttonClass.secondary}>
              <Printer className="size-4" aria-hidden="true" /> Cetak
            </button>
          </>
        }
      />

      {/* Identity: what the report is, its state and when it came in, then the key facts. */}
      <section className="mb-6 overflow-hidden rounded-2xl bg-white shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
        <div className="flex flex-wrap items-start gap-5 p-6">
          <CategoryIcon field={field?.code ?? null} color={color} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={r.status} />
              {r.urgency === "high" && <UrgentBadge />}
              <button
                type="button"
                onClick={() => copy(r.code, `Kode ${r.code} disalin.`)}
                className="inline-flex items-center gap-1.5 rounded-full bg-malam/[0.05] px-2.5 py-1 font-mono text-xs font-semibold text-malam transition hover:bg-malam/10"
                title="Salin kode"
              >
                {r.code} <Copy className="size-3.5" aria-hidden="true" />
              </button>
              {r.legacyCode && (
                <span className="font-mono text-xs text-tinta/45">v1: {r.legacyCode}</span>
              )}
            </div>
            <h1 className="mt-2 text-2xl leading-tight font-extrabold tracking-tight text-balance text-malam">
              {r.title}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-tinta/60">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4" aria-hidden="true" /> Kejadian{" "}
                {dateTime(r.occurredAt)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-4" aria-hidden="true" /> Dilaporkan {dateTime(r.createdAt)}
              </span>
            </p>
          </div>
          {r.canReview && (
            <button
              type="button"
              onClick={() => scrollToReview()}
              className={cn(buttonClass.primary, "print:hidden")}
            >
              <Pencil className="size-4" aria-hidden="true" /> Ubah status
            </button>
          )}
        </div>
        <dl className="grid grid-cols-2 border-t border-malam/[0.07] bg-krem/30 lg:grid-cols-4">
          <Fact icon={MapPin} label="Wilayah">
            {r.regionPath.at(-1) ? shortRegion(r.regionPath.at(-1)?.name ?? "") : "—"}
            {r.regionPath.length > 1 && (
              <span className="block truncate text-xs font-normal text-tinta/55">
                {shortRegion(r.regionPath[0]?.name ?? "")}
              </span>
            )}
          </Fact>
          <Fact icon={Tags} label="Kategori">
            {r.categoryPath.at(-1)?.name ?? r.customCategory ?? "Tanpa kategori"}
            {field && field !== r.categoryPath.at(-1) && (
              <span className="block truncate text-xs font-normal text-tinta/55">{field.name}</span>
            )}
          </Fact>
          <Fact icon={UserRound} label="Pelapor">
            {r.reporter.name}
            <span className="block truncate font-mono text-xs font-normal text-tinta/55">
              {r.reporter.code}
            </span>
          </Fact>
          <Fact icon={Paperclip} label="Bukti">
            {r.attachments.length} lampiran
            <span className="block truncate text-xs font-normal text-tinta/55">
              {r.distanceM !== null
                ? `Titik ${Math.round(r.distanceM)} m dari pelapor`
                : r.location
                  ? "Titik GPS tercatat"
                  : "Tanpa titik GPS"}
            </span>
          </Fact>
        </dl>
      </section>

      <div className="grid gap-6 xl:grid-cols-[7fr_5fr]">
        <div className="min-w-0 space-y-6">
          <Card tone="navy" icon={FileText} title="Uraian kejadian">
            <p className="leading-relaxed whitespace-pre-wrap text-tinta/85">{r.description}</p>
            {(r.suggestedAction || r.stakeholder) && (
              <dl className="mt-5 grid gap-4 border-t border-malam/[0.07] pt-4 sm:grid-cols-2">
                {r.suggestedAction && (
                  <IconInfo
                    icon={ClipboardList}
                    label="Usulan penanganan"
                    value={r.suggestedAction}
                  />
                )}
                {r.stakeholder && (
                  <IconInfo icon={Users} label="Pihak terkait" value={r.stakeholder} />
                )}
              </dl>
            )}
          </Card>

          <Card tone="navy" icon={Paperclip} title={`Lampiran (${r.attachments.length})`}>
            <Attachments items={r.attachments} />
          </Card>

          <Card tone="navy" icon={History} title="Riwayat laporan">
            <Timeline events={r.events} />
          </Card>
        </div>

        <aside className="min-w-0 space-y-6">
          <div data-review-panel className="scroll-mt-[calc(var(--topbar-h)+1rem)]">
            <ReviewPanel report={r} />
          </div>

          <LocationCard report={r} tone="navy" />

          <Card tone="navy" icon={Tags} title="Kategori">
            {r.categoryPath.length ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {r.categoryPath.map((c, i) => (
                  <span key={c.code} className="flex items-center gap-1.5">
                    {i > 0 && (
                      <ChevronRight className="size-3.5 text-tinta/35" aria-hidden="true" />
                    )}
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
                        i === r.categoryPath.length - 1
                          ? "bg-[#eaf1ff] text-[#1d4fd7]"
                          : "bg-malam/[0.05] text-tinta/70",
                      )}
                    >
                      <span
                        className="size-2 rounded-full"
                        style={{ background: c.color ?? "#9aa0ad" }}
                        aria-hidden="true"
                      />
                      {c.name}
                    </span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-tinta/50">Tanpa kategori</p>
            )}
            {r.customCategory && (
              <p className="mt-3 text-sm text-tinta/65">Kategori lain: {r.customCategory}</p>
            )}
          </Card>

          <Card tone="navy" icon={UserRound} title="Pelapor">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-malam font-extrabold text-emas">
                {initials(r.reporter.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-malam">{r.reporter.name}</p>
                <p className="font-mono text-xs text-tinta/50">{r.reporter.code}</p>
              </div>
              <ul className="space-y-1.5 text-sm">
                <li>
                  <a
                    href={`mailto:${r.reporter.email}`}
                    className="inline-flex items-center gap-2 text-malam hover:text-ondel"
                  >
                    <Mail className="size-4 text-tinta/45" aria-hidden="true" /> {r.reporter.email}
                  </a>
                </li>
                {r.reporter.phone && (
                  <li>
                    <a
                      href={`tel:${r.reporter.phone}`}
                      className="inline-flex items-center gap-2 text-malam hover:text-ondel"
                    >
                      <Phone className="size-4 text-tinta/45" aria-hidden="true" />{" "}
                      {r.reporter.phone}
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </Card>
        </aside>
      </div>
      <Toast message={toast.message} />
    </>
  );
}

/**
 * Where the report is in its review: received, under review, decided. The last decision's note
 * (what the volunteer sees) is shown under the decision.
 */
function DecisionSteps({ report: r }: { report: ReportDetail }) {
  const decided = r.status !== "submitted";
  const lastDecision = r.events
    .filter((e) => e.type === "status_changed")
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
  const steps = [
    { label: "Laporan masuk", detail: dateTime(r.createdAt), state: "done" },
    {
      label: "Tinjauan petugas",
      detail: decided ? "Selesai ditinjau" : "Menunggu keputusan petugas",
      state: decided ? "done" : "current",
    },
    {
      label: decided ? `Laporan ${STATUS_LABEL[r.status].toLowerCase()}` : "Keputusan",
      detail: decided
        ? [
            r.reviewer?.name ?? lastDecision?.actorName,
            r.reviewer?.reviewedAt ?? lastDecision?.createdAt,
          ]
            .map((v) => (v instanceof Date ? dateTime(v) : v))
            .filter(Boolean)
            .join(" · ")
        : "Belum ada keputusan",
      state: !decided ? "todo" : r.status === "accepted" ? "accepted" : "rejected",
    },
  ] as const;
  const dot = {
    done: "bg-malam text-white",
    current: "bg-emas text-malam ring-4 ring-emas/25",
    todo: "bg-malam/[0.06] text-tinta/40",
    accepted: "bg-kelapa text-white",
    rejected: "bg-ondel text-white",
  };
  return (
    <ol className="mt-4 space-y-3">
      {steps.map((step, i) => (
        <li key={step.label} className="relative flex gap-3">
          {i < steps.length - 1 && (
            <span
              className="absolute top-7 bottom-[-0.75rem] left-[13px] w-0.5 bg-malam/10"
              aria-hidden="true"
            />
          )}
          <span
            className={cn(
              "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
              dot[step.state],
            )}
          >
            {step.state === "accepted" ? (
              <CircleCheck className="size-4" aria-hidden="true" />
            ) : step.state === "rejected" ? (
              <CircleX className="size-4" aria-hidden="true" />
            ) : (
              i + 1
            )}
          </span>
          <div className="min-w-0 pt-0.5">
            <p className="text-sm font-bold text-malam">{step.label}</p>
            <p className="text-xs text-tinta/55">{step.detail}</p>
            {i === 2 && decided && lastDecision?.body && (
              <p className="mt-2 rounded-xl rounded-tl-sm bg-krem px-3 py-2 text-sm whitespace-pre-wrap text-tinta/80">
                {lastDecision.body}
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** One key fact in the strip under the report title. */
function Fact({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3 border-malam/[0.07] px-6 py-4 not-first:border-l max-lg:[&:nth-child(3)]:border-l-0 max-lg:[&:nth-child(n+3)]:border-t">
      <Icon className="mt-0.5 size-4 shrink-0 text-ondel" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="text-xs font-bold text-tinta/55">{label}</dt>
        <dd className="mt-0.5 truncate font-bold text-malam">{children}</dd>
      </div>
    </div>
  );
}

function IconInfo({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="flex gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#eaf1ff] text-[#1d4fd7]">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-sm font-bold text-malam">{label}</dt>
        <dd className="mt-0.5 text-sm leading-relaxed whitespace-pre-wrap text-tinta/75">
          {value}
        </dd>
      </div>
    </div>
  );
}

function ReviewPanel({ report }: { report: ReportDetail }) {
  const queryClient = useQueryClient();
  const [decision, setDecision] = useState<"accepted" | "rejected" | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [editing, setEditing] = useState(report.status === "submitted");
  const review = useMutation(orpc.admin.reports.review.mutationOptions());

  async function submit() {
    if (!decision) return;
    setError(undefined);
    try {
      await review.mutateAsync({ code: report.code, decision, note });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: orpc.admin.reports.key() }),
        queryClient.invalidateQueries({ queryKey: orpc.admin.dashboard.key() }),
      ]);
      setDecision(null);
      setNote("");
      setEditing(false);
    } catch (e) {
      setError(apiErrorMessage(e, "Gagal menyimpan keputusan."));
    }
  }

  return (
    <Card tone="navy" icon={ShieldCheck} title="Status & tindak lanjut">
      {/* Status and priority are separate facts: a report can be rejected and still urgent. */}
      <dl className="grid grid-cols-2 gap-4 border-b border-malam/[0.07] pb-4">
        <div>
          <dt className="text-xs font-bold text-tinta/55">Status</dt>
          <dd className="mt-1.5">
            <StatusBadge status={report.status} />
          </dd>
        </div>
        <div>
          <dt className="text-xs font-bold text-tinta/55">Prioritas</dt>
          <dd className="mt-1.5">
            {report.urgency === "high" ? (
              <UrgentBadge />
            ) : (
              <span className="text-sm text-tinta/60">Biasa</span>
            )}
          </dd>
        </div>
      </dl>
      <DecisionSteps report={report} />

      {!report.canReview ? (
        <p className="mt-4 flex items-start gap-2 text-sm text-tinta/65">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> Peran Pemantau hanya dapat
          melihat laporan.
        </p>
      ) : !editing ? (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className={cn(buttonClass.secondary, "mt-4")}
        >
          <Pencil className="size-4" aria-hidden="true" /> Ubah keputusan
        </button>
      ) : (
        <div className="mt-4 space-y-4">
          {report.status === "submitted" && (
            <p className="text-sm text-tinta/65">
              Periksa uraian, lokasi, dan lampiran, lalu putuskan.
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                {
                  value: "accepted",
                  label: "Terima",
                  icon: CircleCheck,
                  on: "bg-kelapa text-white ring-kelapa",
                },
                {
                  value: "rejected",
                  label: "Tolak",
                  icon: CircleX,
                  on: "bg-ondel text-white ring-ondel",
                },
              ] as const
            )
              .filter((o) => o.value !== report.status)
              .map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={decision === o.value}
                  onClick={() => setDecision(o.value)}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-xl py-3 font-bold ring-1 transition",
                    decision === o.value
                      ? o.on
                      : "bg-white text-malam ring-malam/15 hover:bg-malam/5",
                  )}
                >
                  <o.icon className="size-4" aria-hidden="true" /> {o.label}
                </button>
              ))}
          </div>
          {decision && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="space-y-3"
            >
              <label htmlFor="review-note" className="block text-sm font-bold text-malam">
                {decision === "rejected" ? "Alasan penolakan" : "Catatan tindak lanjut"}{" "}
                <span className="font-normal text-tinta/50">
                  {decision === "rejected" ? "wajib" : "opsional"}
                </span>
              </label>
              <Textarea
                id="review-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={1000}
                placeholder={
                  decision === "rejected"
                    ? "Mis. bukan kewenangan FKDM"
                    : "Mis. diteruskan ke Polsek Setiabudi"
                }
                className="min-h-24"
              />
              <p className="text-xs text-tinta/50">Catatan ini terlihat oleh pelapor.</p>
              {error && (
                <p role="alert" className="text-sm font-semibold text-ondel">
                  {error}
                </p>
              )}
              <button
                type="button"
                onClick={submit}
                disabled={review.isPending}
                className={cn(buttonClass.primary, "w-full py-3")}
              >
                {review.isPending && <Spinner className="size-4" />}
                Simpan keputusan
              </button>
            </motion.div>
          )}
        </div>
      )}
    </Card>
  );
}
