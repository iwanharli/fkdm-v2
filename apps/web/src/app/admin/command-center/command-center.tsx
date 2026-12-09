"use client";

import type { Dashboard, RegionShape, ReportListItem } from "@fkdm/shared";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlarmClock,
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  ChevronRight,
  Clock,
  FileText,
  Landmark,
  LogOut,
  Maximize,
  Minimize,
  Radio,
  ShieldCheck,
  Siren,
  TriangleAlert,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { ActivityList } from "@/app/admin/_dashboard/activity-list";
import { useStaff } from "@/components/admin/admin-shell";
import { GlobalFilters, useGlobalFilters } from "@/components/admin/global-filters";
import { FkdmLogo } from "@/components/landing/logo";
import { CategoryIcon } from "@/components/report/category-icon";
import { STATUS_FILTERS } from "@/components/report/status-badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { ago, nf, shortRegion } from "@/lib/format";
import { readStored, writeStored } from "@/lib/stored-state";
import { cn } from "@/lib/utils";
import { IssuePanel } from "./issue-panel";

const MapCanvas = dynamic(() => import("./map-canvas"), { ssr: false });

/** How often everything on screen is fetched again. */
const LIVE_MS = 15_000;
/** How long a report that arrived while the page was open stays marked as new. */
const FRESH_MS = 120_000;
const ACTORS = ["admin", "superadmin"];

const JAKARTA = { code: "31", name: "DKI Jakarta" };
type Crumb = { code: string; name: string; shape?: RegionShape };
const parentOf = (code: string) =>
  code.length === 5 ? "31" : code.slice(0, code.length === 8 ? 5 : 8);

/** Frosted panel over the map; night glass in the dark theme (see .bg-white/85 in globals.css). */
const GLASS =
  "rounded-2xl bg-white/85 shadow-[0_24px_60px_-28px_rgba(11,23,54,0.55)] ring-1 ring-malam/10 backdrop-blur-xl backdrop-saturate-150";

const live = { refetchInterval: LIVE_MS, refetchIntervalInBackground: true } as const;

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

function useWide() {
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const q = window.matchMedia("(min-width: 1024px)");
    const update = () => setWide(q.matches);
    update();
    q.addEventListener("change", update);
    return () => q.removeEventListener("change", update);
  }, []);
  return wide;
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
 * Live command center: the 3D map of reports fills the screen, with the situation (figures,
 * trend, early warning) on the left and incoming reports and activity on the right. Everything
 * refreshes every 15 seconds; reports that arrive while it is open ripple on the map, and urgent
 * ones raise an alert (and a chime when sound is on).
 */
