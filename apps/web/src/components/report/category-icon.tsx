import {
  BookOpen,
  Building2,
  Factory,
  FileText,
  Flag,
  Flame,
  HeartPulse,
  Landmark,
  Leaf,
  type LucideIcon,
  Megaphone,
  MessageSquareWarning,
  Radar,
  ShieldAlert,
  Users,
  Vote,
  Wallet,
} from "lucide-react";

// Icon per field (bidang), matched on the start of its code: current taxonomy (IA-/LK-) and the
// v1 categories still on migrated reports (CAT001-…). The database icon column is not filled yet.
const ICONS: [prefix: string, icon: LucideIcon][] = [
  ["IA-KAM", ShieldAlert],
  ["IA-SOS", Users],
  ["IA-POL", Vote],
  ["IA-EKO", Wallet],
  ["IA-IDE", BookOpen],
  ["IA-BUD", Landmark],
  ["LK-EKBANG", Factory],
  ["LK-KESBANG", Flag],
  ["LK-KESRA", HeartPulse],
  ["LK-PEM", Building2],
  ["LK-MON", Radar],
  ["CAT001", ShieldAlert],
  ["CAT002", Users],
  ["CAT003", Megaphone],
  ["CAT004", Vote],
  ["CAT005", Wallet],
  ["CAT006", Flame],
  ["CAT007", Leaf],
  ["CAT008", MessageSquareWarning],
];

export const FALLBACK_COLOR = "#1c2f63";

/** Rounded square with the category's icon on a light wash of its colour. */
/** The icon of a category field (bidang), for drawing it at any size. */
export const iconForField = (field: string | null): LucideIcon =>
  (field && ICONS.find(([prefix]) => field.startsWith(prefix))?.[1]) || FileText;

export function CategoryIcon({
  field,
  color,
  size = "md",
}: {
  field: string | null;
  color: string | null;
  size?: "md" | "lg";
}) {
  const Icon = iconForField(field);
  const c = color ?? FALLBACK_COLOR;
  return (
    <span
      className={
        size === "lg"
          ? "flex size-14 shrink-0 items-center justify-center rounded-2xl"
          : "flex size-10 shrink-0 items-center justify-center rounded-xl"
      }
      style={{ background: `${c}1a`, color: c }}
      aria-hidden="true"
    >
      <Icon className={size === "lg" ? "size-7" : "size-5"} />
    </span>
  );
}
