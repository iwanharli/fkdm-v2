"use client";

import { useQuery } from "@tanstack/react-query";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { shortRegion } from "@/lib/format";

const LEVELS = [
  { label: "Kota/Kabupaten", all: "Seluruh Jakarta", length: 5 },
  { label: "Kecamatan", all: "Semua kecamatan", length: 8 },
  { label: "Kelurahan", all: "Semua kelurahan", length: 13 },
] as const;

/** City → district → village, each optional; `value` is the deepest chosen code or "". */
export function RegionPicker({
  value,
  onChange,
  idPrefix,
}: {
  value: string;
  onChange: (code: string) => void;
  idPrefix: string;
}) {
  const chosen = LEVELS.map((l) => (value.length >= l.length ? value.slice(0, l.length) : ""));
  const parents = ["31", chosen[0] ?? "", chosen[1] ?? ""];
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {LEVELS.map((level, i) => (
        <Level
          key={level.label}
          id={`${idPrefix}-${i}`}
          label={level.label}
          all={level.all}
          parent={parents[i] ?? ""}
          value={chosen[i] ?? ""}
          onChange={(code) => onChange(code || (i > 0 ? (parents[i] ?? "") : ""))}
        />
      ))}
    </div>
  );
}

function Level({
  id,
  label,
  all,
  parent,
  value,
  onChange,
}: {
  id: string;
  label: string;
  all: string;
  parent: string;
  value: string;
  onChange: (code: string) => void;
}) {
  const options = useQuery({
    ...orpc.regions.children.queryOptions({ input: { parentCode: parent || "31" } }),
    enabled: !!parent,
    staleTime: Number.POSITIVE_INFINITY,
  });
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-xs font-bold text-tinta/55">
        {label}
      </label>
      <Select id={id} value={value} disabled={!parent} onChange={(e) => onChange(e.target.value)}>
        <option value="">{all}</option>
        {options.data?.map((r) => (
          <option key={r.code} value={r.code}>
            {shortRegion(r.name)}
          </option>
        ))}
      </Select>
    </div>
  );
}