export function CommandCenter() {
  const filters = useGlobalFilters();
  const me = useStaff();
  const wide = useWide();
  const now = useNow();

  // Region trail, as on the reports map: Jakarta › Kota › Kecamatan › Kelurahan.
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

  const shapes = useQuery({
    ...orpc.regions.shapes.queryOptions({ input: { parentCode: shapesParent } }),
    staleTime: Number.POSITIVE_INFINITY,
    placeholderData: keepPreviousData,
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
      input: { ...filters.query, sort: "createdAt", desc: true, page: 1, pageSize: 15 },
    }),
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

  // New arrivals: anything in the feed that was not there on the first load.
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Map<string, number>>(new Map());
  const [alert, setAlert] = useState<ReportListItem | null>(null);
  const [sound, setSound] = useState(() => readStored("command-center-sound", false));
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

  const sources = [points, dash, feed];
  const offline = sources.some((q) => q.isError);
  const updatedAt = Math.max(...sources.map((q) => q.dataUpdatedAt));
  const syncing = sources.some((q) => q.isFetching);
  const padding = wide
    ? { top: 150, right: 380, bottom: 40, left: 340 }
    : { top: 150, right: 20, bottom: 150, left: 20 };

  return (
    <div className="command-center fixed inset-0 overflow-hidden bg-krem text-tinta">
      <h1 className="sr-only">Command Center FKDM</h1>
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
          onRegionClick={(shape) => {
            setOpenCode(null);
            filters.setRegion(shape.code);
          }}
          onPointClick={openReport}
        />
      </div>
      {/* Soft fade at the top and bottom so the panels read over any part of the map. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-krem/70 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-krem/50 to-transparent" />

      {/* Top bar */}
      <header
        className={cn(
          GLASS,
          "absolute inset-x-3 top-3 z-20 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5",
        )}
      >
        <Link href="/admin" className="flex items-center gap-3" aria-label="Kembali ke dasbor">
          <FkdmLogo className="h-10 shrink-0" />
          <span className="leading-tight">
            <span className="flex items-center gap-2 text-[15px] font-extrabold tracking-tight text-malam">
              Command Center
            </span>
            <span className="block text-xs text-tinta/70">
              FKDM Jakarta · {dash.data ? shortRegion(dash.data.scope.name) : "Memuat…"}
            </span>
          </span>
        </Link>
        <span className="hidden h-8 w-px bg-malam/10 xl:block" />
        <div className="order-last w-full xl:order-none xl:w-auto">
          <GlobalFilters />
        </div>
        <div className="ml-auto flex items-center gap-2.5">
          <LiveBadge offline={offline} syncing={syncing} updatedAt={updatedAt} now={now} />
          <WibClock now={now} />
          <span className="hidden h-8 w-px bg-malam/10 sm:block" />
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
            {sound ? <Volume2 className="size-[18px]" /> : <VolumeX className="size-[18px]" />}
          </IconToggle>
          <FullscreenButton />
          <ThemeToggle />
          <Link
            href="/admin"
            className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-bold text-malam ring-1 ring-malam/15 transition hover:bg-malam/5"
          >
            <LogOut className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Keluar</span>
          </Link>
        </div>
      </header>

      {/* Map trail and map filters, centred over the open map */}
      <div className="absolute top-[88px] right-3 left-3 z-10 flex flex-wrap items-center justify-center gap-2 max-xl:top-[136px] max-lg:top-[226px] lg:right-[380px] lg:left-[340px]">
        <nav
          aria-label="Wilayah"
          className={cn(GLASS, "flex flex-wrap items-center gap-1 px-1.5 py-1")}
        >
          {trail.map((c, i) => {
            const last = i === trail.length - 1;
            const Icon = i === 0 ? Landmark : Building2;
            return (
              <span key={c.code} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="size-3.5 text-tinta/70" aria-hidden="true" />}
                <button
                  type="button"
                  disabled={last}
                  onClick={() => {
                    setOpenCode(null);
                    filters.setRegion(i === 0 ? "" : c.code);
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition",
                    last ? "bg-malam text-white" : "text-malam hover:bg-malam/5",
                  )}
                >
                  <Icon className="size-3.5" aria-hidden="true" /> {shortRegion(c.name)}
                </button>
              </span>
            );
          })}
        </nav>
        <Select
          aria-label="Status di peta"
          className={cn(GLASS, "w-auto border-0 py-2 pl-3 text-sm")}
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
            "inline-flex items-center gap-1.5 rounded-2xl px-3 py-2 text-sm font-bold ring-1 transition",
            urgentOnly
              ? "bg-ondel text-white shadow-lg ring-ondel"
              : cn(GLASS, "text-malam hover:text-ondel"),
          )}
        >
          <Siren className="size-4" aria-hidden="true" /> Mendesak saja
        </button>
      </div>

      {/* Urgent arrival */}
      <AnimatePresence>
        {alert && (
          <motion.button
            type="button"
            key={alert.code}
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12 }}
            onClick={() => {
              openReport(alert.code);
              setAlert(null);
            }}
            className="absolute top-[140px] left-1/2 z-30 flex w-[min(30rem,calc(100%-1.5rem))] -translate-x-1/2 items-center gap-3 rounded-2xl bg-ondel p-3 pr-4 text-left text-white shadow-[0_20px_50px_-12px_rgba(214,40,57,0.7)] ring-4 ring-ondel/25 max-xl:top-[188px] max-lg:top-[280px]"
          >
            <span className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-white/15">
              <span className="absolute inset-0 animate-ping rounded-xl bg-white/20" />
              <TriangleAlert className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold tracking-wide text-white/80 uppercase">
                Laporan mendesak baru
              </span>
              <span className="block truncate font-extrabold">{alert.title}</span>
              <span className="block truncate text-sm text-white/85">
                {shortRegion(alert.regionName)} · ketuk untuk melihat di peta
              </span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Left: the situation */}
      <aside
        aria-label="Situasi"
        className="scroll-quiet absolute top-[88px] bottom-3 left-3 z-10 hidden w-[316px] flex-col gap-3 overflow-y-auto pb-1 lg:flex max-xl:top-[136px]"
      >
        <Situation dash={dash.data} late={queue.data?.counts.late} />
        <TrendCard dash={dash.data} />
        <SignalsCard
          signals={early.data?.signals}
          onPick={(code) => {
            setOpenCode(null);
            filters.setRegion(code);
          }}
        />
      </aside>

      {/* Right: incoming reports and activity */}
      <aside
        aria-label="Laporan masuk"
        className="absolute top-[88px] right-3 bottom-3 z-10 hidden w-[364px] flex-col gap-3 lg:flex max-xl:top-[136px]"
      >
        <Feed
          items={feed.data?.items}
          total={feed.data?.total}
          fresh={freshCodes}
          activeCode={openCode}
          onPick={openReport}
        />
        <section className={cn(GLASS, "flex max-h-[34%] min-h-0 flex-col")}>
          <PanelTitle
            icon={Activity}
            tone="text-[#6a35c9] bg-[#efe7ff]"
            title="Aktivitas petugas"
          />
          <div className="scroll-quiet min-h-0 overflow-y-auto px-4 pt-1 pb-4">
            {dash.data ? <ActivityList items={dash.data.activity} /> : <Lines n={3} />}
          </div>
        </section>
      </aside>

      {/* Narrow screens: the figures along the bottom */}
      <div className="absolute inset-x-3 bottom-3 z-10 lg:hidden">
        <MobileStrip dash={dash.data} late={queue.data?.counts.late} />
      </div>

      <AnimatePresence>
        {openCode && <IssuePanel code={openCode} onClose={() => setOpenCode(null)} />}
      </AnimatePresence>
    </div>
  );
}

