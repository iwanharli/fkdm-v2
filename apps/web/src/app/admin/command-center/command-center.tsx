"use client";

import {
  ALERTNESS_PARTS,
  alertness,
  type Dashboard,
  type RegionShape,
  type ReportListItem,
} from "@fkdm/shared";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import {
  ArrowDownRight,
  ArrowUpRight,
  Box,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleGauge,
  Expand,
  Flag,
  Info,
  Landmark,
  LocateFixed,
  LogOut,
  MapPin,
  Maximize,
  Minimize,
  Minus,
  Navigation2,
  PieChart,
  Plus,
  Radio,
  ShieldCheck,
  Shrink,
  Siren,
  Trophy,
  Volume2,
  VolumeX,
  Waypoints,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { type ReactNode, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useStaff } from "@/components/admin/admin-shell";
import { GlobalFilters, useGlobalFilters } from "@/components/admin/global-filters";
import { FkdmLogo } from "@/components/landing/logo";
import { STATUS_FILTERS } from "@/components/report/status-badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { ago, nf, shortRegion } from "@/lib/format";
import { useReviewRules } from "@/lib/rules";
import { readStored, writeStored } from "@/lib/stored-state";
import { cn } from "@/lib/utils";
import { CommandDetail, type DetailKey } from "./cc-details";
import {
  Chip,
  Donut,
  ExpandContext,
  Figure,
  Gauge,
  GLASS,
  LEVEL_STYLE,
  Lines,
  Panel,
  WELL,
} from "./cc-ui";
import { IssuePanel } from "./issue-panel";
import type { MapRef } from "./map-canvas";

const MapCanvas = dynamic(() => import("./map-canvas"), { ssr: false });
/** Same switch as the map itself: with a token the map is 3D and can turn. */
const MAPBOX = !!process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

/** How often everything on screen is fetched again. */
const LIVE_MS = 15_000;
/** How long a report that arrived while the page was open stays marked as new. */
const FRESH_MS = 120_000;
const ACTORS = ["admin", "superadmin"];
const live = { refetchInterval: LIVE_MS, refetchIntervalInBackground: true } as const;

const JAKARTA = { code: "31", name: "DKI Jakarta" };
type Crumb = { code: string; name: string; shape?: RegionShape };
const parentOf = (code: string) =>
  code.length === 5 ? "31" : code.slice(0, code.length === 8 ? 5 : 8);
const LEVEL_NAME: Record<string, string> = {
  kota: "Kota",
  kecamatan: "Kecamatan",
  kelurahan: "Kelurahan",
};

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

function useMedia(query: string, initial: boolean) {
  const [match, setMatch] = useState(initial);
  useEffect(() => {
    const q = window.matchMedia(query);
    const update = () => setMatch(q.matches);
    update();
    q.addEventListener("change", update);
    return () => q.removeEventListener("change", update);
  }, [query]);
  return match;
}

/** Two short rising tones for an urgent report (only after the person turned sound on). */
function chime() {
  try {
    const ctx = new AudioContext();
    [660, 880].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = hz;
      const at = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.17);
    });
  } catch {
    // No audio (e.g. blocked by the browser): the on-screen alert is enough.
  }
}

/**
 * Live command center. The 3D map of reports fills the screen; beside it: the alertness index,
 * the busiest regions and incoming reports (left), urgent reports and a summary of statuses,
 * review performance and fields (right). Everything refreshes every 15 seconds; reports that
 * arrive while it is open ripple on the map, and urgent ones raise an alert.
 */
