"use client";

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import type { PeriodDays } from "@/lib/periods";
import { effectiveRegion, staffRegionScope } from "@/lib/region";
import { useStaff } from "./admin-shell";
import { PeriodMenu } from "./header-controls";
import { RegionSelects } from "./region-selects";

/**
 * The region and period chosen in the top bar. They apply to every report page (dashboard,
 * reports, map, analysis) and are kept while moving between them, for the browser session.
 */
type Filters = {
  /** Deepest chosen region code; "" = all (within the staff member's scope). */
  region: string;
  days: PeriodDays;
  /** Custom WIB date range; when either is set it replaces `days`. */
  from: string;
  to: string;
};

type GlobalFilters = Filters & {
  /** The region actually applied: the chosen one, kept inside the staff member's scope. */
  shownRegion: string;
  setRegion: (code: string) => void;
  setPeriod: (days: PeriodDays) => void;
  setRange: (from: string, to: string) => void;
  /** Ready-made API input for report queries. */
  query: { regionCode?: string; days: number | null; from?: string; to?: string };
};

const KEY = "fkdm.admin.filters";
const DEFAULTS: Filters = { region: "", days: 30, from: "", to: "" };

function load(): Filters {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Partial<Filters> | null;
    return { ...DEFAULTS, ...saved };
  } catch {
    return DEFAULTS;
  }
}

const Context = createContext<GlobalFilters | null>(null);

export function GlobalFiltersProvider({ children }: { children: ReactNode }) {
  const [filters, setFilters] = useState<Filters>(load);
  const scope = staffRegionScope(useStaff());
  useEffect(() => sessionStorage.setItem(KEY, JSON.stringify(filters)), [filters]);

  const value = useMemo<GlobalFilters>(() => {
    const ranged = !!filters.from || !!filters.to;
    // A saved choice outside the staff scope (e.g. from another session) falls back to it.
    const shownRegion = effectiveRegion(filters.region, scope);
    return {
      ...filters,
      shownRegion,
      setRegion: (region) => setFilters((f) => ({ ...f, region })),
      setPeriod: (days) => setFilters((f) => ({ ...f, days, from: "", to: "" })),
      setRange: (from, to) => setFilters((f) => ({ ...f, from, to })),
      query: {
        regionCode: shownRegion || undefined,
        days: ranged ? null : filters.days,
        from: filters.from || undefined,
        to: filters.to || undefined,
      },
    };
  }, [filters, scope]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useGlobalFilters(): GlobalFilters {
  const value = useContext(Context);
  if (!value) throw new Error("useGlobalFilters must be used inside GlobalFiltersProvider");
  return value;
}

/** Region and period controls for the page top bar, bound to the global filters. */
export function GlobalFilters() {
  const f = useGlobalFilters();
  return (
    <>
      <RegionSelects value={f.region} onChange={f.setRegion} />
      <PeriodMenu
        value={f.days}
        onChange={f.setPeriod}
        range={{ from: f.from, to: f.to }}
        onRangeChange={f.setRange}
      />
    </>
  );
}