/* ---------------------------------------------------------------- top bar */

function LiveBadge({
  offline,
  syncing,
  updatedAt,
  now,
}: {
  offline: boolean;
  syncing: boolean;
  updatedAt: number;
  now: number;
}) {
  const secs = updatedAt ? Math.max(0, Math.round((now - updatedAt) / 1000)) : null;
  return (
    <span
      role="status"
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-xl px-3 text-xs font-bold ring-1",
        offline
          ? "bg-ondel/10 text-ondel ring-ondel/30"
          : "bg-kelapa/10 text-[#1d6b4c] ring-kelapa/25",
      )}
    >
      <span className="relative flex size-2.5">
        {!offline && (
          <span className="absolute inset-0 animate-ping rounded-full bg-kelapa opacity-60" />
        )}
        <span
          className={cn("relative size-2.5 rounded-full", offline ? "bg-ondel" : "bg-kelapa")}
        />
      </span>
      <span className="tracking-[0.18em]">{offline ? "TERPUTUS" : "LIVE"}</span>
      <span className="hidden font-semibold tracking-normal opacity-80 md:inline">
        {offline
          ? "mencoba lagi…"
          : syncing
            ? "memperbarui…"
            : secs === null
              ? "memuat…"
              : `${secs} dtk lalu`}
      </span>
    </span>
  );
}

const TIME = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});
const DAY = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "long",
  day: "numeric",
  month: "short",
  year: "numeric",
});

function WibClock({ now }: { now: number }) {
  return (
    <span className="hidden text-right leading-tight md:block">
      <span className="block font-mono text-lg font-bold tracking-tight text-malam tabular-nums">
        {TIME.format(now).replace(/\./g, ":")} <span className="text-xs text-tinta/70">WIB</span>
      </span>
      <span className="block text-xs text-tinta/70">{DAY.format(now)}</span>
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
        "grid size-10 place-items-center rounded-xl ring-1 transition",
        pressed ? "bg-malam text-white ring-malam" : "text-malam ring-malam/15 hover:bg-malam/5",
      )}
    >
      {children}
    </button>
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
      {full ? <Minimize className="size-[18px]" /> : <Maximize className="size-[18px]" />}
    </IconToggle>
  );
}

