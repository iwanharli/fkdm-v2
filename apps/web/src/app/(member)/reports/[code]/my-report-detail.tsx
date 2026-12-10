"use client";

import type { ReportDetail } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  CircleCheck,
  CircleX,
  ClipboardList,
  Clock,
  FileText,
  History,
  Images,
  Lightbulb,
  type LucideIcon,
  MapPin,
  Paperclip,
  Send,
  UserRound,
  UserRoundCheck,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { DiscussInChatButton } from "@/components/chat/discuss-button";
import { useMe } from "@/components/member-shell";
import { FALLBACK_COLOR } from "@/components/report/category-icon";
import { AssigneesCard, CommentForm } from "@/components/report/follow-up";
import { PhotoViewer } from "@/components/report/lightbox";
import { Attachments, LocationCard, Timeline } from "@/components/report/parts";
import { ReportPdfButton } from "@/components/report/pdf-button";
import { SensitiveBadge, StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { MemberReportDetailSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { orpc } from "@/lib/api";
import { API_URL } from "@/lib/auth";
import { errorKind } from "@/lib/errors";
import { dateTime, shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";

export function MyReportDetail() {
  const me = useMe();
  const { code } = useParams<{ code: string }>();
  const report = useQuery({ ...orpc.reports.get.queryOptions({ input: { code } }), retry: false });
  const [photo, setPhoto] = useState<number | null>(null);

  // Not found and out of reach look alike on purpose; anything else is a load error.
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
        message="Laporan ini tidak ada atau tidak dapat Anda buka."
        back={{ href: "/reports", label: "Ke laporan saya" }}
      />
    );
  }
  if (!report.data) {
    return <MemberReportDetailSkeleton />;
  }

  const r = report.data;
  const own = r.reporter.code === me.code;
  const color = r.categoryPath.at(-1)?.color ?? r.categoryPath[0]?.color ?? FALLBACK_COLOR;
  const photos = r.attachments.filter((a) => a.mimeType.startsWith("image/"));
  const cover = photos[0];
  const category = r.categoryPath.at(-1);
  const place = r.regionPath
    .slice(1)
    .map((g) => shortRegion(g.name))
    .reverse()
    .join(", ");
  return (
    <div className="space-y-6">
      <Link
        href="/reports"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-tinta/70 hover:text-malam"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> {own ? "Laporan saya" : "Laporan"}
      </Link>

      {/* Hero: the first photo (or the category colour) behind the title and key facts. */}
      <section className="relative isolate overflow-hidden rounded-3xl bg-malam text-white">
        {cover ? (
          // biome-ignore lint/performance/noImgElement: private, cookie-authenticated file from the API
          <img
            src={API_URL + cover.url}
            alt=""
            className="absolute inset-0 -z-20 size-full object-cover"
          />
        ) : (
          <div
            className="absolute inset-0 -z-20"
            style={{
              background: `radial-gradient(circle at 85% 20%, ${color}66, transparent 55%)`,
            }}
          />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-malam via-malam/80 to-malam/10" />
        {cover && (
          <button
            type="button"
            onClick={() => setPhoto(0)}
            className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-malam/55 px-3.5 py-2 text-sm font-semibold text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-malam/75"
          >
            <Images className="size-4" aria-hidden="true" /> Lihat foto ({photos.length})
          </button>
        )}
        <div className="px-6 pt-16 pb-6 sm:px-8 sm:pt-32">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white p-0.5">
              <StatusBadge status={r.status} />
            </span>
            {r.urgency === "high" && <UrgentBadge />}
            {r.sensitive && <SensitiveBadge />}
            {category && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white ring-1 ring-white/20 backdrop-blur">
                <span className="size-2 rounded-full" style={{ background: color }} />
                {category.name}
              </span>
            )}
            <span className="font-mono text-xs text-white/70">{r.code}</span>
          </div>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <h1 className="max-w-4xl text-2xl leading-tight font-extrabold tracking-tight text-balance sm:text-3xl">
              {r.title}
            </h1>
            <div className="flex shrink-0 flex-wrap gap-2">
              <DiscussInChatButton
                report={r}
                own={own}
                className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/20"
              />
              <ReportPdfButton
                code={r.code}
                // Literal colours: a white pill on the photo in both themes.
                className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#fff] px-4 py-2 text-sm font-bold text-[#0b1736] transition hover:bg-emas"
              />
            </div>
          </div>
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/80">
            <Meta icon={CalendarClock} label="Kejadian" value={dateTime(r.occurredAt)} />
            <Meta icon={Send} label="Dikirim" value={dateTime(r.createdAt)} />
            {place && <Meta icon={MapPin} label="Lokasi" value={place} />}
            {!own && <Meta icon={UserRound} label="Pelapor" value={r.reporter.name} />}
          </dl>
        </div>
      </section>

      <Steps report={r} />
      <PhotoViewer
        photos={photos}
        index={photo}
        onIndex={setPhoto}
        onClose={() => setPhoto(null)}
      />

      {r.isAssignee && (
        <section className="flex items-center gap-3 rounded-3xl bg-malam px-5 py-4 text-white sm:px-6">
          <UserRoundCheck className="size-6 shrink-0 text-emas" aria-hidden="true" />
          <p className="text-sm leading-relaxed">
            <b>Anda ditandai untuk menindaklanjuti laporan ini.</b>{" "}
            <span className="text-white/75">
              Tulis perkembangan di bagian Riwayat agar pelapor dan petugas mengetahuinya.
            </span>
          </p>
        </section>
      )}

      {own && <Outcome report={r} />}

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-6">
          <Card title="Uraian kejadian" icon={FileText}>
            <p className="leading-relaxed whitespace-pre-wrap text-tinta/85">{r.description}</p>
            {(r.suggestedAction || r.stakeholder) && (
              <dl className="mt-6 grid gap-3 sm:grid-cols-2">
                {r.suggestedAction && (
                  <Note icon={Lightbulb} label="Usulan penanganan" value={r.suggestedAction} />
                )}
                {r.stakeholder && (
                  <Note icon={Building2} label="Pihak terkait" value={r.stakeholder} />
                )}
              </dl>
            )}
          </Card>
          <Card title={`Lampiran (${r.attachments.length})`} icon={Paperclip}>
            <Attachments items={r.attachments} featured />
          </Card>
          <Card title="Riwayat" icon={History}>
            <Timeline events={r.events} />
            {r.canComment && <CommentForm code={r.code} />}
          </Card>
        </div>
        <aside className="space-y-6">
          <LocationCard report={r} />
          <AssigneesCard report={r} />
          <Card title="Ringkasan" icon={ClipboardList}>
            <dl className="space-y-3 text-sm">
              <Fact label="Kode laporan" value={<span className="font-mono">{r.code}</span>} />
              <Fact
                label="Kategori"
                value={
                  r.categoryPath.length
                    ? r.categoryPath.map((c) => c.name).join(" › ")
                    : "Tanpa kategori"
                }
              />
              {r.customCategory && (
                <Fact label="Kategori (tulisan pelapor)" value={r.customCategory} />
              )}
              <Fact
                label="Wilayah"
                value={r.regionPath.map((g) => shortRegion(g.name)).join(" › ") || "-"}
              />
              <Fact label="Prioritas" value={r.urgency === "high" ? "Mendesak" : "Biasa"} />
              {r.legacyCode && (
                <Fact label="Kode v1" value={<span className="font-mono">{r.legacyCode}</span>} />
              )}
            </dl>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/** What happened to the report, in plain words, with the officer's latest note. */
function Outcome({ report }: { report: ReportDetail }) {
  const decision = [...report.events].reverse().find((e) => e.type === "status_changed");
  const config = {
    submitted: {
      icon: Clock,
      tone: "bg-emas/15 text-malam ring-emas/30",
      title: "Menunggu tinjauan petugas",
      text: "Laporan Anda sudah diterima sistem dan akan ditinjau petugas wilayah. Anda akan mendapat notifikasi setelah ditinjau.",
    },
    accepted: {
      icon: CircleCheck,
      tone: "bg-kelapa/10 text-[#1d6b4c] ring-kelapa/25",
      title: "Laporan diterima",
      text: "Petugas telah meninjau dan menindaklanjuti laporan Anda. Terima kasih telah menjaga Jakarta.",
    },
    rejected: {
      icon: CircleX,
      tone: "bg-ondel/[0.07] text-ondel-2 ring-ondel/20",
      title: "Laporan ditolak",
      text: "Petugas tidak dapat menindaklanjuti laporan ini. Lihat alasannya di bawah.",
    },
  }[report.status];
  const Icon = config.icon;
  return (
    <section className={`flex gap-4 rounded-3xl p-5 ring-1 sm:p-6 ${config.tone}`}>
      <Icon className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-extrabold">{config.title}</p>
        <p className="mt-1 text-sm leading-relaxed opacity-85">{config.text}</p>
        {report.status !== "submitted" && decision?.body && (
          <blockquote className="mt-3 rounded-2xl bg-white/70 px-4 py-3 text-sm leading-relaxed text-tinta">
            <span className="block text-xs font-bold text-tinta/70">
              Catatan petugas · {dateTime(decision.createdAt)}
            </span>
            {decision.body}
          </blockquote>
        )}
      </div>
    </section>
  );
}

function Meta({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="inline-flex items-center gap-1.5">
      <Icon className="size-4 text-emas" aria-hidden="true" />
      <dt className="sr-only">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Note({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex gap-3 rounded-2xl bg-[#eef1f7] p-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-malam shadow-sm">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs font-bold text-tinta/70">{label}</dt>
        <dd className="mt-0.5 text-sm leading-relaxed text-malam">{value}</dd>
      </div>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-malam/[0.06] pb-3 last:border-0 last:pb-0">
      <dt className="shrink-0 text-tinta/70">{label}</dt>
      <dd className="text-right font-semibold text-malam">{value}</dd>
    </div>
  );
}

/** The report's way through review, with dates: Masuk, Ditinjau, Keputusan. */
function Steps({ report }: { report: ReportDetail }) {
  const decided = report.status !== "submitted";
  const reviewedAt = report.reviewer?.reviewedAt ?? null;
  const steps = [
    { label: "Laporan masuk", short: "Masuk", at: report.createdAt, done: true },
    {
      label: decided ? "Ditinjau petugas" : "Sedang ditinjau",
      short: "Ditinjau",
      at: decided ? reviewedAt : null,
      done: true,
      current: !decided,
    },
    {
      label:
        report.status === "accepted"
          ? "Diterima"
          : report.status === "rejected"
            ? "Ditolak"
            : "Keputusan",
      short:
        report.status === "accepted"
          ? "Diterima"
          : report.status === "rejected"
            ? "Ditolak"
            : "Keputusan",
      at: decided ? reviewedAt : null,
      done: decided,
    },
  ];
  const tone =
    report.status === "rejected"
      ? "bg-ondel"
      : report.status === "accepted"
        ? "bg-kelapa"
        : "bg-emas";
  return (
    <ol className="grid grid-cols-3 gap-2 rounded-2xl bg-white p-4 ring-1 ring-malam/[0.07] sm:gap-4 sm:p-5">
      {steps.map((s, i) => (
        <li key={s.label} className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold",
                s.done ? `${tone} text-white` : "bg-malam/10 text-tinta/70",
                s.current && "animate-pulse",
              )}
            >
              {i + 1}
            </span>
            <span className={cn("h-1 flex-1 rounded-full", s.done ? tone : "bg-malam/10")} />
          </div>
          <p
            className={cn(
              "mt-2 truncate text-sm font-bold",
              s.done ? "text-malam" : "text-tinta/70",
            )}
          >
            <span className="sm:hidden">{s.short}</span>
            <span className="hidden sm:inline">{s.label}</span>
          </p>
          <p className="text-xs text-tinta/70 sm:truncate">
            {s.at ? dateTime(s.at) : s.current ? "Menunggu petugas" : "-"}
          </p>
        </li>
      ))}
    </ol>
  );
}
