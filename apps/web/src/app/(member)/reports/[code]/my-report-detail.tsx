"use client";

import type { ReportDetail } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  CircleCheck,
  CircleX,
  Clock,
  FileText,
  History,
  Paperclip,
  Tags,
  UserRoundCheck,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMe } from "@/components/member-shell";
import { AssigneesCard, CommentForm } from "@/components/report/follow-up";
import { Attachments, Info, LocationCard, Timeline } from "@/components/report/parts";
import { ReportPdfButton } from "@/components/report/pdf-button";
import { StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { MemberReportDetailSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { orpc } from "@/lib/api";
import { errorKind } from "@/lib/errors";
import { dateTime } from "@/lib/format";

export function MyReportDetail() {
  const me = useMe();
  const { code } = useParams<{ code: string }>();
  const report = useQuery({ ...orpc.reports.get.queryOptions({ input: { code } }), retry: false });

  // Not found and out of reach look alike on purpose; anything else is a load error.
  if (report.isError && errorKind(report.error) !== "notFound")
    return (
      <div className="py-10">
        <ErrorState error={report.error} onRetry={() => report.refetch()} />
      </div>
    );
  if (report.isError) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <p className="text-xl font-extrabold text-malam">Laporan tidak ditemukan</p>
        <p className="mt-2 text-tinta/60">Laporan ini tidak ada atau tidak dapat Anda buka.</p>
        <Link href="/reports" className="mt-6 inline-block font-bold text-ondel hover:underline">
          ← Kembali ke laporan
        </Link>
      </div>
    );
  }
  if (!report.data) {
    return <MemberReportDetailSkeleton />;
  }

  const r = report.data;
  const own = r.reporter.code === me.code;
  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/reports"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-tinta/60 hover:text-malam"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> {own ? "Laporan saya" : "Laporan"}
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <StatusBadge status={r.status} />
          {r.urgency === "high" && <UrgentBadge />}
          <span className="font-mono text-sm text-tinta/50">{r.code}</span>
          <span className="ml-auto">
            <ReportPdfButton
              code={r.code}
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-malam ring-1 ring-malam/15 transition hover:ring-malam/40"
            />
          </span>
        </div>
        <h1 className="mt-2 max-w-4xl text-2xl font-extrabold tracking-tight text-balance text-malam sm:text-3xl">
          {r.title}
        </h1>
        <p className="mt-2 text-sm text-tinta/60">
          Kejadian {dateTime(r.occurredAt)} · Dikirim {dateTime(r.createdAt)}
          {!own && ` · Pelapor ${r.reporter.name}`}
        </p>
      </div>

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
              <dl className="mt-6 grid gap-4 border-t border-malam/[0.07] pt-5 sm:grid-cols-2">
                {r.suggestedAction && <Info label="Usulan penanganan" value={r.suggestedAction} />}
                {r.stakeholder && <Info label="Pihak terkait" value={r.stakeholder} />}
              </dl>
            )}
          </Card>
          <Card title={`Lampiran (${r.attachments.length})`} icon={Paperclip}>
            <Attachments items={r.attachments} />
          </Card>
          <Card title="Riwayat" icon={History}>
            <Timeline events={r.events} />
            {r.canComment && <CommentForm code={r.code} />}
          </Card>
        </div>
        <aside className="space-y-6">
          <AssigneesCard report={r} />
          <LocationCard report={r} />
          <Card title="Kategori" icon={Tags}>
            <p className="text-sm text-malam">
              {r.categoryPath.length
                ? r.categoryPath.map((c) => c.name).join(" › ")
                : "Tanpa kategori"}
            </p>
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
            <span className="block text-xs font-bold text-tinta/50">
              Catatan petugas · {dateTime(decision.createdAt)}
            </span>
            {decision.body}
          </blockquote>
        )}
      </div>
    </section>
  );
}
