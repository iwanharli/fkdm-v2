import { STATUS_FILTERS } from "@/components/report/status-badge";

/** Page filters kept in the report list URL (region and period are global, not here). */
export const FILTER_KEYS = [
  "q",
  "status",
  "urgency",
  "category",
  "date",
  "wait",
  "reviewer",
  "att",
  "reporter",
] as const;

/** The keys the "Filter lainnya" panel sets, for its count badge. */
export const MORE_FILTER_KEYS = ["reporter", "wait", "reviewer", "att", "date"] as const;

export const WAIT_OPTIONS = [1, 3, 7] as const;

/**
 * One removable chip per active page filter, each knowing which URL keys to clear. Region and
 * period are global and shown in the top bar, so they have no chip here.
 */
export function activeChips({
  get,
  categoryName,
  reviewerName,
  reporterName,
}: {
  get: (k: string) => string;
  categoryName: (id: string) => string | undefined;
  reviewerName: (id: string) => string | undefined;
  /** Name of the filtered reporter, when the list has loaded. */
  reporterName?: string;
}) {
  const chips: { key: string; label: string; clear: Record<string, string> }[] = [];
  const add = (key: string, label: string, clear: Record<string, string>) =>
    chips.push({ key, label, clear });

  if (get("q")) add("q", `Kata kunci: “${get("q")}”`, { q: "" });
  const status = STATUS_FILTERS.find((t) => t.value && t.value === get("status"));
  if (status) add("status", `Status: ${status.label}`, { status: "" });
  if (get("urgency") === "high") add("urgency", "Mendesak", { urgency: "" });
  if (get("category"))
    add("category", `Kategori: ${categoryName(get("category")) ?? "…"}`, { category: "" });
  if (get("reporter")) add("reporter", `Pelapor: ${reporterName ?? "…"}`, { reporter: "" });
  if (get("wait")) add("wait", `Menunggu > ${get("wait")} hari`, { wait: "" });
  if (get("reviewer"))
    add(
      "reviewer",
      `Ditinjau: ${get("reviewer") === "me" ? "saya" : (reviewerName(get("reviewer")) ?? "…")}`,
      { reviewer: "" },
    );
  if (get("att"))
    add("att", get("att") === "with" ? "Ada lampiran" : "Tanpa lampiran", { att: "" });
  if (get("date") === "occurred") add("date", "Menurut tanggal kejadian", { date: "" });
  return chips;
}

/** Region and period keys older links put in the URL; they are moved into the global filters. */
export const LEGACY_GLOBAL_KEYS = ["city", "district", "village", "days", "from", "to"] as const;

/** Region and period an older link carries, or null when it carries none. */
export function legacyGlobals(get: (k: string) => string) {
  if (!LEGACY_GLOBAL_KEYS.some((k) => get(k))) return null;
  const ranged = !!get("from") || !!get("to");
  return {
    region: get("village") || get("district") || get("city"),
    range: ranged ? { from: get("from"), to: get("to") } : null,
    days: !ranged && get("days") ? Number(get("days")) : null,
  };
}
