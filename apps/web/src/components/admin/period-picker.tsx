"use client";

import { PERIODS, type PeriodDays } from "@/lib/periods";
import { cn } from "@/lib/utils";

/** Segmented period presets; one row that scrolls sideways on narrow screens. */
export function PeriodPicker({
  value,
  onChange,
}: {
  value: PeriodDays;
  onChange: (days: PeriodDays) => void;
}) {
  return (
    <fieldset className="-mx-1 flex max-w-full min-w-0 gap-1 overflow-x-auto rounded-full bg-white p-1 ring-1 ring-malam/10 [scrollbar-width:none]">
      <legend className="sr-only">Periode</legend>
      {PERIODS.map((p) => (
        <button
          key={p.label}
          type="button"
          onClick={() => onChange(p.days)}
          aria-pressed={value === p.days}
          className={cn(
            "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap transition",
            value === p.days
              ? "bg-malam text-white"
              : "text-tinta/65 hover:bg-malam/5 hover:text-malam",
          )}
        >
          {p.label}
        </button>
      ))}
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
