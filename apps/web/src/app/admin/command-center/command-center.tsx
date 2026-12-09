"use client";

import { alertness, type RegionShape, type ReportListItem } from "@fkdm/shared";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import {
  Building2,
  ChevronRight,
  Landmark,
  LogOut,
  MapPin,
  Siren,
  Volume2,
  VolumeX,
  Waypoints,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStaff } from "@/components/admin/admin-shell";
import { CommandCenterLoader } from "@/components/admin/command-center-loader";
import { GlobalFilters, useGlobalFilters } from "@/components/admin/global-filters";
import { FkdmLogo } from "@/components/landing/logo";
import { STATUS_FILTERS } from "@/components/report/status-badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { shortRegion } from "@/lib/format";
import { useReviewRules } from "@/lib/rules";
import { readStored, writeStored } from "@/lib/stored-state";
import { cn } from "@/lib/utils";
import { CommandDetail, type DetailKey } from "./cc-details";
import { ExpandContext, GLASS } from "./cc-ui";
import { IssuePanel } from "./issue-panel";
import { LiveStrip, StripToggle } from "./live-strip";
import type { MapRef } from "./map-canvas";
import { LayerButton, MapControls } from "./map-controls";
import { AlertnessPanel, MobileStrip, RankingPanel, SummaryPanel } from "./panels";
import {
  FullscreenButton,
  IconToggle,
  LiveBadge,
  Ticker,
  type TickerItem,
  WibClock,
} from "./top-bar";
import { chime, useMedia, useNow } from "./use-live";

const MapCanvas = dynamic(() => import("./map-canvas"), { ssr: false });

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

  // Full-screen loading until the map and the core data are in, once per visit (later region or
  // period changes refresh in place).
  const steps = [
    { label: "Menyiapkan peta 3D", done: !!mapRef },
    { label: "Mengambil laporan", done: !!dash.data && !!points.data && !!feed.data },
    { label: "Menghitung indeks kewaspadaan", done: !!index },
    { label: "Memuat batas wilayah", done: !!shapes.data && !!province.data },
  ];
  const [ready, setReady] = useState(false);
  const allDone = steps.every((x) => x.done);
  useEffect(() => {
    if (allDone) setReady(true);
  }, [allDone]);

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
        {/* A light fade under the top bar only; the glass cards read on their own (side fades
            showed through them as cut-off bands). */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-krem/60 to-transparent" />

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
          <AlertnessPanel index={index} dash={dash.data} />
          <RankingPanel
            rows={perf.data?.rows}
            level={perf.data?.level}
            onFocus={setHighlight}
            query={filters.query}
            urgent={spotlight.data}
            onReport={openReport}
          />
        </aside>

        {/* ------------------------------------------------ right column */}
        <aside
          aria-label="Sorotan"
          className={cn(
            "cc-col cc-right pointer-events-none absolute top-[68px] right-3 z-10 hidden flex-col gap-2.5 overflow-hidden lg:flex [&>section]:pointer-events-auto [&>section]:shrink-0 [&>section:last-child]:shrink transition-[opacity,translate] duration-300",
            openCode && "translate-x-4 opacity-0 [&>section]:pointer-events-none",
          )}
        >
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
          {!ready && <CommandCenterLoader key="loader" steps={steps} />}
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
