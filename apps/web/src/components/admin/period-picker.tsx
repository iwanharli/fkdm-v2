"use client";

import { PERIODS, type PeriodDays } from "@/lib/periods";
import { cn } from "@/lib/utils";

/**
 * Segmented period presets; one row that scrolls sideways on narrow screens.
 * `tone="navy"` is the compact variant for a navy card title bar.
 */
export function PeriodPicker({
  value,
  onChange,
  tone = "light",
}: {
  /** undefined = none selected (e.g. a custom date range is active). */
  value: PeriodDays | undefined;
  onChange: (days: PeriodDays) => void;
  tone?: "light" | "navy";
}) {
  const navy = tone === "navy";
  return (
    <fieldset
      className={cn(
        "flex max-w-full min-w-0 overflow-x-auto rounded-full p-1 [scrollbar-width:none]",
        navy ? "gap-0.5 bg-white/10" : "-mx-1 gap-1 bg-white ring-1 ring-malam/10",
      )}
    >
      <legend className="sr-only">Periode</legend>
      {PERIODS.map((p) => {
        const on = value === p.days;
        return (
          <button
            key={p.label}
            type="button"
            onClick={() => onChange(p.days)}
            aria-pressed={on}
            className={cn(
              "shrink-0 rounded-full font-semibold whitespace-nowrap transition",
              navy ? "px-3 py-1 text-xs" : "px-3.5 py-1.5 text-sm",
              on && (navy ? "bg-emas text-malam" : "bg-malam text-white"),
              !on &&
                (navy
                  ? "text-white/75 hover:text-white"
                  : "text-tinta/65 hover:bg-malam/5 hover:text-malam"),
            )}
          >
            {p.label}
          </button>
        );
      })}
    </fieldset>
  );
}

/** The same presets as <option>s, for a <select> whose value is the number of days ("" = all time). */
export function PeriodOptions() {
  return PERIODS.map((p) => (
    <option key={p.label} value={p.days ?? ""}>
      {p.days === null ? "Semua waktu" : p.label}
    </option>
  ));
}