export function CommandCenter() {
  const filters = useGlobalFilters();
  const me = useStaff();
  const rules = useReviewRules();
  // Same breakpoints as the .command-center layout variables in globals.css.
  const wide = useMedia("(min-width: 1024px)", true);
  const now = useNow();

  // Region trail: Jakarta › Kota › Kecamatan › Kelurahan.
  const region = filters.shownRegion;
  const levels = [5, 8, 13].filter((l) => region.length >= l).map((l) => region.slice(0, l));
  const ancestorShapes = useQueries({
    queries: levels.map((code) => ({
      ...orpc.regions.shapes.queryOptions({ input: { parentCode: parentOf(code) } }),
      staleTime: Number.POSITIVE_INFINITY,
    })),
  });
  const trail: Crumb[] = [
    JAKARTA,
    ...levels.map((code, i) => {
      const shape = ancestorShapes[i]?.data?.find((s) => s.code === code);
      return { code, name: shape?.name ?? code, shape };
    }),
  ];
  const current = trail[trail.length - 1] ?? JAKARTA;
  const isVillage = current.code.split(".").length === 4;
  const shapesParent = isVillage ? (trail[trail.length - 2]?.code ?? "31") : current.code;

  const [status, setStatus] = useState("");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [openCode, setOpenCode] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ lng: number; lat: number; key: number } | null>(null);
  const [layers, setLayers] = useState({ regions: true, points: true, tilt: true });
  const [recenter, setRecenter] = useState(0);
  const [detail, setDetail] = useState<DetailKey | null>(null);
  const [mapRef, setMapRef] = useState<MapRef | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  // The left cards take the heights of the right cards beside them (alertness = urgent spotlight,
  // top regions = summary), so the two columns line up row by row.
  const rightColumn = useRef<HTMLElement>(null);
  const [rightHeights, setRightHeights] = useState<number[]>([]);
  useEffect(() => {
    const cards = [...(rightColumn.current?.children ?? [])] as HTMLElement[];
    if (!cards.length) return;
    const measure = () => setRightHeights(cards.map((c) => c.offsetHeight));
    const observer = new ResizeObserver(measure);
    for (const c of cards) observer.observe(c);
    return () => observer.disconnect();
  }, []);

  const shapes = useQuery({
    ...orpc.regions.shapes.queryOptions({ input: { parentCode: shapesParent } }),
    staleTime: Number.POSITIVE_INFINITY,
    placeholderData: keepPreviousData,
  });
  // DKI Jakarta's outline, for the veil over everything outside it.
  const province = useQuery({
    ...orpc.regions.shape.queryOptions({ input: { code: "31" } }),
    staleTime: Number.POSITIVE_INFINITY,
  });
  const points = useQuery({
    ...orpc.admin.mapPoints.queryOptions({
      input: {
        days: filters.query.days,
        from: filters.query.from,
        to: filters.query.to,
        status: (status || undefined) as "submitted" | "accepted" | "rejected" | undefined,
        urgency: urgentOnly ? "high" : undefined,
        regionCode: current.code === "31" ? undefined : current.code,
      },
    }),
    placeholderData: keepPreviousData,
    ...live,
  });
  const dash = useQuery({
    ...orpc.admin.dashboard.queryOptions({ input: filters.query }),
    placeholderData: keepPreviousData,
    ...live,
  });
  const feed = useQuery({
    ...orpc.admin.reports.list.queryOptions({
      input: { ...filters.query, sort: "createdAt", desc: true, page: 1, pageSize: 10 },
    }),
    placeholderData: keepPreviousData,
    ...live,
  });
  const urgentWaiting = useQuery({
    ...orpc.admin.reports.list.queryOptions({
      input: {
        ...filters.query,
        status: "submitted",
        urgency: "high",
        sort: "createdAt",
        desc: false,
        page: 1,
        pageSize: 10,
      },
    }),
    placeholderData: keepPreviousData,
    ...live,
  });
  // Urgent reports of the region the top-regions slider is showing (or the whole area).
  const spotlight = useQuery({
    ...orpc.admin.reports.list.queryOptions({
      input: {
        ...filters.query,
        regionCode: highlight ?? filters.query.regionCode,
        urgency: "high",
        sort: "createdAt",
        desc: true,
        page: 1,
        pageSize: 10,
      },
    }),
    staleTime: 30_000,
    ...live,
  });
  const perf = useQuery({
    ...orpc.admin.performance.queryOptions({ input: filters.query }),
    placeholderData: keepPreviousData,
    ...live,
  });
  const queue = useQuery({
    ...orpc.admin.queue.queryOptions(),
    enabled: ACTORS.includes(me.role),
    ...live,
  });
  const early = useQuery({
    ...orpc.admin.earlyWarning.queryOptions(),
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
  });

  const index = useMemo(() => {
    const t = dash.data?.totals;
    if (!t || !early.data) return null;
    const signals = early.data.signals;
    return alertness({
      urgentPending: t.urgentPending,
      waiting: queue.data ? queue.data.counts.urgent + queue.data.counts.normal : t.submitted,
      late: queue.data?.counts.late ?? 0,
      spikes: signals.filter((s) => s.level === "lonjakan").length,
      rises: signals.filter((s) => s.level === "naik").length,
      total: t.total,
      previousTotal: dash.data?.previous?.total ?? null,
    });
  }, [dash.data, early.data, queue.data]);

  // New arrivals: anything in the feed that was not there on the first load.
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Map<string, number>>(new Map());
  const [alert, setAlert] = useState<ReportListItem | null>(null);
  const [sound, setSound] = useState(() => readStored("command-center-sound", false));
  const [stripOpen, setStripOpen] = useState(() => readStored("command-center-strip", true));
  // Map focus: every card slides away and the map frames the area in the whole screen.
  const [focusMap, setFocusMap] = useState(false);
  const toggleStrip = (open: boolean) => {
    setStripOpen(open);
    writeStored("command-center-strip", open);
  };
  useEffect(() => {
    const items = feed.data?.items;
    if (!items) return;
    if (!seen.current) {
      seen.current = new Set(items.map((r) => r.code));
      return;
    }
    const arrived = items.filter((r) => !seen.current?.has(r.code));
    if (!arrived.length) return;
    for (const r of arrived) seen.current.add(r.code);
    setFresh((f) => new Map([...f, ...arrived.map((r) => [r.code, Date.now()] as const)]));
    const urgent = arrived.find((r) => r.urgency === "high");
    if (urgent) {
      setAlert(urgent);
      if (sound) chime();
    }
  }, [feed.data, sound]);
  // A different region or period is a different feed, not new arrivals.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset when the filters change
  useEffect(() => {
    seen.current = null;
    setFresh(new Map());
  }, [filters.query.regionCode, filters.query.days, filters.query.from, filters.query.to]);
  const freshCodes = useMemo(
    () => new Set([...fresh].filter(([, at]) => now - at < FRESH_MS).map(([code]) => code)),
    [fresh, now],
  );
  useEffect(() => {
    if (!alert) return;
    const t = setTimeout(() => setAlert(null), 12_000);
    return () => clearTimeout(t);
  }, [alert]);

  function openReport(code: string) {
    setOpenCode(code);
    const p = points.data?.find((x) => x.code === code);
    if (p) setFocus({ lng: p.lng, lat: p.lat, key: Date.now() });
  }
  function pickRegion(code: string) {
    setOpenCode(null);
    filters.setRegion(code);
  }

  const sources = [points, dash, feed];
  const offline = sources.some((q) => q.isError);
  const updatedAt = Math.max(...sources.map((q) => q.dataUpdatedAt));
  const syncing = sources.some((q) => q.isFetching);
  // Keep in step with the panel sizes below (--cc-left, --cc-right, --cc-bottom).
  // The open part of the map between the panels (keep in step with --cc-left/right/bottom).
  const xl2 = useMedia("(min-width: 1536px)", true);
  const padding = focusMap
    ? { top: 80, right: 80, bottom: 40, left: 80 }
    : wide
      ? {
          top: 110,
          right: (xl2 ? 420 : 380) + 70,
          bottom: stripOpen ? 134 : 70,
          left: (xl2 ? 368 : 336) + 70,
        }
      : { top: 130, right: 20, bottom: 110, left: 20 };
  const scopeName = dash.data ? shortRegion(dash.data.scope.name) : "Jakarta";

  const ticker: TickerItem[] = [];
  for (const r of urgentWaiting.data?.items ?? [])
    ticker.push({
      id: r.code,
      tone: "bg-ondel",
      text: `Mendesak: ${r.title} (${shortRegion(r.districtName ?? r.regionName)})`,
      onClick: () => openReport(r.code),
    });
  for (const s of early.data?.signals ?? [])
    ticker.push({
      id: `${s.districtCode}-${s.fieldName}`,
      tone: s.level === "lonjakan" ? "bg-[#f97316]" : "bg-emas",
      text: `${s.level === "lonjakan" ? "Lonjakan" : "Kenaikan"} ${s.fieldName} di ${shortRegion(s.districtName)}`,
      onClick: () => pickRegion(s.districtCode),
    });
  const latest = feed.data?.items[0];
  if (!ticker.length && latest)
    ticker.push({
      id: latest.code,
      tone: "bg-kelapa",
      text: `Terbaru: ${latest.title}`,
      onClick: () => openReport(latest.code),
    });

  return (
    <ExpandContext.Provider value={(key) => setDetail(key as DetailKey)}>
      <div
        className={cn(
          "command-center fixed inset-0 overflow-hidden bg-krem text-tinta",
          !stripOpen && "cc-strip-hidden",
          focusMap && "cc-focus",
        )}
      >
        <h1 className="sr-only">Command Center FKDM Jakarta</h1>
        <div className="absolute inset-0">
          <MapCanvas
            shapes={shapes.data ?? []}
            selectedCode={isVillage ? current.code : null}
            points={points.data ?? []}
            activeCode={openCode}
            fitTo={current.shape ?? null}
            padding={padding}
            focus={focus}
            fresh={freshCodes}
            layers={layers}
            recenter={recenter}
            onMap={setMapRef}
            highlightCode={highlight}
            jakarta={province.data ? [province.data] : undefined}
            onRegionClick={(shape) => pickRegion(shape.code)}
            onPointClick={openReport}
          />
        </div>
        {/* Fades at the edges so the panels read over any part of the map. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-krem/80 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-krem/70 to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-krem/60 to-transparent max-lg:hidden" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-1/4 bg-gradient-to-l from-krem/60 to-transparent max-lg:hidden" />

        {/* ------------------------------------------------ top bar */}
        <header
          className={cn(
            GLASS,
            "cc-bar absolute inset-x-0 top-0 z-20 flex h-14 items-center gap-4 rounded-none px-4",
          )}
        >
          <Link href="/admin" className="flex items-center gap-3" aria-label="Kembali ke dasbor">
            <span className="grid size-9 place-items-center rounded-lg bg-[#0b1736] ring-1 ring-emas/40">
              <FkdmLogo className="h-6" />
            </span>
            <span className="leading-tight">
              <span className="block text-[15px] font-extrabold tracking-[0.18em] text-malam">
                FKDM <span className="text-[#d62839] dark:text-emas">JAKARTA</span>
              </span>
              <span className="block text-xs leading-tight font-bold tracking-[0.2em] text-[#8a5a00]">
                COMMAND CENTER
              </span>
            </span>
          </Link>
          <div className="cc-filters hidden shrink-0 lg:block">
            <GlobalFilters />
          </div>
          <Ticker items={ticker} />
          <div className="ml-auto flex items-center gap-2">
            <LiveBadge offline={offline} syncing={syncing} updatedAt={updatedAt} />
            <WibClock now={now} />
            <span className="hidden h-6 w-px bg-malam/10 sm:block" />
            <IconToggle
              label={sound ? "Matikan suara peringatan" : "Nyalakan suara peringatan mendesak"}
              pressed={sound}
              onClick={() => {
                const next = !sound;
                setSound(next);
                writeStored("command-center-sound", next);
                if (next) chime();
              }}
            >
              {sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
            </IconToggle>
            <FullscreenButton />
            <ThemeToggle />
            <Link
              href="/admin"
              aria-label="Keluar dari Command Center"
              title="Keluar dari Command Center"
              className="grid size-9 place-items-center rounded-lg text-malam ring-1 ring-malam/15 transition hover:bg-malam/5"
            >
              <LogOut className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </header>

        {/* ------------------------------------------------ over the map: one compact row */}
        <div className="cc-center pointer-events-none absolute top-[68px] right-3 left-3 z-10 flex flex-wrap items-center justify-center gap-1.5 max-lg:top-[68px] [&>*]:pointer-events-auto">
          <nav
            aria-label="Wilayah"
            className={cn(GLASS, "flex h-8 items-center gap-0.5 rounded-lg px-1")}
          >
            {trail.map((c, i) => {
              const last = i === trail.length - 1;
              const Icon = i === 0 ? Landmark : Building2;
              return (
                <span key={c.code} className="flex items-center gap-0.5">
                  {i > 0 && <ChevronRight className="size-3 text-tinta/70" aria-hidden="true" />}
                  <button
                    type="button"
                    disabled={last}
                    onClick={() => pickRegion(i === 0 ? "" : c.code)}
                    className={cn(
                      "inline-flex h-6 items-center gap-1 rounded-md px-2 text-xs font-bold transition",
                      last ? "bg-malam text-white" : "text-malam hover:bg-malam/5",
                    )}
                  >
                    <Icon className="size-3" aria-hidden="true" /> {shortRegion(c.name)}
                  </button>
                </span>
              );
            })}
          </nav>
          <Select
            aria-label="Status di peta"
            className={cn(
              GLASS,
              "h-8 w-auto rounded-lg border-0 py-0 pr-8 pl-2.5 text-xs font-semibold",
            )}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            {STATUS_FILTERS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.value ? s.label : "Semua status"}
              </option>
            ))}
          </Select>
          <button
            type="button"
            aria-pressed={urgentOnly}
            onClick={() => setUrgentOnly((u) => !u)}
            className={cn(
              "inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-bold ring-1 transition",
              urgentOnly
                ? "bg-ondel text-white shadow-lg ring-ondel"
                : cn(GLASS, "rounded-lg text-malam hover:text-ondel"),
            )}
          >
            <Siren className="size-3.5" aria-hidden="true" /> Mendesak
          </button>
        </div>

        <MapControls
          map={mapRef}
          tilt={layers.tilt}
          onTilt={() => setLayers((l) => ({ ...l, tilt: !l.tilt }))}
          onRecenter={() => setRecenter((n) => n + 1)}
          focus={focusMap}
          onFocus={() => {
            setFocusMap((f) => !f);
            // Re-frame once the new padding is in place (same render as the toggle).
            setRecenter((n) => n + 1);
          }}
        />

        {/* Map layers */}
        <div
          className={cn(
            GLASS,
            "cc-layers absolute top-[68px] z-10 hidden flex-col gap-0.5 rounded-xl p-1 lg:flex",
          )}
          role="toolbar"
          aria-label="Lapisan peta"
          aria-orientation="vertical"
        >
          <LayerButton
            label="Batas wilayah"
            on={layers.regions}
            onClick={() => setLayers((l) => ({ ...l, regions: !l.regions }))}
          >
            <Waypoints className="size-4" />
          </LayerButton>
          <LayerButton
            label="Titik laporan"
            on={layers.points}
            onClick={() => setLayers((l) => ({ ...l, points: !l.points }))}
          >
            <MapPin className="size-4" />
          </LayerButton>
        </div>

        {/* Urgent arrival: one compact line at the top centre of the open map */}
        <div className="cc-center pointer-events-none absolute top-[112px] right-3 left-3 z-30 flex justify-center">
          <AnimatePresence>
            {alert && (
              <motion.div
                key={alert.code}
                initial={{ opacity: 0, y: -10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                className="pointer-events-auto relative flex h-10 max-w-[34rem] items-center overflow-hidden rounded-full bg-ondel/95 pr-1 text-white shadow-[0_14px_36px_-10px_rgba(214,40,57,0.75)] ring-1 ring-white/20 backdrop-blur"
              >
                <button
                  type="button"
                  onClick={() => {
                    openReport(alert.code);
                    setAlert(null);
                  }}
                  className="flex h-full min-w-0 items-center gap-2.5 pr-2 pl-3.5 text-left"
                  title="Lihat di peta"
                >
                  <span className="relative flex size-2.5 shrink-0">
                    <span className="absolute inset-0 animate-ping rounded-full bg-white opacity-70" />
                    <span className="relative size-2.5 rounded-full bg-white" />
                  </span>
                  <span className="shrink-0 text-xs font-extrabold tracking-[0.16em]">
                    MENDESAK
                  </span>
                  <span className="h-4 w-px shrink-0 bg-white/30" />
                  <span className="min-w-0 truncate text-sm font-bold">{alert.title}</span>
                  <span className="shrink-0 text-xs text-white/80">
                    {shortRegion(alert.districtName ?? alert.regionName)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setAlert(null)}
                  aria-label="Tutup peringatan"
                  className="grid size-8 shrink-0 place-items-center rounded-full text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  <X className="size-4" />
                </button>
                {/* Time left before it goes. */}
                <motion.span
                  className="absolute bottom-0 left-0 h-0.5 bg-white/60"
                  initial={{ width: "100%" }}
                  animate={{ width: "0%" }}
                  transition={{ duration: 12, ease: "linear" }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ------------------------------------------------ left column */}
        <aside
          aria-label="Kewaspadaan"
          className="cc-col cc-left pointer-events-none absolute top-[68px] left-3 z-10 hidden flex-col gap-2.5 overflow-hidden lg:flex [&>section]:pointer-events-auto [&>section]:shrink-0 [&>section:last-child]:shrink"
        >
          <AlertnessPanel index={index} dash={dash.data} height={rightHeights[0]} />
          <RankingPanel
            rows={perf.data?.rows}
            level={perf.data?.level}
            onPick={pickRegion}
            onFocus={setHighlight}
            height={rightHeights[1]}
            query={filters.query}
          />
        </aside>

        {/* ------------------------------------------------ right column */}
        <aside
          ref={rightColumn}
          aria-label="Sorotan"
          className={cn(
            "cc-col cc-right pointer-events-none absolute top-[68px] right-3 z-10 hidden flex-col gap-2.5 overflow-hidden lg:flex [&>section]:pointer-events-auto [&>section]:shrink-0 [&>section:last-child]:shrink transition-[opacity,translate] duration-300",
            openCode && "translate-x-4 opacity-0 [&>section]:pointer-events-none",
          )}
        >
          <SpotlightPanel
            items={spotlight.data?.items}
            total={spotlight.data?.total}
            regionName={
              highlight
                ? shortRegion(perf.data?.rows.find((x) => x.code === highlight)?.name ?? "")
                : undefined
            }
            onPick={openReport}
          />
          <SummaryPanel dash={dash.data} queue={queue.data?.counts} sla={rules?.sla} />
        </aside>

        {/* ------------------------------------------------ live strip of incoming reports */}
        <AnimatePresence initial={false}>
          {focusMap ? null : stripOpen ? (
            <LiveStrip
              key="strip"
              items={feed.data?.items}
              total={feed.data?.total}
              fresh={freshCodes}
              activeCode={openCode}
              onPick={openReport}
              onHide={() => toggleStrip(false)}
            />
          ) : (
            <StripToggle
              key="pill"
              total={feed.data?.total}
              fresh={freshCodes.size}
              onShow={() => toggleStrip(true)}
            />
          )}
        </AnimatePresence>

        {/* Narrow screens: the figures along the bottom */}
        <div className="absolute inset-x-3 bottom-3 z-10 lg:hidden">
          <MobileStrip dash={dash.data} score={index?.score} />
        </div>

        <AnimatePresence>
          {openCode && <IssuePanel code={openCode} onClose={() => setOpenCode(null)} />}
        </AnimatePresence>

        <AnimatePresence>
          {detail && (
            <CommandDetail
              detail={detail}
              onClose={() => setDetail(null)}
              query={filters.query}
              scope={scopeName}
              index={index}
              dash={dash.data}
              perf={perf.data?.rows}
              perfLevel={perf.data?.level}
              signals={early.data?.signals}
              queue={queue.data?.counts}
              sla={rules?.sla}
              onReport={openReport}
              onRegion={pickRegion}
            />
          )}
        </AnimatePresence>
      </div>
    </ExpandContext.Provider>
  );
}

/* ================================================================ top bar */

type TickerItem = { id: string; tone: string; text: string; onClick: () => void };

function Ticker({ items }: { items: TickerItem[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (items.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % items.length), 6000);
    return () => clearInterval(t);
  }, [items.length]);
  const at = items.length ? i % items.length : 0;
  const item = items[at];
  return (
    <div className="hidden h-9 min-w-0 flex-1 items-center gap-3 rounded-lg bg-malam/[0.03] px-3 ring-1 ring-malam/10 min-[1600px]:flex">
      <span className="flex shrink-0 items-center gap-1.5 text-xs font-extrabold tracking-[0.16em] text-ondel">
        <Flag className="size-3.5" aria-hidden="true" /> ISU TERKINI
      </span>
      <span className="h-5 w-px bg-malam/10" />
      <div className="relative h-6 min-w-0 flex-1 overflow-hidden" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {item ? (
            <motion.button
              type="button"
              key={item.id}
              onClick={item.onClick}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0 flex items-center gap-2 text-left text-sm font-bold text-malam hover:text-ondel"
            >
              <span className={cn("size-2 shrink-0 rounded-full", item.tone)} />
              <span className="truncate">{item.text}</span>
            </motion.button>
          ) : (
            <span className="absolute inset-0 flex items-center text-sm text-tinta/70">
              Tidak ada isu menonjol.
            </span>
          )}
        </AnimatePresence>
      </div>
      {items.length > 1 && (
        <span className="flex shrink-0 gap-1" aria-hidden="true">
          {items.slice(0, 8).map((it, n) => (
            <span
              key={it.id}
              className={cn(
                "h-1.5 rounded-full transition-all",
                n === at ? "w-5 bg-[#1d4fd7]" : "w-1.5 bg-malam/20",
              )}
            />
          ))}
        </span>
      )}
    </div>
  );
}

function LiveBadge({
  offline,
  syncing,
  updatedAt,
}: {
  offline: boolean;
  syncing: boolean;
  updatedAt: number;
}) {
  const last = updatedAt
    ? `Diperbarui ${new Date(updatedAt).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta" })} WIB, otomatis tiap 15 detik`
    : "Memuat data";
  return (
    <span
      role="status"
      title={offline ? "Koneksi terputus, mencoba lagi" : last}
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-extrabold tracking-[0.18em] ring-1",
        offline
          ? "bg-ondel/10 text-ondel ring-ondel/30"
          : "bg-kelapa/10 text-[#1d6b4c] ring-kelapa/25",
      )}
    >
      <span className="relative flex size-2">
        {!offline && (
          <span
            className={cn(
              "absolute inset-0 rounded-full bg-kelapa opacity-60",
              syncing ? "animate-ping" : "animate-pulse",
            )}
          />
        )}
        <span className={cn("relative size-2 rounded-full", offline ? "bg-ondel" : "bg-kelapa")} />
      </span>
      {offline ? "TERPUTUS" : "LIVE"}
    </span>
  );
}

