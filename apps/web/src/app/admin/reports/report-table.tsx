"use client";

import type { ReportListItem } from "@fkdm/shared";
import {
  CalendarDays,
  Copy,
  Eye,
  Link2,
  MapPin,
  MoreHorizontal,
  Paperclip,
  Pencil,
  UserRound,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CategoryIcon } from "@/components/report/category-icon";
import { StatusBadge } from "@/components/report/status-badge";
import { Popover } from "@/components/ui/popover";
import { shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";

const action =
  "flex size-9 items-center justify-center rounded-xl text-malam ring-1 ring-malam/10 transition hover:bg-malam hover:text-white";

/** Region as "Kec. X" over its city; falls back to the region's own name. */
function Region({ r }: { r: ReportListItem }) {
  const top = r.districtName ? `Kec. ${r.districtName}` : shortRegion(r.regionName);
  const below = r.cityName && r.districtName ? shortRegion(r.cityName) : null;
  return (
    <div className="flex items-start gap-2" title={r.regionName}>
      <MapPin className="mt-0.5 size-4 shrink-0 text-tinta/45" aria-hidden="true" />
      <div className="min-w-0 leading-tight">
        <p className="truncate font-semibold text-malam">{top}</p>
        {below && <p className="truncate text-xs text-tinta/55">{below}</p>}
      </div>
    </div>
  );
}

function RowMenu({ code, onCopied }: { code: string; onCopied: (m: string) => void }) {
  const copy = async (text: string, message: string, close: () => void) => {
    close();
    await navigator.clipboard?.writeText(text).catch(() => {});
    onCopied(message);
  };
  return (
    <Popover
      label={`Aksi lain untuk ${code}`}
      className="w-48 py-1.5"
      button={(open) => (
        <span className={cn(action, open && "bg-malam text-white")}>
          <MoreHorizontal className="size-4" aria-hidden="true" />
        </span>
      )}
    >
      {(close) => (
        <>
          <button
            type="button"
            onClick={() => copy(code, `Kode ${code} disalin.`, close)}
            className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-krem/60"
          >
            <Copy className="size-4 text-tinta/55" aria-hidden="true" /> Salin kode
          </button>
          <button
            type="button"
            onClick={() =>
              copy(
                `${window.location.origin}/admin/reports/${code}`,
                "Tautan laporan disalin.",
                close,
              )
            }
            className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-krem/60"
          >
            <Link2 className="size-4 text-tinta/55" aria-hidden="true" /> Salin tautan
          </button>
        </>
      )}
    </Popover>
  );
}

/** The report list as the mockup's table: navy header, icon per category, row actions. */
export function ReportTable({
  items,
  canReview,
  onCopied,
}: {
  items: ReportListItem[];
  /** Admins and superadmins see the review shortcut; viewers only open reports. */
  canReview: boolean;
  onCopied: (message: string) => void;
}) {
  const router = useRouter();
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_8px_rgba(11,31,69,0.08)] ring-1 ring-malam/[0.07]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1040px] text-left text-sm">
          <thead className="bg-malam text-xs font-bold tracking-wide text-white uppercase">
            <tr>
              <th className="py-3.5 pl-5">Laporan</th>
              <th className="px-3 py-3.5">Wilayah</th>
              <th className="px-3 py-3.5">Pelapor</th>
              <th className="px-3 py-3.5">Status</th>
              <th className="px-3 py-3.5">Prioritas</th>
              <th className="px-3 py-3.5">Masuk</th>
              <th className="py-3.5 pr-5 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-malam/[0.06]">
            {items.map((r, i) => (
              <motion.tr
                key={r.code}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: i * 0.02 }}
                onClick={() => router.push(`/admin/reports/${r.code}`)}
                className="group cursor-pointer transition-colors hover:bg-krem/45"
              >
                <td className="py-3 pl-5">
                  <div className="flex items-center gap-3">
                    <CategoryIcon field={r.categoryField} color={r.categoryColor} />
                    <div className="min-w-0">
                      <Link
                        href={`/admin/reports/${r.code}`}
                        onClick={(e) => e.stopPropagation()}
                        className="line-clamp-1 font-bold text-malam group-hover:text-ondel"
                      >
                        {r.title}
                      </Link>
                      <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-tinta/55">
                        <span className="font-mono">{r.code}</span>
                        {r.categoryName && <span className="truncate">· {r.categoryName}</span>}
                        {r.attachments > 0 && (
                          <span className="inline-flex shrink-0 items-center gap-0.5">
                            · <Paperclip className="size-3" aria-label="lampiran" />
                            {r.attachments}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="max-w-48 px-3 py-3">
                  <Region r={r} />
                </td>
                <td className="max-w-44 px-3 py-3">
                  <span className="flex items-center gap-2 text-tinta/85">
                    <UserRound className="size-4 shrink-0 text-tinta/45" aria-hidden="true" />
                    <span className="truncate">{r.reporterName}</span>
                  </span>
                </td>
                <td className="px-3 py-3">
                  <StatusBadge status={r.status} />
                </td>
                <td className="px-3 py-3">
                  {r.urgency === "high" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-ondel px-2.5 py-1 text-xs font-bold text-white">
                      <Zap className="size-3.5" aria-hidden="true" /> Mendesak
                    </span>
                  ) : (
                    <span className="inline-flex w-16 justify-center rounded-full bg-malam/[0.06] py-1 text-xs text-tinta/50">
                      <span className="sr-only">Biasa</span>–
                    </span>
                  )}
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <span className="flex items-center gap-2">
                    <CalendarDays className="size-4 shrink-0 text-tinta/45" aria-hidden="true" />
                    <span className="leading-tight">
                      <span className="block text-tinta/85">
                        {r.createdAt.toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                      <span className="block text-xs text-tinta/50">
                        {r.createdAt.toLocaleTimeString("id-ID", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </span>
                  </span>
                </td>
                {/* Actions stop the row's own click. */}
                <td className="py-3 pr-5">
                  {/* biome-ignore lint/a11y/noStaticElementInteractions: only stops the row click from firing */}
                  {/* biome-ignore lint/a11y/useKeyWithClickEvents: the buttons inside handle keys */}
                  <div className="flex justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <Link
                      href={`/admin/reports/${r.code}`}
                      className={action}
                      aria-label={`Lihat ${r.code}`}
                      title="Lihat"
                    >
                      <Eye className="size-4" aria-hidden="true" />
                    </Link>
                    {canReview && (
                      <Link
                        href={`/admin/reports/${r.code}#tinjauan`}
                        className={action}
                        aria-label={`Tinjau ${r.code}`}
                        title="Tinjau"
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                      </Link>
                    )}
                    <RowMenu code={r.code} onCopied={onCopied} />
                  </div>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
