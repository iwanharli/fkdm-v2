"use client";

import { isPlaceholderEmail, type ReportDetail } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarDays,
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
import { Avatar } from "@/components/account/avatar";
import { PageHeader } from "@/components/admin/page-header";
import { DiscussInChatButton } from "@/components/chat/discuss-button";
import { CategoryIcon } from "@/components/report/category-icon";
import { AssigneesCard, CommentForm } from "@/components/report/follow-up";
import { Attachments, LocationCard, Timeline } from "@/components/report/parts";
import { ReportPdfButton } from "@/components/report/pdf-button";
import {
  SensitiveBadge,
  STATUS_LABEL,
  StatusBadge,
  UrgentBadge,
} from "@/components/report/status-badge";
import { ReportDetailSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner, Textarea } from "@/components/ui/form";
import { Toast, useToast } from "@/components/ui/toast";
import { apiErrorMessage, orpc } from "@/lib/api";
import { errorKind } from "@/lib/errors";
import { dateTime, shortRegion } from "@/lib/format";
import { takeOnce } from "@/lib/stored-state";
import { cn } from "@/lib/utils";
import { ReportStepper } from "./report-stepper";
import { ReporterRecordCard } from "./reporter-record-card";
import { SimilarCard } from "./similar-card";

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

  // The review shortcut in the list opens the page at the review panel.
  useEffect(() => {
    if (loaded && takeOnce("review") === code) scrollToReview();
  }, [loaded, code]);

  // Not found and out of the staff region look alike on purpose; anything else is a load error.
  if (report.isError && errorKind(report.error) !== "notFound")
    return (
      <div className="py-10">
        <ErrorState error={report.error} onRetry={() => report.refetch()} />
      </div>
    );
  if (report.isError) {
    return (
      <ErrorState
        error={report.error}
        title="Laporan tidak ditemukan"
        message="Laporan ini tidak ada, sudah dihapus, atau berada di luar wilayah Anda."
        back={{ href: "/admin/reports", label: "Ke daftar laporan" }}
      />
    );
  }
  if (!report.data) {
    return <ReportDetailSkeleton />;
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
            <ReportStepper code={r.code} />
            <button
              type="button"
              onClick={() => copy(window.location.href, "Tautan laporan disalin.")}
              className={buttonClass.secondary}
            >
              <Share2 className="size-4" aria-hidden="true" /> Bagikan
            </button>
            <DiscussInChatButton report={r} className={buttonClass.secondary} />
            <ReportPdfButton code={r.code} className={buttonClass.secondary} />
            <button type="button" onClick={() => window.print()} className={buttonClass.secondary}>
              <Printer className="size-4" aria-hidden="true" /> Cetak
            </button>
          </>
        }
      />

      {/* Identity: what the report is, its state and when it came in, then the key facts. */}
      <section className="mb-6 overflow-hidden rounded-3xl bg-white shadow-[0_24px_60px_-36px_rgba(11,23,54,0.55)] ring-1 ring-malam/[0.07]">
        {/* Navy band with a glow in the category's color, so the report stands apart from the page. */}
        <div className="relative isolate flex flex-wrap items-start gap-5 overflow-hidden bg-[linear-gradient(120deg,#0b1736_0%,#16285a_60%,#24346e_100%)] p-6 text-white print:bg-none print:text-malam">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-10 -z-10 size-72 rounded-full opacity-30 blur-3xl"
            style={{ background: color ?? "#f5b82e" }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(to_left,black,transparent_70%)]"
          />
          <span className="hidden rounded-2xl bg-white p-1 shadow-lg sm:block">
            <CategoryIcon field={field?.code ?? null} color={color} size="lg" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {/* On white, so its own colors read on the navy band. */}
              <span className="rounded-full bg-white p-0.5 shadow-sm">
                <StatusBadge status={r.status} className="ring-0" />
              </span>
              {r.urgency === "high" && <UrgentBadge />}
              {r.sensitive && <SensitiveBadge />}
              <button
                type="button"
                onClick={() => copy(r.code, `Kode ${r.code} disalin.`)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 font-mono text-xs font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/20"
                title="Salin kode"
              >
                {r.code} <Copy className="size-3.5" aria-hidden="true" />
              </button>
              {r.legacyCode && (
                <span className="font-mono text-xs text-white/60">v1: {r.legacyCode}</span>
              )}
            </div>
            <h1 className="mt-2.5 text-2xl leading-tight font-extrabold tracking-tight text-balance text-white sm:text-3xl print:text-malam">
              {r.title}
            </h1>
            <p className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-white/70">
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
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emas px-5 py-2.5 text-sm font-extrabold text-malam sm:w-auto shadow-[0_10px_24px_-12px_#f5b82e] transition hover:brightness-105 print:hidden"
            >
              <Pencil className="size-4" aria-hidden="true" /> Ubah status
            </button>
          )}
        </div>
        <dl className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Fact icon={MapPin} label="Wilayah" tone="#1f6fd1">
            {r.regionPath.at(-1) ? shortRegion(r.regionPath.at(-1)?.name ?? "") : "-"}
            {r.regionPath.length > 1 && (
              <span className="block truncate text-xs font-normal text-tinta/65">
                {shortRegion(r.regionPath[0]?.name ?? "")}
              </span>
            )}
          </Fact>
          <Fact icon={Tags} label="Kategori" tone={color ?? "#7a4fd6"}>
            {r.categoryPath.at(-1)?.name ?? "Tanpa kategori"}
            {/* Ancestors (root › field), and a volunteer's own category if they gave one. */}
            {(r.categoryPath.length > 1 || r.customCategory) && (
              <span
                className="block truncate text-xs font-normal text-tinta/65"
                title={r.categoryPath.map((c) => c.name).join(" › ")}
              >
                {r.categoryPath.length > 1
                  ? r.categoryPath
                      .slice(0, -1)
                      .map((c) => c.name)
                      .join(" › ")
                  : `Lainnya: ${r.customCategory}`}
              </span>
            )}
          </Fact>
          <Fact
            icon={UserRound}
            label="Pelapor"
            tone="#2fc28a"
            media={
              r.reporter.code ? (
                <Avatar
                  name={r.reporter.name}
                  image={r.reporter.image}
                  userRole="member"
                  className="size-10 text-sm"
                />
              ) : undefined
            }
          >
            <Link
              href={`/admin/members/${r.reporter.code}`}
              className="hover:text-ondel hover:underline"
            >
              {r.reporter.name}
            </Link>
            <span className="flex items-center gap-2 text-xs font-normal text-tinta/65">
              <span className="truncate font-mono">{r.reporter.code}</span>
              {!isPlaceholderEmail(r.reporter.email) && (
                <a
                  href={`mailto:${r.reporter.email}`}
                  className="shrink-0 rounded p-0.5 hover:text-ondel"
                  title={r.reporter.email}
                  aria-label={`Email ${r.reporter.email}`}
                >
                  <Mail className="size-3.5" aria-hidden="true" />
                </a>
              )}
              {r.reporter.phone && (
                <a
                  href={`tel:${r.reporter.phone}`}
                  className="shrink-0 rounded p-0.5 hover:text-ondel"
                  title={r.reporter.phone}
                  aria-label={`Telepon ${r.reporter.phone}`}
                >
                  <Phone className="size-3.5" aria-hidden="true" />
                </a>
              )}
            </span>
          </Fact>
          <Fact icon={Paperclip} label="Bukti" tone="#d97706">
            {r.attachments.length} lampiran
            <span className="block truncate text-xs font-normal text-tinta/65">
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
          <Card icon={FileText} title="Uraian kejadian">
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

          <LocationCard report={r} />

          <Card icon={Paperclip} title={`Lampiran (${r.attachments.length})`}>
            <Attachments items={r.attachments} report={r} />
          </Card>

          {/* In the wide column: decide similar reports without a long scroll down the side. */}
          <SimilarCard report={r} />
        </div>

        <aside className="min-w-0 space-y-6">
          <div data-review-panel className="scroll-mt-[calc(var(--topbar-h)+1rem)]">
            <ReviewPanel report={r} />
          </div>

          <ReporterRecordCard report={r} />

          <AssigneesCard report={r} />

          <Card icon={History} title="Riwayat laporan">
            <Timeline events={r.events} />
            {r.canComment && <CommentForm code={r.code} />}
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
  const decidedBy = r.reviewer?.name ?? lastDecision?.actorName;
  const decidedAt = r.reviewer?.reviewedAt ?? lastDecision?.createdAt;
  const final = !decided ? "todo" : r.status === "accepted" ? "accepted" : "rejected";
  const steps = [
    { label: "Masuk", detail: shortDate(r.createdAt), state: "done" },
    {
      label: "Ditinjau",
      detail: decided ? "Selesai" : "Menunggu",
      state: decided ? "done" : "current",
    },
    {
      label: decided ? STATUS_LABEL[r.status] : "Keputusan",
      detail: decidedAt ? shortDate(decidedAt) : "-",
      state: final,
    },
  ] as const;
  const dot = {
    done: "bg-malam text-white",
    current: "bg-emas text-malam ring-4 ring-emas/25",
    todo: "bg-malam/[0.08] text-tinta/70",
    accepted: "bg-kelapa text-white",
    rejected: "bg-ondel text-white",
  };
  return (
    <div className="mt-4">
      {/* Received → reviewed → decided, left to right. */}
      <ol className="grid grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.label} className="relative flex flex-col items-center text-center">
            {i > 0 && (
              <span
                className={cn(
                  "absolute top-3.5 right-1/2 h-0.5 w-full",
                  step.state === "todo" || step.state === "current" ? "bg-malam/10" : "bg-malam/40",
                )}
                aria-hidden="true"
              />
            )}
            <span
              className={cn(
                "relative z-10 flex size-7 items-center justify-center rounded-full text-xs font-bold",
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
            <span className="mt-1.5 text-xs font-bold text-malam">{step.label}</span>
            <span className="text-xs text-tinta/70">{step.detail}</span>
          </li>
        ))}
      </ol>
      {decided && (
        <div className="mt-4 rounded-xl bg-krem/60 px-3.5 py-2.5 text-sm">
          <p className="text-xs text-tinta/65">
            {[decidedBy, decidedAt && dateTime(decidedAt)].filter(Boolean).join(" · ")}
          </p>
          <p className="mt-0.5 whitespace-pre-wrap text-tinta/85">
            {lastDecision?.body ?? <span className="text-tinta/70">Tanpa catatan.</span>}
          </p>
        </div>
      )}
    </div>
  );
}