const CLOCK = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  weekday: "short",
  day: "numeric",
  month: "short",
});

function WibClock({ now }: { now: number }) {
  const p = Object.fromEntries(CLOCK.formatToParts(now).map((x) => [x.type, x.value]));
  return (
    <span className="hidden h-9 items-center gap-2.5 rounded-lg px-3 ring-1 ring-malam/10 md:flex">
      <span className="text-xs font-semibold text-tinta/70">
        {p.weekday}, {p.day} {p.month}
      </span>
      <span className="font-mono text-base font-bold text-malam tabular-nums">
        {p.hour}:{p.minute}
        <span className="text-tinta/70">:{p.second}</span>
      </span>
      <span className="text-xs font-extrabold tracking-wider text-[#8a5a00]">WIB</span>
    </span>
  );
}

function IconToggle({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "grid size-9 place-items-center rounded-lg ring-1 transition",
        pressed ? "bg-malam text-white ring-malam" : "text-malam ring-malam/15 hover:bg-malam/5",
      )}
    >
      {children}
    </button>
  );
}

function LayerButton({
  label,
  on,
  onClick,
  children,
}: {
  label: string;
  on?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "grid size-8 place-items-center rounded-lg transition",
        on === undefined
          ? "text-malam hover:bg-malam/5"
          : on
            ? "bg-malam text-white shadow"
            : "text-tinta/70 hover:bg-malam/5",
      )}
    >
      {children}
    </button>
  );
}

