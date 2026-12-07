import { STATUS_FILTERS } from "@/components/report/status-badge";
import { shortRegion } from "@/lib/format";
import { PERIODS } from "@/lib/periods";

export const FILTER_KEYS = [
  "q",
  "status",
  "urgency",
  "category",
  "city",
  "district",
  "village",
  "days",
  "from",
  "to",
  "date",
  "wait",
  "reviewer",
  "att",
  "reporter",
] as const;

/** The keys the "Filter lainnya" panel sets, for its count badge. */
export const MORE_FILTER_KEYS = ["reporter", "wait", "reviewer", "att", "date"] as const;

export const WAIT_OPTIONS = [1, 3, 7] as const;

type Region = { code: string; name: string };

export const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/** One removable chip per active filter, each knowing which URL keys to clear. */
export function activeChips({
  get,
  categoryName,
  regionName,
  cities,
  districts,
  villages,
  reviewerName,
  reporterName,
}: {
  get: (k: string) => string;
  categoryName: (id: string) => string | undefined;
  regionName: (code: string, list?: Region[]) => string | undefined;
  cities?: Region[];
  districts?: Region[];
  villages?: Region[];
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
  if (get("city")) {
    const name = regionName(get("city"), cities);
    add("city", name ? shortRegion(name) : get("city"), { city: "", district: "", village: "" });
  }
  if (get("district"))
    add("district", `Kec. ${regionName(get("district"), districts) ?? get("district")}`, {
      district: "",
      village: "",
    });
  if (get("village"))
    add("village", `Kel. ${regionName(get("village"), villages) ?? get("village")}`, {
      village: "",
    });
  if (get("from") || get("to")) {
    const from = get("from") ? shortDate(get("from")) : "awal";
    const to = get("to") ? shortDate(get("to")) : "hari ini";
    add("range", `${from} – ${to}`, { from: "", to: "" });
  } else if (get("days")) {
    const period = PERIODS.find((p) => String(p.days) === get("days"));
    add("days", `${period?.label ?? `${get("days")} hari`} terakhir`, { days: "" });
  }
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
