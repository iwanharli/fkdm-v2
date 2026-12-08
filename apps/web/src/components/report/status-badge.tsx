import { type ReportStatus, reportStatuses } from "@fkdm/shared";
import { CircleCheck, CircleX, Clock, EyeOff, Siren } from "lucide-react";
import { cn } from "@/lib/utils";

export const STATUS_LABEL: Record<ReportStatus, string> = {
  submitted: "Menunggu",
  accepted: "Diterima",
  rejected: "Ditolak",
};

/** Status filter options: everything, then each status. */
export const STATUS_FILTERS = [
  { label: "Semua", value: "" },
  ...reportStatuses.map((s) => ({ label: STATUS_LABEL[s], value: s })),
] as const;

// Status is never shown by colour alone: every badge has an icon and a label.
const STATUS = {
  submitted: {
    label: STATUS_LABEL.submitted,
    icon: Clock,
    className: "bg-emas/15 text-[#8a5a00] ring-emas/30",
  },
  accepted: {
    label: STATUS_LABEL.accepted,
    icon: CircleCheck,
    className: "bg-kelapa/12 text-[#1d6b4c] ring-kelapa/25",
  },
  rejected: {
    label: STATUS_LABEL.rejected,
    icon: CircleX,
    className: "bg-ondel/10 text-ondel-2 ring-ondel/20",
  },
} as const satisfies Record<ReportStatus, unknown>;

export function StatusBadge({ status, className }: { status: ReportStatus; className?: string }) {
  const s = STATUS[status];
  const Icon = s.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1",
        s.className,
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {s.label}
    </span>
  );
}

export function UrgentBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-ondel px-2 py-0.5 text-xs font-bold text-white">
      <Siren className="size-3" aria-hidden="true" />
      Mendesak
    </span>
  );
}

/** The reporter asked to stay unknown; only province admins and superadmins see who sent it. */
export function SensitiveBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-[#efe7ff] px-2 py-0.5 text-xs font-bold text-[#6a35c9]"
      title="Laporan sensitif: identitas pelapor hanya untuk admin provinsi"
    >
      <EyeOff className="size-3" aria-hidden="true" />
      Sensitif
    </span>
  );
}