const shortDate = (d: Date) =>
  d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

/** One key fact in the strip under the report title. */
function Fact({
  icon: Icon,
  label,
  media,
  tone,
  children,
}: {
  icon: LucideIcon;
  label: string;
  /** Shown in place of the icon, e.g. the reporter's photo. */
  media?: ReactNode;
  /** Accent color (hex) of the tile and its icon. */
  tone: string;
  children: ReactNode;
}) {
  return (
    <div
      className="flex min-w-0 items-center gap-3 rounded-2xl px-4 py-3.5 ring-1"
      style={{ background: `${tone}0f`, ["--tw-ring-color" as string]: `${tone}2e` }}
    >
      {media ?? (
        <span
          className="grid size-10 shrink-0 place-items-center rounded-xl"
          style={{ background: `${tone}1f`, color: tone }}
        >
          <Icon className="size-5" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0">
        <dt className="text-xs font-bold text-tinta/65">{label}</dt>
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

const ACCEPT_NOTES = [
  "Diteruskan ke Polsek setempat untuk ditindaklanjuti.",
  "Diteruskan ke Satpol PP untuk penertiban.",
  "Dikoordinasikan dengan kelurahan setempat.",
  "Dipantau petugas FKDM wilayah; terima kasih atas informasinya.",
];
const REJECT_NOTES = [
  "Informasi belum cukup untuk ditindaklanjuti.",
  "Sama dengan laporan lain yang sudah diterima.",
  "Di luar wilayah atau kewenangan FKDM.",
];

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

  // The card that asks for a decision stands out: gold frame while it waits, then the outcome's color.
  const waiting = report.status === "submitted" && report.canReview;
  const tone =
    report.status === "accepted"
      ? { ring: "ring-[#2fc28a]/60", glow: "bg-[#2fc28a]/35", line: "Laporan diterima" }
      : report.status === "rejected"
        ? { ring: "ring-[#d62839]/50", glow: "bg-[#d62839]/35", line: "Laporan ditolak" }
        : {
            ring: "ring-emas",
            glow: "bg-emas/40",
            line: report.canReview ? "Menunggu keputusan Anda" : "Menunggu keputusan petugas",
          };

  return (
    <section
      className={cn(
        "appear relative overflow-hidden rounded-3xl bg-white ring-2 shadow-[0_24px_60px_-30px_rgba(11,23,54,0.55)]",
        tone.ring,
        waiting && "shadow-[0_0_0_6px_rgba(245,184,46,0.18),0_24px_60px_-30px_rgba(11,23,54,0.55)]",
      )}
    >
      <div className="relative isolate flex items-center gap-3 overflow-hidden bg-[linear-gradient(120deg,#0b1736_0%,#1c2f63_100%)] px-6 py-4 text-white">
        <span
          aria-hidden="true"
          className={cn("absolute -top-10 -right-6 -z-10 size-36 rounded-full blur-2xl", tone.glow)}
        />
        <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-emas ring-1 ring-white/15">
          <ShieldCheck className="size-5" aria-hidden="true" />
          {waiting && (
            <span className="absolute -top-1 -right-1 flex size-3">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emas opacity-75" />
              <span className="relative inline-flex size-3 rounded-full bg-emas" />
            </span>
          )}
        </span>
        <div className="min-w-0">
          <h2 className="font-extrabold tracking-tight">Status & tindak lanjut</h2>
          <p className="text-xs text-white/70">{tone.line}</p>
        </div>
      </div>
      <div className="p-6">
        {/* Status and priority are separate facts: a report can be rejected and still urgent. */}
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={report.status} />
          {report.urgency === "high" ? (
            <UrgentBadge />
          ) : (
            <span className="rounded-full bg-malam/[0.05] px-2.5 py-1 text-xs font-semibold text-tinta/70">
              Prioritas biasa
            </span>
          )}
          {report.canReview && !editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-malam ring-1 ring-malam/15 transition hover:bg-malam/5"
            >
              <Pencil className="size-3.5" aria-hidden="true" /> Ubah keputusan
            </button>
          )}
        </div>
        <DecisionSteps report={report} />

        {!report.canReview ? (
          <p className="mt-4 flex items-start gap-2 text-sm text-tinta/65">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> Peran Pemantau hanya
            dapat melihat laporan.
          </p>
        ) : !editing ? null : (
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
                    on: "bg-[#2fc28a] text-white ring-[#2fc28a] shadow-[0_10px_24px_-12px_#2fc28a]",
                    off: "bg-[#2fc28a]/12 text-[#1d8a5c] ring-[#2fc28a]/45 hover:bg-[#2fc28a]/20 dark:text-[#5fd8a8]",
                  },
                  {
                    value: "rejected",
                    label: "Tolak",
                    icon: CircleX,
                    on: "bg-[#d62839] text-white ring-[#d62839] shadow-[0_10px_24px_-12px_#d62839]",
                    off: "bg-[#d62839]/10 text-[#c0222f] ring-[#d62839]/40 hover:bg-[#d62839]/18 dark:text-[#ff7b86]",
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
                      "flex items-center justify-center gap-2 rounded-xl py-3 font-bold ring-1 transition active:scale-[0.98]",
                      decision === o.value ? o.on : o.off,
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
                  <span className="font-normal text-tinta/70">wajib</span>
                </label>
                {/* Common notes as a start; the officer completes them (e.g. which police post). */}
                <div className="flex flex-wrap gap-1.5">
                  {(decision === "rejected" ? REJECT_NOTES : ACCEPT_NOTES).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setNote(t)}
                      className="rounded-full bg-malam/[0.05] px-2.5 py-1 text-xs font-semibold text-malam ring-1 ring-malam/10 transition hover:bg-malam/10"
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <Textarea
                  id="review-note"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={1000}
                  placeholder={
                    decision === "rejected"
                      ? "Contoh: Laporan di luar kewenangan FKDM"
                      : "Contoh: Laporan telah diteruskan ke Polsek Setiabudi"
                  }
                  className="min-h-24"
                />
                <p className="text-xs text-tinta/70">Catatan ini terlihat oleh pelapor.</p>
                {error && (
                  <p role="alert" className="text-sm font-semibold text-ondel">
                    {error}
                  </p>
                )}
                <button
                  type="button"
                  onClick={submit}
                  disabled={review.isPending}
                  className={cn(
                    buttonClass.primary,
                    "w-full py-3",
                    decision === "accepted"
                      ? "bg-[#2fc28a] hover:bg-[#27a877]"
                      : "bg-[#d62839] hover:bg-[#b91f2f]",
                  )}
                >
                  {review.isPending && <Spinner className="size-4" />}
                  Simpan keputusan
                </button>
              </motion.div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
