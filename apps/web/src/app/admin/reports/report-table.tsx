"use client";

import type { ReportListItem, reportSortFields } from "@fkdm/shared";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarDays,
  Copy,
  Eye,
  EyeOff,
  Link2,
  MapPin,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/account/avatar";
import { CategoryIcon } from "@/components/report/category-icon";
import { StatusBadge } from "@/components/report/status-badge";
import { Popover } from "@/components/ui/popover";
import { shortRegion } from "@/lib/format";
import { handOver } from "@/lib/stored-state";
import { cn } from "@/lib/utils";

const action =
  "flex size-8 items-center justify-center rounded-lg text-malam ring-1 ring-malam/10 transition hover:bg-malam hover:text-white";

/** Region as "Kec. X" over its city; falls back to the region's own name. */
function Region({ r }: { r: ReportListItem }) {
  const top = r.districtName ? `Kec. ${r.districtName}` : shortRegion(r.regionName);
  const below = r.cityName && r.districtName ? shortRegion(r.cityName) : null;
  return (
    <div className="flex items-start gap-2" title={r.regionName}>
      <MapPin
        className="mt-0.5 hidden size-4 shrink-0 text-tinta/70 2xl:block"
        aria-hidden="true"
      />
      <div className="min-w-0 leading-tight">
        <p className="truncate font-semibold text-malam">{top}</p>
        {below && <p className="truncate text-xs text-tinta/65">{below}</p>}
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
            <Copy className="size-4 text-tinta/65" aria-hidden="true" /> Salin kode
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
            <Link2 className="size-4 text-tinta/65" aria-hidden="true" /> Salin tautan
          </button>
        </>
      )}
    </Popover>
  );
}

type SortField = (typeof reportSortFields)[number];

// Dates, urgency and status start with the newest / most pressing; text columns start A→Z.
const FIRST_DESC: Record<SortField, boolean> = {
  createdAt: true,
  urgency: true,
  status: true,
  title: false,
  region: false,
  reporter: false,
};

/** Header cell that sorts by its column on click (again to reverse). */
function SortHeader({
  field,
  label,
  sort,
  desc,
  onSort,
  className,
}: {
  field: SortField;
  label: string;
  sort: SortField;
  desc: boolean;
  onSort: (field: SortField, desc: boolean) => void;
  className?: string;
}) {
  const active = sort === field;
  const Icon = !active ? ArrowUpDown : desc ? ArrowDown : ArrowUp;
  return (
    <th
      scope="col"
      aria-sort={active ? (desc ? "descending" : "ascending") : undefined}
      className={cn("py-3.5", className)}
    >
      <button
        type="button"
        onClick={() => onSort(field, active ? !desc : FIRST_DESC[field])}
        className={cn(
          "group inline-flex items-center gap-1.5 uppercase transition hover:text-malam",
          active && "text-malam [&_svg]:text-ondel",
        )}
      >
        {label}
        <Icon
          className={cn("size-3.5", active ? "" : "opacity-50 group-hover:opacity-100")}
          aria-hidden="true"
        />
      </button>
    </th>
  );
}

/** The report list as a table: icon per category, sortable columns, row actions. */
export function ReportTable({
  items,
  canReview,
  onCopied,
  onReporter,
  sort,
  desc,
  onSort,
}: {
  items: ReportListItem[];
  /** Admins and superadmins see the review shortcut; viewers only open reports. */
  canReview: boolean;
  onCopied: (message: string) => void;
  /** Filter the list to one reporter. */
  onReporter: (reporterId: string) => void;
  sort: SortField;
  desc: boolean;
  onSort: (field: SortField, desc: boolean) => void;
}) {
  const head = { sort, desc, onSort };
  const router = useRouter();
  return (
    // No scroll box around the table: only the page scrolls, and row menus are not clipped.
    // Separate borders let the header and last row keep the card's rounded corners.
    <div className="appear rounded-3xl bg-white shadow-[0_20px_50px_-40px_rgba(11,23,54,0.5)] ring-1 ring-malam/[0.07]">
      <table className="w-full table-fixed border-separate border-spacing-0 text-left text-sm [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:last-child_td:first-child]:rounded-bl-3xl [&_tbody_tr:last-child_td:last-child]:rounded-br-3xl [&_td]:border-b [&_td]:border-malam/[0.06] [&_th:first-child]:rounded-tl-3xl [&_th:last-child]:rounded-tr-3xl">
        <thead className="bg-[#eef1f7] text-xs font-bold tracking-wide text-tinta/70 uppercase [&_th]:border-b [&_th]:border-malam/[0.08] [&_th]:bg-[#eef1f7]">
          <tr>
            <SortHeader field="title" label="Laporan" className="pl-5" {...head} />
            <SortHeader field="region" label="Wilayah" className="w-[16%] px-3" {...head} />
            <SortHeader field="reporter" label="Pelapor" className="w-[14%] px-3" {...head} />
            <SortHeader field="status" label="Status" className="w-32 px-3" {...head} />
            <SortHeader field="urgency" label="Prioritas" className="w-28 px-3" {...head} />
            <SortHeader field="createdAt" label="Masuk" className="w-36 px-3" {...head} />
            <th className="w-32 py-3.5 pr-5 text-center">Aksi</th>
          </tr>
        </thead>
        <tbody>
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
                      title={r.title}
                    >
                      {r.title}
                    </Link>
                    <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-tinta/65">
                      <span className="shrink-0 font-mono whitespace-nowrap">{r.code}</span>
                      {r.sensitive && (
                        <span
                          className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#6a35c9]"
                          title="Laporan sensitif: identitas pelapor hanya untuk admin provinsi"
                        >
                          · <EyeOff className="size-3" aria-hidden="true" /> Sensitif
                        </span>
                      )}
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
              <td className="px-3 py-3">
                <Region r={r} />
              </td>
              <td className="px-3 py-3">
                {/* Click a reporter to see only their reports; a hidden one (sensitive report) is
                    not a link. */}
                {r.reporterId ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (r.reporterId) onReporter(r.reporterId);
                    }}
                    title={`Tampilkan laporan dari ${r.reporterName}`}
                    className="flex max-w-full items-center gap-2 rounded-md text-left text-tinta/85 hover:text-ondel hover:underline"
                  >
                    <Avatar
                      name={r.reporterName}
                      image={r.reporterImage}
                      userRole="member"
                      ring={1.5}
                      className="size-7 text-[10px]"
                    />
                    <span className="truncate">{r.reporterName}</span>
                  </button>
                ) : (
                  <span
                    className="flex items-center gap-2 text-tinta/65 italic"
                    title="Laporan sensitif: identitas pelapor hanya untuk admin provinsi"
                  >
                    <EyeOff className="hidden size-4 shrink-0 2xl:block" aria-hidden="true" />
                    {r.reporterName}
                  </span>
                )}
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
                  <span className="inline-flex w-16 justify-center rounded-full bg-malam/[0.06] py-1 text-xs text-tinta/70">
                    <span className="sr-only">Biasa</span>–
                  </span>
                )}
              </td>
              <td className="px-3 py-3 whitespace-nowrap">
                <span className="flex items-center gap-2">
                  <CalendarDays className="size-4 shrink-0 text-tinta/70" aria-hidden="true" />
                  <span className="leading-tight">
                    <span className="block text-tinta/85">
                      {r.createdAt.toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                    <span className="block text-xs text-tinta/70">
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
                <div className="flex justify-center gap-1" onClick={(e) => e.stopPropagation()}>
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
                      href={`/admin/reports/${r.code}`}
                      onClick={() => handOver("review", r.code)}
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
  );
}
