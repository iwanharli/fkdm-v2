"use client";

import { PERIODS, type PeriodDays } from "@/lib/periods";
import { cn } from "@/lib/utils";

/** Segmented period presets for a card title bar; one row that scrolls sideways if narrow. */
export function PeriodPicker({
  value,
  onChange,
}: {
  /** undefined = none selected (e.g. a custom date range is active). */
  value: PeriodDays | undefined;
  onChange: (days: PeriodDays) => void;
}) {
  return (
    <fieldset className="flex max-w-full min-w-0 gap-0.5 overflow-x-auto rounded-full bg-white p-1 ring-1 ring-malam/10 [scrollbar-width:none]">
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
              "shrink-0 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition",
              on ? "bg-malam text-white" : "text-tinta/65 hover:bg-malam/5 hover:text-malam",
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
