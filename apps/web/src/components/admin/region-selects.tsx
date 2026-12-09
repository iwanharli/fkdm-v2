"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronDown, MapPin } from "lucide-react";
import { useId } from "react";
import { Popover } from "@/components/ui/popover";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { shortRegion } from "@/lib/format";
import { effectiveRegion, regionAt, staffRegionScope } from "@/lib/region";
import { cn } from "@/lib/utils";
import { useStaff } from "./admin-shell";

// Code length per level: 31.74 (city), 31.74.02 (district), 31.74.02.1006 (village).
const LEVELS = [
  { length: 5, label: "Kota", all: "Semua kota", prefix: "" },
  { length: 8, label: "Kecamatan", all: "Semua kecamatan", prefix: "Kec. " },
  { length: 13, label: "Kelurahan", all: "Semua kelurahan", prefix: "Kel. " },
] as const;

const regionsOf = (parent: string) =>
  orpc.regions.children.queryOptions({ input: { parentCode: parent || "31" } });

/**
 * Region filter for the page top bar: one button naming the deepest chosen region, with the
 * city → district → village selects in its panel. `value` is the deepest chosen code ("" = all).
 * Levels inside the staff member's own region are fixed to it, so they can only narrow down
 * within what they may see.
 */
/** The region the top bar applies (inside the staff scope) and its short name. */
export function useRegionLabel(value: string) {
  const scope = staffRegionScope(useStaff());
  // The scope's own levels are locked; the chosen value can only go deeper.
  const code = effectiveRegion(value, scope);
  const parents = ["31", regionAt(code, 5), regionAt(code, 8)];
  const depth = LEVELS.findIndex((l) => l.length === code.length);
  // Same query as the panel's select for that level, so the name comes from the cache.
  const siblings = useQuery({
    ...regionsOf(parents[depth] ?? ""),
    enabled: depth >= 0,
    staleTime: Infinity,
  });
  const name = siblings.data?.find((r) => r.code === code)?.name;
  const label =
    depth < 0 ? "Semua wilayah" : name ? `${LEVELS[depth]?.prefix}${shortRegion(name)}` : "…";
  return { scope, code, parents, label };
}

export function RegionMenu({
  value,
  onChange,
  full = false,
}: {
  /** Fill the parent (a form field) instead of the top bar's fixed width. */
  full?: boolean;
  value: string;
  onChange: (code: string) => void;
}) {
  const { scope, code, parents, label } = useRegionLabel(value);

  return (
    <Popover
      label="Pilih wilayah"
      align="start"
      wide
      className="w-72 space-y-3 p-4"
      button={(open) => (
        <span
          title={label}
          className={cn(
            "flex w-full items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-malam shadow-sm ring-1 ring-malam/10 transition hover:ring-malam/25",
            !full && "sm:w-60",
            open && "ring-malam/30",
          )}
        >
          <MapPin className="size-4 shrink-0 text-ondel" aria-hidden="true" />
          <span className="flex-1 truncate text-left">{label}</span>
          <ChevronDown className="size-4 shrink-0 text-malam/60" aria-hidden="true" />
        </span>
      )}
    >
      {() => (
        <>
          {LEVELS.map((level, i) => (
            <Level
              key={level.length}
              label={level.label}
              all={level.all}
              parent={parents[i] ?? ""}
              value={regionAt(code, level.length)}
              locked={scope.length >= level.length}
              onChange={(next) => onChange(next || (i > 0 ? (parents[i] ?? "") : ""))}
            />
          ))}
          {code.length > scope.length && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="text-sm font-semibold text-ondel hover:underline"
            >
              Tampilkan semua wilayah
            </button>
          )}
        </>
      )}
    </Popover>
  );
}

function Level({
  label,
  all,
  parent,
  value,
  locked,
  onChange,
}: {
  label: string;
  all: string;
  parent: string;
  value: string;
  locked: boolean;
  onChange: (code: string) => void;
}) {
  const options = useQuery({ ...regionsOf(parent), enabled: !!parent, staleTime: Infinity });
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-tinta/70">
        {label}
      </label>
      <Select
        id={id}
        value={value}
        disabled={!parent || locked}
        onChange={(e) => onChange(e.target.value)}
        className="w-full"
      >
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
