"use client";

import { useQuery } from "@tanstack/react-query";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { shortRegion } from "@/lib/format";
import { useStaff } from "./admin-shell";

// Code length per level: 31.74 (city), 31.74.02 (district), 31.74.02.1006 (village).
const LEVELS = [
  { length: 5, label: "Kota", all: "Semua wilayah", width: "w-52" },
  { length: 8, label: "Kecamatan", all: "Semua kecamatan", width: "w-60" },
  { length: 13, label: "Kelurahan", all: "Semua kelurahan", width: "w-60" },
] as const;

/** The code of `code` at a level's length, or "" when `code` does not go that deep. */
const at = (code: string, length: number) => (code.length >= length ? code.slice(0, length) : "");

/**
 * City → district → village selects for the page top bar; `value` is the deepest chosen code
 * ("" = all). Levels inside the staff member's own region are fixed to it, so they can only
 * narrow down within what they may see. Widths are fixed and fit the longest names.
 */
export function RegionSelects({
  value,
  onChange,
}: {
  value: string;
  onChange: (code: string) => void;
}) {
  const me = useStaff();
  const scope = me.role !== "superadmin" ? (me.regionCode ?? "") : "";
  // The scope's own levels are locked; the chosen value can only go deeper.
  const code = scope && !value.startsWith(scope) ? scope : value || scope;
  const parents = ["31", at(code, 5), at(code, 8)];

  return (
    <>
      {LEVELS.map((level, i) => (
        <Level
          key={level.length}
          label={level.label}
          all={level.all}
          width={level.width}
          parent={parents[i] ?? ""}
          value={at(code, level.length)}
          locked={scope.length >= level.length}
          onChange={(next) => onChange(next || (i > 0 ? (parents[i] ?? "") : ""))}
        />
      ))}
    </>
  );
}

function Level({
  label,
  all,
  width,
  parent,
  value,
  locked,
  onChange,
}: {
  label: string;
  all: string;
  width: string;
  parent: string;
  value: string;
  locked: boolean;
  onChange: (code: string) => void;
}) {
  const options = useQuery({
    ...orpc.regions.children.queryOptions({ input: { parentCode: parent || "31" } }),
    enabled: !!parent,
    staleTime: Infinity,
  });
  return (
    <Select
      aria-label={label}
      value={value}
      disabled={!parent || locked}
      onChange={(e) => onChange(e.target.value)}
      className={`${width} rounded-xl py-2.5 shadow-sm`}
    >
      <option value="">{all}</option>
      {options.data?.map((r) => (
        <option key={r.code} value={r.code}>
          {shortRegion(r.name)}
        </option>
      ))}
    </Select>
  );
}
