import { cn } from "@/lib/utils";
import type { Format } from "./export-config";

const TYPE: Record<Format, { label: string; color: string; name: string }> = {
  xlsx: { label: "XLS", color: "#1d7a45", name: "Excel" },
  csv: { label: "CSV", color: "#0f7c8c", name: "CSV" },
  pdf: { label: "PDF", color: "#d62839", name: "PDF" },
};

/** A small file with a folded corner and a coloured type band, e.g. a red PDF. */
export function FileTypeIcon({ format, className }: { format: Format; className?: string }) {
  const t = TYPE[format];
  return (
    <svg viewBox="0 0 32 38" className={cn("h-9 w-auto", className)} role="img" aria-label={t.name}>
      <title>{t.name}</title>
      <path
        d="M4 1h17l10 10v24a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2z"
        fill="#fff"
        stroke="#d9d3c4"
      />
      <path d="M21 1v8a2 2 0 0 0 2 2h8" fill="#efe9dc" stroke="#d9d3c4" />
      <rect x="0" y="19" width="26" height="11" rx="2.5" fill={t.color} />
      <text
        x="13"
        y="27.4"
        textAnchor="middle"
        fontSize="8"
        fontWeight="800"
        fill="#fff"
        fontFamily="inherit"
        letterSpacing=".3"
      >
        {t.label}
      </text>
    </svg>
  );
}