/* ---------------------------------------------------------------- panels */

function PanelTitle({
  icon: Icon,
  tone,
  title,
  aside,
}: {
  icon: typeof Activity;
  tone: string;
  title: string;
  aside?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2.5 px-4 pt-3.5 pb-2.5">
      <span className={cn("grid size-7 place-items-center rounded-lg", tone)}>
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <h2 className="flex-1 text-sm font-extrabold tracking-tight text-malam">{title}</h2>
      {aside}
    </div>
  );
}

function Lines({ n }: { n: number }) {
  return (
    <div className="space-y-2.5 py-2">
      {Array.from({ length: n }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholder rows
        <div key={i} className="skeleton h-9 w-full" />
      ))}
    </div>
  );
}

/** A figure that slides in again when it changes. */
function Figure({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("relative inline-flex overflow-hidden", className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: "-60%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "60%", opacity: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
          className="tabular-nums"
        >
          {nf.format(value)}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Delta({ now, before }: { now: number; before: number | undefined }) {
  if (before === undefined) return null;
  const diff = now - before;
  if (!diff) return <span className="text-xs font-semibold text-tinta/70">sama</span>;
  const Icon = diff > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center text-xs font-bold text-tinta/70">
      <Icon className="size-3.5" aria-hidden="true" />
      {nf.format(Math.abs(diff))}
    </span>
  );
}

function Situation({ dash, late }: { dash: Dashboard | undefined; late: number | undefined }) {
  const t = dash?.totals;
  const p = dash?.previous ?? undefined;
  const tiles = [
    {
      label: "Masuk",
      icon: FileText,
      value: t?.total,
      before: p?.total,
      tone: "text-[#1d4fd7] bg-[#eaf1ff]",
    },
    {
      label: "Mendesak",
      icon: Siren,
      value: t?.urgentPending,
      before: p?.urgentPending,
      tone: "text-ondel bg-ondel/10",
      alarm: !!t?.urgentPending,
    },
    {
      label: "Menunggu",
      icon: Clock,
      value: t?.submitted,
      before: p?.submitted,
      tone: "text-[#8a5a00] bg-emas/20",
    },
    {
      label: "Lewat tenggat",
      icon: AlarmClock,
      value: late,
      tone: "text-ondel-2 bg-ondel/10",
      alarm: !!late,
    },
  ];
  return (
    <section className={GLASS}>
      <PanelTitle icon={Radio} tone="text-[#8a5a00] bg-emas/20" title="Situasi" />
      <div className="grid grid-cols-2 gap-2 px-3 pb-3">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className={cn(
              "relative overflow-hidden rounded-xl bg-malam/[0.035] p-3 ring-1 ring-malam/[0.06]",
              tile.alarm && "ring-ondel/30",
            )}
          >
            {tile.alarm && (
              <span className="absolute top-3 right-3 flex size-2">
                <span className="absolute inset-0 animate-ping rounded-full bg-ondel opacity-70" />
                <span className="relative size-2 rounded-full bg-ondel" />
              </span>
            )}
            <span className={cn("grid size-7 place-items-center rounded-lg", tile.tone)}>
              <tile.icon className="size-4" aria-hidden="true" />
            </span>
            <p className="mt-2 text-[1.7rem] leading-none font-extrabold tracking-tight text-malam">
              {tile.value === undefined ? (
                <span className="text-tinta/65">-</span>
              ) : (
                <Figure value={tile.value} />
              )}
            </p>
            <p className="mt-1.5 flex items-center justify-between gap-1 text-xs font-semibold text-tinta/70">
              <span className="truncate">{tile.label}</span>
              {tile.value !== undefined && <Delta now={tile.value} before={tile.before} />}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

const BUCKET = { day: "per hari", week: "per minggu", month: "per bulan" } as const;

function TrendCard({ dash }: { dash: Dashboard | undefined }) {
  const pts = dash?.trend.points ?? [];
  const max = Math.max(1, ...pts.map((p) => p.count));
  const W = 280;
  const H = 64;
  const xy = pts.map((p, i) => [
    pts.length > 1 ? (i / (pts.length - 1)) * W : W / 2,
    H - (p.count / max) * (H - 6) - 2,
  ]);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x?.toFixed(1)} ${y?.toFixed(1)}`).join("");
  const fields = (dash?.byField ?? []).slice(0, 4);
  const fieldMax = Math.max(1, ...fields.map((f) => f.count));
  return (
    <section className={GLASS}>
      <PanelTitle
        icon={Activity}
        tone="text-[#1d4fd7] bg-[#eaf1ff]"
        title="Tren laporan"
        aside={
          dash && (
            <span className="text-xs font-semibold text-tinta/70">{BUCKET[dash.trend.bucket]}</span>
          )
        }
      />
      <div className="px-4 pb-4">
        {!dash ? (
          <Lines n={2} />
        ) : (
          <>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="h-16 w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="cc-trend" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="var(--chart-ink)" stopOpacity="0.28" />
                  <stop offset="1" stopColor="var(--chart-ink)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {pts.length > 1 && (
                <>
                  <path d={`${line}L${W} ${H}L0 ${H}Z`} fill="url(#cc-trend)" />
                  <path
                    d={line}
                    fill="none"
                    stroke="var(--chart-ink)"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={xy[xy.length - 1]?.[0]}
                    cy={xy[xy.length - 1]?.[1]}
                    r="3.5"
                    fill="var(--chart-ink)"
                    stroke="var(--chart-gap)"
                    strokeWidth="2"
                  />
                </>
              )}
            </svg>
            <span className="sr-only">
              Tren {pts.map((p) => `${p.start}: ${p.count}`).join(", ")}
            </span>
            {fields.length > 0 && (
              <ul className="mt-3 space-y-2 border-t border-malam/[0.07] pt-3">
                {fields.map((f) => (
                  <li key={f.code} className="text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-malam">{f.name}</span>
                      <span className="font-bold text-malam tabular-nums">
                        {nf.format(f.count)}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-malam/[0.06]">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ background: f.color ?? "#64748b" }}
                        initial={{ width: 0 }}
                        animate={{ width: `${(f.count / fieldMax) * 100}%` }}
                        transition={{ type: "spring", stiffness: 120, damping: 20 }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </section>
  );
}

type Signal = {
  districtCode: string;
  districtName: string;
  cityName: string | null;
  fieldName: string;
  fieldColor: string | null;
  recent: number;
  weeklyAverage: number;
  level: "lonjakan" | "naik";
};

function SignalsCard({
  signals,
  onPick,
}: {
  signals: Signal[] | undefined;
  onPick: (districtCode: string) => void;
}) {
  return (
    <section className={cn(GLASS, "flex min-h-[180px] flex-1 flex-col")}>
      <PanelTitle
        icon={TriangleAlert}
        tone="text-ondel bg-ondel/10"
        title="Peringatan dini"
        aside={<span className="text-xs font-semibold text-tinta/70">7 hari</span>}
      />
      <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {!signals ? (
          <Lines n={3} />
        ) : !signals.length ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 py-6 text-center">
            <span className="grid size-11 place-items-center rounded-2xl bg-kelapa/10 text-[#1d6b4c]">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <p className="text-sm font-bold text-malam">Situasi normal</p>
            <p className="text-xs text-tinta/70">Tidak ada bidang yang melonjak.</p>
          </div>
        ) : (
          <ul className="space-y-1.5">
            {signals.slice(0, 8).map((s) => {
              const usual = Math.max(s.weeklyAverage, 0.5);
              return (
                <li key={`${s.districtCode}-${s.fieldName}`}>
                  <button
                    type="button"
                    onClick={() => onPick(s.districtCode)}
                    className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-malam/[0.04]"
                  >
                    <span
                      className="h-9 w-1 shrink-0 rounded-full"
                      style={{ background: s.fieldColor ?? "#64748b" }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-malam">
                        {s.fieldName}
                      </span>
                      <span className="block truncate text-xs text-tinta/70">
                        {shortRegion(s.districtName)}
                        {s.cityName ? ` · ${shortRegion(s.cityName)}` : ""}
                      </span>
                    </span>
                    <span className="text-right">
                      <span
                        className={cn(
                          "inline-block rounded-full px-2 py-0.5 text-xs font-bold",
                          s.level === "lonjakan"
                            ? "bg-ondel text-white"
                            : "bg-emas/25 text-[#8a5a00]",
                        )}
                      >
                        {s.weeklyAverage
                          ? `${(s.recent / usual).toFixed(1).replace(".", ",")}×`
                          : "baru"}
                      </span>
                      <span className="mt-0.5 block text-xs text-tinta/70 tabular-nums">
                        {nf.format(s.recent)} laporan
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

function Feed({
  items,
  total,
  fresh,
  activeCode,
  onPick,
}: {
  items: ReportListItem[] | undefined;
  total: number | undefined;
  fresh: ReadonlySet<string>;
  activeCode: string | null;
  onPick: (code: string) => void;
}) {
  // Re-rendered every second with the page clock, so "x menit yang lalu" stays current.
  return (
    <section className={cn(GLASS, "flex min-h-0 flex-1 flex-col")}>
      <PanelTitle
        icon={Radio}
        tone="text-[#1d4fd7] bg-[#eaf1ff]"
        title="Laporan masuk"
        aside={
          total !== undefined && (
            <span className="rounded-full bg-malam/[0.06] px-2 py-0.5 text-xs font-bold text-malam tabular-nums">
              {nf.format(total)}
            </span>
          )
        }
      />
      <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {!items ? (
          <div className="px-2">
            <Lines n={6} />
          </div>
        ) : !items.length ? (
          <p className="px-3 py-8 text-center text-sm text-tinta/70">
            Belum ada laporan di wilayah dan periode ini.
          </p>
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {items.map((r) => {
                const isNew = fresh.has(r.code);
                return (
                  <motion.li
                    key={r.code}
                    layout
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 34 }}
                  >
                    <button
                      type="button"
                      onClick={() => onPick(r.code)}
                      className={cn(
                        "group relative flex w-full items-start gap-3 rounded-xl p-2.5 text-left transition hover:bg-malam/[0.04]",
                        activeCode === r.code && "bg-malam/[0.06]",
                        isNew && "bg-emas/[0.12]",
                      )}
                    >
                      {r.urgency === "high" && (
                        <span className="absolute inset-y-2.5 left-0 w-1 rounded-full bg-ondel" />
                      )}
                      <CategoryIcon field={r.categoryField} color={r.categoryColor} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          {isNew && (
                            <span className="rounded bg-emas px-1.5 text-xs leading-4 font-extrabold text-[#0b1736]">
                              BARU
                            </span>
                          )}
                          <span className="truncate text-sm font-bold text-malam group-hover:text-ondel">
                            {r.title}
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-tinta/70">
                          {shortRegion(r.districtName ?? r.regionName)}
                          {r.categoryName ? ` · ${r.categoryName}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-xs font-semibold text-tinta/70">
                          {ago(r.createdAt)}
                        </span>
                        {r.urgency === "high" && (
                          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-ondel/10 px-1.5 py-0.5 text-xs font-bold text-ondel">
                            <Siren className="size-3" aria-hidden="true" /> Mendesak
                          </span>
                        )}
                      </span>
                    </button>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </div>
      <Link
        href="/admin/reports"
        className="mx-3 mb-3 flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-bold text-malam ring-1 ring-malam/10 transition hover:bg-malam/[0.04]"
      >
        Semua laporan <ChevronRight className="size-4" aria-hidden="true" />
      </Link>
    </section>
  );
}

function MobileStrip({ dash, late }: { dash: Dashboard | undefined; late: number | undefined }) {
  const t = dash?.totals;
  const items = [
    { label: "Masuk", value: t?.total },
    { label: "Mendesak", value: t?.urgentPending, red: true },
    { label: "Menunggu", value: t?.submitted },
    { label: "Lewat tenggat", value: late, red: true },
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