/** Zoom and compass, in the command center's own style (the map's built-in controls are off). */
function MapControls({
  map,
  tilt,
  onTilt,
  onRecenter,
  focus,
  onFocus,
}: {
  map: MapRef | null;
  tilt: boolean;
  onTilt: () => void;
  onRecenter: () => void;
  focus: boolean;
  onFocus: () => void;
}) {
  const [bearing, setBearing] = useState(0);
  useEffect(() => {
    if (!map) return;
    const m = map.getMap();
    const update = () => setBearing(m.getBearing());
    update();
    m.on("rotate", update);
    return () => {
      m.off("rotate", update);
    };
  }, [map]);
  const button =
    "grid size-8 place-items-center rounded-lg text-malam transition hover:bg-malam/[0.06] active:scale-95 disabled:opacity-40";
  return (
    <div
      className={cn(
        GLASS,
        "cc-zoom absolute top-[68px] left-3 z-10 flex flex-col gap-0.5 rounded-xl p-1 max-lg:top-[112px]",
      )}
      role="toolbar"
      aria-label="Kontrol peta"
      aria-orientation="vertical"
    >
      <button
        type="button"
        className={button}
        disabled={!map}
        onClick={() => map?.zoomIn({ duration: 300 })}
        aria-label="Perbesar peta"
        title="Perbesar"
      >
        <Plus className="size-4" />
      </button>
      <button
        type="button"
        className={button}
        disabled={!map}
        onClick={() => map?.zoomOut({ duration: 300 })}
        aria-label="Perkecil peta"
        title="Perkecil"
      >
        <Minus className="size-4" />
      </button>
      <span className="mx-2 my-0.5 h-px bg-malam/10" />
      <button
        type="button"
        className={cn(button, focus && "bg-malam text-white hover:bg-malam")}
        onClick={onFocus}
        aria-pressed={focus}
        aria-label={focus ? "Tampilkan semua kartu" : "Sembunyikan semua kartu"}
        title={focus ? "Tampilkan kartu" : "Fokus peta"}
      >
        {focus ? <Shrink className="size-4" /> : <Expand className="size-4" />}
      </button>
      <button
        type="button"
        className={button}
        disabled={!map}
        onClick={onRecenter}
        aria-label="Pusatkan wilayah"
        title="Pusatkan wilayah"
      >
        <LocateFixed className="size-4" />
      </button>
      {MAPBOX && (
        <>
          <button
            type="button"
            className={cn(button, tilt && "bg-malam text-white hover:bg-malam")}
            disabled={!map}
            onClick={onTilt}
            aria-pressed={tilt}
            aria-label="Tampilan 3D"
            title="Tampilan 3D"
          >
            <Box className="size-4" />
          </button>
          <button
            type="button"
            className={button}
            disabled={!map}
            onClick={() => map?.easeTo({ bearing: 0, duration: 600 })}
            aria-label="Hadapkan peta ke utara"
            title="Hadapkan ke utara"
          >
            <Navigation2
              className="size-4 fill-ondel text-ondel transition-transform"
              style={{ transform: `rotate(${-bearing}deg)` }}
            />
          </button>
        </>
      )}
    </div>
  );
}

function FullscreenButton() {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const update = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  return (
    <IconToggle
      label={full ? "Keluar dari layar penuh" : "Layar penuh"}
      pressed={full}
      onClick={() =>
        full ? document.exitFullscreen() : document.documentElement.requestFullscreen()
      }
    >
      {full ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
    </IconToggle>
  );
}

/* ================================================================ left */

function Delta({ now, before }: { now: number; before: number | undefined }) {
  if (before === undefined) return null;
  const diff = now - before;
  if (!diff) return <span className="text-xs font-semibold text-tinta/70">tetap</span>;
  const Icon = diff > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center text-xs font-bold",
        diff > 0 ? "text-ondel" : "text-[#1d6b4c]",
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {nf.format(Math.abs(diff))}
    </span>
  );
}

function AlertnessPanel({
  index,
  dash,
  height,
}: {
  index: ReturnType<typeof alertness> | null;
  dash: Dashboard | undefined;
  height?: number;
}) {
  const [explain, setExplain] = useState(false);
  const t = dash?.totals;
  const p = dash?.previous ?? undefined;
  return (
    <Panel
      icon={CircleGauge}
      accent="#3d7bf0"
      title="Kewaspadaan"
      detail="alertness"
      style={height ? { height } : undefined}
      bodyClassName="flex items-center [&>*]:w-full"
      tone="text-[#1d4fd7] bg-[#eaf1ff]"
      aside={
        <button
          type="button"
          onClick={() => setExplain((e) => !e)}
          aria-expanded={explain}
          aria-label="Cara hitung indeks"
          title="Cara hitung indeks"
          className="grid size-6 place-items-center rounded-md text-tinta/70 ring-1 ring-malam/15 hover:text-malam"
        >
          <Info className="size-4" aria-hidden="true" />
        </button>
      }
    >
      {!index ? (
        <Lines n={3} />
      ) : (
        <div className="grid grid-cols-[132px_1fr] items-center gap-3">
          <div className="flex flex-col items-center">
            <Gauge score={index.score} level={index.level} />
            <span
              className={cn(
                "-mt-3 rounded-md px-2.5 py-0.5 text-xs font-extrabold tracking-[0.18em] uppercase ring-2",
                LEVEL_STYLE[index.level].pill,
              )}
            >
              {LEVEL_STYLE[index.level].label}
            </span>
          </div>
          {explain ? (
            <ul className="space-y-1 text-xs">
              {ALERTNESS_PARTS.map((part) => (
                <li key={part.key} className="flex items-start justify-between gap-2">
                  <span className="text-tinta/70">{part.label}</span>
                  <span className="font-bold text-malam tabular-nums">
                    {Math.round(index.parts[part.key])}/{part.max}
                  </span>
                </li>
              ))}
              <li className="border-t border-malam/10 pt-1 text-tinta/70">
                Waspada 25 · Siaga 50 · Awas 75
              </li>
            </ul>
          ) : (
            <ul className="space-y-1.5">
              {[
                { label: "Masuk", value: t?.total, before: p?.total },
                { label: "Mendesak", value: t?.urgentPending, before: p?.urgentPending, red: true },
                { label: "Menunggu", value: t?.submitted, before: p?.submitted },
              ].map((s) => (
                <li key={s.label} className={cn(WELL, "flex items-center gap-2 px-3 py-1.5")}>
                  <span className="flex-1 text-xs font-bold tracking-[0.08em] text-tinta/70 uppercase">
                    {s.label}
                  </span>
                  {s.value !== undefined && <Delta now={s.value} before={s.before} />}
                  <span
                    className={cn(
                      "w-9 text-right text-xl leading-none font-extrabold",
                      s.red && s.value ? "text-ondel" : "text-malam",
                    )}
                  >
                    {s.value === undefined ? "-" : <Figure value={s.value} />}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Panel>
  );
}

/** Every region with reports, busiest first, as an auto-advancing slider; the shown one is lit on the map. */
function RankingPanel({
  rows,
  level,
  onPick,
  onFocus,
  height,
  query,
}: {
  rows:
    | {
        code: string;
        name: string;
        total: number;
        waiting: number;
        late: number;
        decided: number;
      }[]
    | undefined;
  level: string | undefined;
  onPick: (code: string) => void;
  onFocus: (code: string | null) => void;
  height?: number;
  query: { regionCode?: string; days: number | null; from?: string; to?: string };
}) {
  const top = [...(rows ?? [])].filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = top.length;
  const at = count ? i % count : 0;
  const r = top[at];
  // The shown region's own mix of fields.
  const region = useQuery({
    ...orpc.admin.dashboard.queryOptions({ input: { ...query, regionCode: r?.code } }),
    enabled: !!r,
    staleTime: 60_000,
  });
  const fields = region.data?.byField ?? [];
  const fieldSum = fields.reduce((n, f) => n + f.count, 0);
  useEffect(() => {
    if (count < 2 || paused) return;
    const t = setInterval(() => setI((n) => (n + 1) % count), 6000);
    return () => clearInterval(t);
  }, [count, paused]);
  useEffect(() => {
    onFocus(r?.code ?? null);
  }, [r?.code, onFocus]);
  useEffect(() => () => onFocus(null), [onFocus]);
  const max = Math.max(1, ...top.map((x) => x.total));
  return (
    <Panel
      icon={Trophy}
      accent="#f5b82e"
      title="Wilayah teratas"
      tone="text-[#8a5a00] bg-emas/20"
      detail="ranking"
      style={height ? { height } : undefined}
      aside={
        level && (
          <span className="text-xs font-bold tracking-[0.1em] text-tinta/70 uppercase">
            {LEVEL_NAME[level] ?? level}
          </span>
        )
      }
    >
      {!rows ? (
        <Lines n={2} />
      ) : !r ? (
        <p className="py-3 text-center text-sm text-tinta/70">Belum ada laporan di periode ini.</p>
      ) : (
        // biome-ignore lint/a11y/noStaticElementInteractions: hover only pauses the slider
        <div
          className="flex h-full flex-col justify-between gap-2"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.button
              type="button"
              key={r.code}
              onClick={() => onPick(r.code)}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.25 }}
              className="block w-full text-left"
              title="Telusuri wilayah ini"
            >
              <span className="flex items-center gap-3">
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-xl text-lg font-extrabold",
                    at === 0 ? "bg-emas text-[#0b1736]" : "bg-malam/[0.07] text-malam",
                  )}
                >
                  {at + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-extrabold text-malam">
                    {shortRegion(r.name)}
                  </span>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-malam/[0.06]">
                    <motion.span
                      className="block h-full rounded-full bg-gradient-to-r from-emas to-[#f97316]"
                      initial={{ width: 0 }}
                      animate={{ width: `${(r.total / max) * 100}%` }}
                    />
                  </span>
                </span>
                <span className="text-right">
                  <span className="block text-2xl leading-none font-extrabold text-[#8a5a00] tabular-nums">
                    {nf.format(r.total)}
                  </span>
                  <span className="text-xs text-tinta/70">laporan</span>
                </span>
              </span>
              <span className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                {[
                  { label: "Menunggu", value: nf.format(r.waiting) },
                  { label: "Lewat", value: nf.format(r.late), red: r.late > 0 },
                  {
                    label: "Diputuskan",
                    value: r.total ? `${Math.round((r.decided / r.total) * 100)}%` : "-",
                  },
                ].map((x) => (
                  <span key={x.label} className={cn(WELL, "px-2 py-1.5")}>
                    <span
                      className={cn(
                        "block text-sm font-extrabold tabular-nums",
                        x.red ? "text-ondel" : "text-malam",
                      )}
                    >
                      {x.value}
                    </span>
                    <span className="block text-xs text-tinta/70">{x.label}</span>
                  </span>
                ))}
              </span>
            </motion.button>
          </AnimatePresence>
          <div className="min-h-0 flex-1 border-t border-malam/[0.08] pt-2">
            {!region.data ? (
              <Lines n={2} />
            ) : (
              <motion.div
                key={r.code}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-2"
              >
                {fields.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-xs font-extrabold tracking-[0.14em] text-tinta/70 uppercase">
                      Porsi bidang
                    </p>
                    <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
                      {fields.map((f) => (
                        <motion.span
                          key={f.code}
                          className="h-full first:rounded-l-full last:rounded-r-full"
                          style={{ background: f.color ?? "#64748b" }}
                          initial={{ width: 0 }}
                          animate={{ width: `${(f.count / fieldSum) * 100}%` }}
                          title={`${f.name}: ${f.count}`}
                        />
                      ))}
                    </div>
                    <ul className="mt-2 space-y-1.5">
                      {fields.slice(0, 4).map((f) => (
                        <li key={f.code} className="flex items-center gap-2 text-xs">
                          <span
                            className="size-2 shrink-0 rounded-sm"
                            style={{ background: f.color ?? "#64748b" }}
                          />
                          <span className="flex-1 truncate font-semibold text-malam">{f.name}</span>
                          <span className="font-bold text-malam tabular-nums">
                            {nf.format(f.count)}
                          </span>
                          <span className="w-9 text-right text-tinta/70 tabular-nums">
                            {Math.round((f.count / fieldSum) * 100)}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </motion.div>
            )}
          </div>
          {count > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Wilayah sebelumnya"
                onClick={() => setI((n) => (n - 1 + count) % count)}
                className="grid size-6 place-items-center rounded-md text-tinta/70 ring-1 ring-malam/15 hover:text-malam"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              {count <= 8 ? (
                <span className="flex flex-1 items-center justify-center gap-1.5">
                  {top.map((x, n) => (
                    <button
                      key={x.code}
                      type="button"
                      aria-label={`Tampilkan ${shortRegion(x.name)}`}
                      onClick={() => setI(n)}
                      className={cn(
                        "relative h-1.5 overflow-hidden rounded-full transition-all",
                        n === at ? "w-8 bg-malam/15" : "w-1.5 bg-malam/20 hover:bg-malam/35",
                      )}
                    >
                      {n === at && (
                        <motion.span
                          key={`${x.code}-${paused}`}
                          className="absolute inset-y-0 left-0 bg-emas"
                          initial={{ width: paused ? "100%" : "0%" }}
                          animate={{ width: "100%" }}
                          transition={{ duration: paused ? 0 : 6, ease: "linear" }}
                        />
                      )}
                    </button>
                  ))}
                </span>
              ) : (
                <span className="flex flex-1 items-center gap-2">
                  <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-malam/15">
                    <motion.span
                      key={`${at}-${paused}`}
                      className="absolute inset-y-0 left-0 bg-emas"
                      initial={{ width: paused ? "100%" : "0%" }}
                      animate={{ width: "100%" }}
                      transition={{ duration: paused ? 0 : 6, ease: "linear" }}
                    />
                  </span>
                  <span className="text-xs font-bold text-tinta/70 tabular-nums">
                    {at + 1} / {count}
                  </span>
                </span>
              )}
              <button
                type="button"
                aria-label="Wilayah berikutnya"
                onClick={() => setI((n) => (n + 1) % count)}
                className="grid size-6 place-items-center rounded-md text-tinta/70 ring-1 ring-malam/15 hover:text-malam"
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

/* ================================================================ right */

/** Urgent reports of the region shown in the top-regions slider, as a quick slider of their own. */
function SpotlightPanel({
  items,
  total,
  regionName,
  onPick,
}: {
  items: ReportListItem[] | undefined;
  total: number | undefined;
  regionName?: string;
  onPick: (code: string) => void;
}) {
  const [i, setI] = useState(0);
  const count = items?.length ?? 0;
  // A new region starts from its first report; several urgent reports take turns while it shows.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset when the list changes
  useEffect(() => setI(0), [items]);
  useEffect(() => {
    if (count < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % count), 3500);
    return () => clearInterval(t);
  }, [count]);
  const at = count ? i % count : 0;
  const r = items?.[at];
  return (
    <Panel
      icon={Siren}
      accent="#d62839"
      title={regionName ? `Mendesak · ${regionName}` : "Sorotan mendesak"}
      detail="spotlight"
      // Same height with or without a report, so the cards beside and below do not jump.
      className="min-h-[188px]"
      bodyClassName="flex flex-col justify-center"
      tone="text-ondel bg-ondel/10"
      aside={
        count > 1 && (
          <span className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Sebelumnya"
              onClick={() => setI((n) => (n - 1 + count) % count)}
              className="grid size-7 place-items-center rounded-lg text-malam ring-1 ring-malam/15 hover:bg-malam/5"
            >
              <ChevronLeft className="size-4" />
            </button>
            <span className="w-10 text-center text-xs font-bold text-tinta/70 tabular-nums">
              {at + 1}/{count}
            </span>
            <button
              type="button"
              aria-label="Berikutnya"
              onClick={() => setI((n) => (n + 1) % count)}
              className="grid size-7 place-items-center rounded-lg text-malam ring-1 ring-malam/15 hover:bg-malam/5"
            >
              <ChevronRight className="size-4" />
            </button>
          </span>
        )
      }
    >
      {!items ? (
        <Lines n={2} />
      ) : !r ? (
        // All clear: a calm, centred message instead of a box in a box.
        <div className="flex flex-col items-center gap-2 py-1 text-center">
          <span className="relative grid size-12 place-items-center rounded-full bg-gradient-to-br from-kelapa/25 to-kelapa/5 text-[#1d6b4c] ring-1 ring-kelapa/30">
            <span className="absolute -inset-1.5 animate-pulse rounded-full ring-1 ring-kelapa/20" />
            <ShieldCheck className="size-6" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-base font-extrabold tracking-tight text-malam">
              Aman terkendali
            </span>
            <span className="mt-0.5 block text-xs text-tinta/70">
              Tidak ada laporan mendesak
              {regionName ? ` di ${regionName}` : ""} pada periode ini.
            </span>
          </span>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.button
            type="button"
            key={r.code}
            onClick={() => onPick(r.code)}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            className="block w-full text-left"
          >
            <span className="flex flex-wrap items-center gap-2">
              <Chip className="bg-ondel/10 text-ondel ring-ondel/30">Mendesak</Chip>
              <span
                className={cn(
                  "text-xs font-bold",
                  r.status === "submitted"
                    ? "text-[#8a5a00]"
                    : r.status === "accepted"
                      ? "text-[#1d6b4c]"
                      : "text-tinta/70",
                )}
              >
                {r.status === "submitted"
                  ? "Menunggu"
                  : r.status === "accepted"
                    ? "Diterima"
                    : "Ditolak"}
              </span>
              <span className="inline-flex items-center gap-1 text-sm font-bold text-[#6a35c9]">
                <MapPin className="size-3.5" aria-hidden="true" />
                {shortRegion(r.districtName ?? r.regionName)}
              </span>
              <span className="ml-auto text-xs font-semibold text-tinta/70">
                {ago(r.createdAt)}
              </span>
            </span>
            <span className="mt-1.5 line-clamp-2 block text-[15px] leading-snug font-extrabold text-malam">
              {r.title}
            </span>
            <span className="mt-0.5 line-clamp-1 block text-sm text-tinta/70">{r.excerpt}</span>
            <span className="mt-2 block h-0.5 overflow-hidden rounded-full bg-malam/[0.06]">
              <motion.span
                className="block h-full bg-gradient-to-r from-ondel to-emas"
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: count > 1 ? 3.5 : 0, ease: "linear" }}
              />
            </span>
          </motion.button>
        </AnimatePresence>
      )}
      {total !== undefined && total > count && (
        <p className="mt-1 text-xs text-tinta/70">dan {nf.format(total - count)} lainnya</p>
      )}
    </Panel>
  );
}

/** Status mix, review performance and fields in one compact card; each section opens its detail. */
function SummaryPanel({
  dash,
  queue,
  sla,
}: {
  dash: Dashboard | undefined;
  queue: { urgent: number; normal: number; late: number } | undefined;
  sla: { high: number; normal: number } | undefined;
}) {
  const expand = useContext(ExpandContext);
  const t = dash?.totals;
  const parts = t
    ? [
        { label: "Menunggu", value: t.submitted, color: "#f5b82e" },
        { label: "Diterima", value: t.accepted, color: "#22a06b" },
        { label: "Ditolak", value: t.rejected, color: "#dc2626" },
      ]
    : [];
  const decided = t ? t.accepted + t.rejected : 0;
  const pct = t?.total ? Math.round((decided / t.total) * 100) : 0;
  const fields = dash?.byField ?? [];
  const fieldSum = fields.reduce((n, f) => n + f.count, 0);
  const section = (label: string, key: string, aside?: ReactNode) => (
    <div className="mb-1.5 flex items-center justify-between gap-2">
      <button
        type="button"
        onClick={() => expand?.(key)}
        className="text-xs font-extrabold tracking-[0.14em] text-tinta/70 uppercase transition hover:text-malam"
        title="Lihat detail"
      >
        {label} ›
      </button>
      {aside}
    </div>
  );
  return (
    <Panel
      icon={PieChart}
      title="Ringkasan laporan"
      accent="#2a9d6f"
      tone="text-[#1d6b4c] bg-kelapa/12"
      detail="status"
    >
      {!t ? (
        <Lines n={3} />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <Donut parts={parts} total={t.total} caption="Laporan" className="size-[76px]" />
            <ul className="min-w-0 flex-1 space-y-1">
              {parts.map((p) => (
                <li key={p.label} className="flex items-center gap-2 text-sm">
                  <span className="size-2.5 shrink-0 rounded-sm" style={{ background: p.color }} />
                  <span className="flex-1 font-semibold text-malam">{p.label}</span>
                  <span className="font-extrabold text-malam tabular-nums">
                    {nf.format(p.value)}
                  </span>
                  <span className="w-10 text-right text-xs text-tinta/70 tabular-nums">
                    {t.total ? Math.round((p.value / t.total) * 100) : 0}%
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-malam/[0.08] pt-2.5">
            {section(
              "Kinerja tinjau",
              "review",
              sla && (
                <span className="text-xs text-tinta/70">
                  tenggat {sla.high}/{sla.normal} jam
                </span>
              ),
            )}
            <div className="flex items-center gap-3">
              <span className="text-2xl leading-none font-extrabold text-malam">
                <Figure value={pct} />
                <span className="text-sm">%</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block h-1.5 overflow-hidden rounded-full bg-malam/[0.06]">
                  <motion.span
                    className="block h-full rounded-full bg-gradient-to-r from-kelapa to-emas"
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                  />
                </span>
                <span className="mt-0.5 block text-xs text-tinta/70">
                  {nf.format(decided)} dari {nf.format(t.total)} diputuskan
                </span>
              </span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
              {[
                { label: "Mendesak", value: queue?.urgent ?? t.urgentPending, red: true },
                {
                  label: "Biasa",
                  value: queue?.normal ?? Math.max(t.submitted - t.urgentPending, 0),
                },
                { label: "Lewat", value: queue?.late, red: true },
              ].map((x) => (
                <span key={x.label} className={cn(WELL, "px-2 py-1")}>
                  <span
                    className={cn(
                      "block text-base font-extrabold tabular-nums",
                      x.red && x.value ? "text-ondel" : "text-malam",
                    )}
                  >
                    {x.value === undefined ? "-" : nf.format(x.value)}
                  </span>
                  <span className="block text-xs text-tinta/70">{x.label}</span>
                </span>
              ))}
            </div>
          </div>

          {fields.length > 0 && (
            <div className="border-t border-malam/[0.08] pt-2.5">
              {section("Bidang", "fields")}
              <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
                {fields.map((f) => (
                  <motion.span
                    key={f.code}
                    className="h-full first:rounded-l-full last:rounded-r-full"
                    style={{ background: f.color ?? "#64748b" }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(f.count / fieldSum) * 100}%` }}
                    title={`${f.name}: ${f.count}`}
                  />
                ))}
              </div>
              <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                {fields.slice(0, 6).map((f) => (
                  <li key={f.code} className="flex items-center gap-1.5 text-xs">
                    <span
                      className="size-2 rounded-sm"
                      style={{ background: f.color ?? "#64748b" }}
                    />
                    <span className="font-semibold text-malam">{f.name}</span>
                    <span className="text-tinta/70 tabular-nums">{nf.format(f.count)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

/**
 * Incoming reports as a live strip along the bottom: the newest ten drift right to left without
 * end, reports that just arrived glow and say BARU, hovering stops it, a click opens the report.
 */
function LiveStrip({
  items,
  total,
  fresh,
  activeCode,
  onPick,
  onHide,
}: {
  items: ReportListItem[] | undefined;
  total: number | undefined;
  fresh: ReadonlySet<string>;
  activeCode: string | null;
  onPick: (code: string) => void;
  onHide: () => void;
}) {
  const expand = useContext(ExpandContext);
  const list = items ?? [];
  // Enough copies to fill a wide screen, then the whole run twice for a seamless loop.
  const loop = list.length
    ? Array.from({ length: Math.ceil(8 / list.length) }).flatMap(() => list)
    : [];
  const duration = Math.max(40, loop.length * 7);
  return (
    <motion.div
      initial={{ y: "140%", opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: "140%", opacity: 0 }}
      transition={{ type: "spring", stiffness: 320, damping: 32 }}
      className="absolute inset-x-3 bottom-3 z-10 hidden lg:block"
    >
      {/* Hide handle: a small pill centred just above the strip. */}
      <button
        type="button"
        onClick={onHide}
        aria-label="Sembunyikan laporan masuk"
        title="Sembunyikan"
        className={cn(
          GLASS,
          "absolute -top-8 left-1/2 grid h-6 w-11 -translate-x-1/2 place-items-center rounded-full text-tinta/70 transition hover:text-malam",
        )}
      >
        <ChevronDown className="size-4" />
      </button>
      <section
        aria-label="Laporan masuk"
        className={cn(GLASS, "cc-strip flex h-24 items-stretch overflow-hidden")}
      >
        {/* The count in the lead; the whole block opens the full list (no separate button). */}
        <button
          type="button"
          onClick={() => expand?.("feed")}
          title="Lihat daftar lengkap laporan masuk"
          className="cc-glass-head cc-strip-lead group flex w-52 shrink-0 flex-col justify-center gap-1 rounded-none border-r border-b-0 border-malam/[0.08] px-4 text-left whitespace-nowrap transition hover:bg-malam/[0.04]"
        >
          <span className="flex items-baseline gap-2">
            <span className="text-3xl leading-none font-extrabold text-[#8a5a00] tabular-nums">
              {total === undefined ? "-" : <Figure value={total} />}
            </span>
            <span className="text-sm font-bold text-malam group-hover:text-ondel">
              laporan masuk
            </span>
          </span>
          <span className="text-xs text-tinta/70">di periode ini · lihat semua</span>
        </button>
        <div className="relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_32px,black_calc(100%-32px),transparent)] motion-reduce:overflow-x-auto">
          {!items ? (
            <div className="flex h-full items-center gap-2 px-3">
              <div className="skeleton h-12 w-64" />
              <div className="skeleton h-12 w-64" />
              <div className="skeleton h-12 w-64" />
            </div>
          ) : !list.length ? (
            <p className="flex h-full items-center px-4 text-sm text-tinta/70">
              Belum ada laporan di wilayah dan periode ini.
            </p>
          ) : (
            <div
              key={list.map((r) => r.code).join()}
              className="cc-marquee flex h-full w-max items-center gap-2 py-2 pl-2"
              style={{ "--cc-marquee-duration": `${duration}s` } as React.CSSProperties}
            >
              {[...loop, ...loop].map((r, n) => {
                const isNew = fresh.has(r.code);
                const copy = n >= loop.length;
                return (
                  <button
                    // biome-ignore lint/suspicious/noArrayIndexKey: the same report repeats along the loop
                    key={`${r.code}-${n}`}
                    type="button"
                    tabIndex={copy ? -1 : undefined}
                    aria-hidden={copy || undefined}
                    onClick={() => onPick(r.code)}
                    className={cn(
                      "group relative flex h-full w-80 shrink-0 items-stretch gap-2.5 overflow-hidden rounded-xl bg-malam/[0.035] py-2 pr-3 pl-3.5 text-left ring-1 ring-malam/[0.07] transition hover:bg-malam/[0.07]",
                      activeCode === r.code && "ring-malam/30",
                      isNew &&
                        "bg-emas/[0.14] shadow-[0_0_18px_-4px_rgba(245,184,46,0.8)] ring-emas/60",
                    )}
                  >
                    <span
                      className="absolute inset-y-0 left-0 w-1"
                      style={{
                        background:
                          r.urgency === "high" ? "#d62839" : (r.categoryColor ?? "#64748b"),
                      }}
                    />
                    {/* Title at the top (up to two lines), details on the bottom line: every card lines up. */}
                    <span className="flex min-w-0 flex-1 flex-col justify-between">
                      <span className="line-clamp-2 text-sm leading-snug font-bold text-malam group-hover:text-ondel">
                        {r.title}
                      </span>
                      <span className="flex items-center gap-1.5 text-xs text-tinta/70">
                        {isNew && (
                          <span className="shrink-0 rounded bg-emas px-1.5 leading-4 font-extrabold text-[#0b1736]">
                            BARU
                          </span>
                        )}
                        {r.urgency === "high" && (
                          <span className="shrink-0 rounded bg-ondel px-1.5 leading-4 font-extrabold text-white">
                            MENDESAK
                          </span>
                        )}
                        <span className="truncate">
                          {shortRegion(r.districtName ?? r.regionName)}
                          {r.categoryName ? ` · ${r.categoryName}` : ""} · {ago(r.createdAt)}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </motion.div>
  );
}

/** The hidden strip's handle: a small pill with the live count (and new arrivals) that brings it back. */
function StripToggle({
  total,
  fresh,
  onShow,
}: {
  total: number | undefined;
  fresh: number;
  onShow: () => void;
}) {
  return (
    <motion.button
      type="button"
      onClick={onShow}
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 24, opacity: 0 }}
      transition={{ type: "spring", stiffness: 360, damping: 30 }}
      aria-label="Tampilkan laporan masuk"
      title="Tampilkan laporan masuk"
      className={cn(
        GLASS,
        "group absolute bottom-3 left-1/2 z-10 hidden h-10 -translate-x-1/2 items-center gap-2.5 rounded-full pr-2 pl-3 lg:flex",
      )}
    >
      <span className="relative grid size-6 place-items-center rounded-full bg-kelapa/12 text-[#1d6b4c]">
        <Radio className="size-3.5" aria-hidden="true" />
        <span className="absolute -top-0.5 -right-0.5 flex size-2">
          <span className="absolute inset-0 animate-ping rounded-full bg-kelapa opacity-70" />
          <span className="relative size-2 rounded-full bg-kelapa ring-2 ring-[#fff] dark:ring-[#0b1736]" />
        </span>
      </span>
      <span className="text-lg leading-none font-extrabold text-[#8a5a00] tabular-nums">
        {total === undefined ? "-" : <Figure value={total} />}
      </span>
      <span className="text-sm font-bold text-malam">laporan masuk</span>
      {fresh > 0 && (
        <span className="rounded-full bg-emas px-2 py-0.5 text-xs font-extrabold text-[#0b1736]">
          +{fresh} baru
        </span>
      )}
      <span className="grid size-6 place-items-center rounded-full text-tinta/70 ring-1 ring-malam/15 transition group-hover:text-malam">
        <ChevronUp className="size-3.5" aria-hidden="true" />
      </span>
    </motion.button>
  );
}

function MobileStrip({ dash, score }: { dash: Dashboard | undefined; score: number | undefined }) {
  const t = dash?.totals;
  const items = [
    { label: "IKW", value: score },
    { label: "Masuk", value: t?.total },
    { label: "Mendesak", value: t?.urgentPending, red: true },
    { label: "Menunggu", value: t?.submitted },
  ];
  return (
    <div className={cn(GLASS, "grid grid-cols-4 divide-x divide-malam/10 py-2.5")}>
      {items.map((i) => (
        <div key={i.label} className="px-2 text-center">
          <p
            className={cn(
              "text-xl font-extrabold tabular-nums",
              i.red && i.value ? "text-ondel" : "text-malam",
            )}
          >
            {i.value === undefined ? "-" : nf.format(i.value)}
          </p>
          <p className="truncate text-xs text-tinta/70">{i.label}</p>
        </div>
      ))}
    </div>
  );
}
