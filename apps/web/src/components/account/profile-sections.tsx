"use client";

import { DEFAULT_PREFS, type NotificationPrefs } from "@fkdm/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlarmClock,
  ArrowRight,
  BellRing,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  Clock,
  Download,
  FileText,
  Flame,
  History,
  Inbox,
  KeyRound,
  LogIn,
  Mail,
  MessageSquare,
  Monitor,
  Moon,
  Save,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Timer,
  Trophy,
  UserRound,
  Users,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { BAR_CURSOR, SeriesTooltip } from "@/components/admin/charts";
import { StatTile } from "@/components/admin/stat-tile";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { inputClass, Spinner } from "@/components/ui/form";
import { PagerBar } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Toast, useToast } from "@/components/ui/toast";
import { apiErrorMessage, orpc } from "@/lib/api";
import { ago, nf } from "@/lib/format";
import { cn } from "@/lib/utils";

const hours = (h: number | null) =>
  h === null
    ? "-"
    : h < 1
      ? `${Math.max(1, Math.round(h * 60))} mnt`
      : h < 48
        ? `${Math.round(h)} jam`
        : `${Math.round(h / 24)} hari`;

// ---------------- Staff: own reviews ----------------

export function PerformanceSection() {
  const q = useQuery(orpc.profile.performance.queryOptions());
  const d = q.data;
  if (!d)
    return q.isError ? (
      <ErrorState error={q.error} onRetry={() => q.refetch()} compact />
    ) : (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-36 rounded-3xl" />
        ))}
      </div>
    );
  const decided = d.all.accepted + d.all.rejected;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          index={0}
          icon={ClipboardCheck}
          tone="blue"
          label="Tinjauan bulan ini"
          value={d.month.reviewed}
          note={`${nf.format(d.month.accepted)} diterima · ${nf.format(d.month.rejected)} ditolak`}
        />
        <StatTile
          index={1}
          icon={Sparkles}
          tone="green"
          label="Total tinjauan"
          value={d.all.reviewed}
          note={
            decided
              ? `${Math.round((d.all.accepted / decided) * 100)}% diterima`
              : "belum ada tinjauan"
          }
        />
        <StatTile
          index={2}
          icon={Timer}
          tone="amber"
          label="Median waktu tinjau"
          value={0}
          text={hours(d.medianHours)}
          note="dari laporan masuk sampai Anda putuskan"
        />
        <StatTile
          index={3}
          icon={AlarmClock}
          tone={d.onTimeRate !== null && d.onTimeRate < 70 ? "red" : "violet"}
          label="Tepat waktu"
          value={0}
          text={d.onTimeRate === null ? "-" : `${d.onTimeRate}%`}
          note="tinjauan dalam tenggat"
        />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Card icon={History} title="Tinjauan per pekan" subtitle="12 pekan terakhir">
          {/* Fills the card, which stretches to the queue card beside it. */}
          <div className="relative h-full min-h-44">
            {d.weekly.every((w) => w.count === 0) && (
              <p className="absolute inset-x-0 top-1/3 text-center text-sm text-tinta/55">
                Belum ada tinjauan dalam 12 pekan terakhir.
              </p>
            )}
            <ResponsiveContainer width="100%" height="100%" debounce={200}>
              <BarChart
                data={d.weekly.map((w) => ({
                  ...w,
                  label: new Date(`${w.weekStart}T00:00:00Z`).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  }),
                }))}
                margin={{ top: 4, right: 4, bottom: 0, left: 4 }}
              >
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={{ stroke: "var(--chart-grid)" }}
                  tick={{ fill: "#6b6b7b", fontSize: 11 }}
                  minTickGap={10}
                />
                <Tooltip cursor={BAR_CURSOR} content={<SeriesTooltip total={false} />} />
                <Bar
                  dataKey="count"
                  name="Tinjauan"
                  fill="var(--chart-ink)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card
          icon={Clock}
          title="Antrean wilayah Anda"
          subtitle="Laporan yang menunggu keputusan"
          flush
        >
          <div className="flex h-full flex-col gap-2.5 p-5">
            <QueueRow
              icon={Inbox}
              label="Menunggu tinjauan"
              hint="belum diputuskan"
              value={d.queue.waiting}
              tone="bg-[#1f6fd1]/12 text-[#1f6fd1]"
            />
            <QueueRow
              icon={Flame}
              label="Mendesak"
              hint="urgensi tinggi"
              value={d.queue.urgent}
              tone="bg-ondel/12 text-ondel"
              alert={d.queue.urgent > 0}
            />
            <QueueRow
              icon={AlarmClock}
              label="Lewat tenggat"
              hint="melewati batas tinjau"
              value={d.queue.late}
              tone="bg-emas/20 text-[#8a5a00]"
              alert={d.queue.late > 0}
            />
            <Link
              href="/admin/queue"
              className="group mt-auto inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emas px-4 py-2.5 text-sm font-bold text-malam transition hover:brightness-105"
            >
              Buka Perlu Tindakan
              <ArrowRight
                className="size-4 transition group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}

function QueueRow({
  icon: Icon,
  label,
  hint,
  value,
  tone,
  alert = false,
}: {
  icon: typeof Clock;
  label: string;
  hint: string;
  value: number;
  tone: string;
  alert?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-krem/50 px-3.5 py-3 ring-1 ring-malam/[0.06]">
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", tone)}>
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-sm text-malam">{label}</b>
        <span className="block truncate text-xs text-tinta/60">{hint}</span>
      </span>
      <span
        className={cn("text-2xl font-extrabold tabular-nums", alert ? "text-ondel" : "text-malam")}
      >
        {nf.format(value)}
      </span>
    </div>
  );
}

// ---------------- Pelapor: own reports ----------------

export function MyReportsStats() {
  const q = useQuery(orpc.profile.reports.queryOptions());
  const d = q.data;
  if (!d) return <Skeleton className="h-24 w-full rounded-2xl bg-white/10" />;
  const decided = d.accepted + d.rejected;
  const items = [
    { label: "Laporan", value: nf.format(d.total), note: `${nf.format(d.thisMonth)} bulan ini` },
    {
      label: "Diterima",
      value: nf.format(d.accepted),
      note: decided ? `${Math.round((d.accepted / decided) * 100)}% dari yang diputuskan` : "-",
    },
    { label: "Menunggu", value: nf.format(d.waiting), note: "belum ditinjau petugas" },
    {
      label: "Peringkat",
      value: d.rank ? `#${d.rank}` : "-",
      note: d.rank
        ? `dari ${nf.format(d.rankOf)} pelapor di kota Anda`
        : "kirim laporan untuk masuk peringkat",
    },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((x, i) => (
        <motion.div
          key={x.label}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 + i * 0.06 }}
          className="rounded-2xl bg-white/[0.07] px-4 py-3 ring-1 ring-white/10"
        >
          <p className="flex items-center gap-1.5 text-xs font-bold text-white/65">
            {x.label === "Peringkat" && (
              <Trophy className="size-3.5 text-emas" aria-hidden="true" />
            )}
            {x.label}
          </p>
          <p className="mt-0.5 text-2xl font-extrabold tabular-nums">{x.value}</p>
          <p className="truncate text-[11px] text-white/55">{x.note}</p>
        </motion.div>
      ))}
    </div>
  );
}

// ---------------- Security overview ----------------

export function SecurityOverview() {
  const q = useQuery(orpc.profile.security.queryOptions());
  const d = q.data;
  if (!d)
    return q.isError ? (
      <ErrorState error={q.error} onRetry={() => q.refetch()} compact />
    ) : (
      <Skeleton className="h-64 w-full rounded-3xl" />
    );
  const passwordAge = d.passwordChangedAt
    ? Math.floor((Date.now() - d.passwordChangedAt.getTime()) / 86_400_000)
    : null;
  const checks = [
    {
      ok: d.twoFactor,
      label: "Verifikasi dua langkah aktif",
      hint: d.twoFactor
        ? "Kode dari aplikasi autentikator diminta saat masuk."
        : "Aktifkan di Pengaturan › Login dan keamanan.",
      weight: 45,
    },
    {
      ok: !d.hasPassword || (passwordAge !== null && passwordAge <= 180),
      label: d.hasPassword ? "Kata sandi diganti dalam 6 bulan terakhir" : "Masuk dengan Google",
      hint: d.hasPassword
        ? passwordAge === null
          ? "Belum pernah diganti sejak akun dibuat."
          : `Terakhir diganti ${passwordAge} hari lalu.`
        : "Akun ini tidak memakai kata sandi.",
      weight: 30,
    },
    {
      ok: d.activeSessions <= 3,
      label: "Perangkat yang masuk terkendali",
      hint: `${d.activeSessions} perangkat sedang masuk${d.activeSessions > 3 ? "; keluarkan yang tidak dikenal" : ""}.`,
      weight: 25,
    },
  ];
  const score = checks.reduce((a, c) => a + (c.ok ? c.weight : 0), 0);
  const tone = score >= 85 ? "#2fc28a" : score >= 55 ? "#f8b52c" : "#d62839";
  const r = 42;
  const c = 2 * Math.PI * r;

  // Back-to-back sign-ins from the same device and IP fold into one row.
  const logins: {
    device: string | null;
    ip: string | null;
    last: Date;
    first: Date;
    count: number;
  }[] = [];
  for (const l of d.logins) {
    const prev = logins.at(-1);
    if (prev && prev.device === l.device && prev.ip === l.ip) {
      prev.count++;
      prev.first = l.at;
    } else logins.push({ device: l.device, ip: l.ip, last: l.at, first: l.at, count: 1 });
  }
  const stamp = (x: Date) =>
    x.toLocaleString("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    });

  return (
    <Card icon={ShieldCheck} title="Keamanan akun" subtitle="Skor, pemeriksaan, dan riwayat masuk">
      <div className="flex flex-col gap-5 md:flex-row md:items-center">
        <div className="relative grid size-24 shrink-0 place-items-center self-center">
          <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle cx="50" cy="50" r={r} fill="none" stroke="var(--chart-grid)" strokeWidth="9" />
            <motion.circle
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={tone}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={c}
              initial={{ strokeDashoffset: c }}
              animate={{ strokeDashoffset: c * (1 - score / 100) }}
              transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
          <p className="text-center leading-none">
            <span className="text-2xl font-extrabold text-malam tabular-nums">{score}</span>
            <span className="block text-[11px] text-tinta/60">dari 100</span>
          </p>
        </div>
        <ul className="grid flex-1 gap-3 sm:grid-cols-3">
          {checks.map((ch) => (
            <li
              key={ch.label}
              className={cn(
                "flex gap-2.5 rounded-2xl p-3.5 ring-1",
                ch.ok ? "bg-kelapa/[0.08] ring-kelapa/20" : "bg-[#d97706]/[0.07] ring-[#d97706]/20",
              )}
            >
              {ch.ok ? (
                <CheckCircle2
                  className="mt-0.5 size-5 shrink-0 text-[#1d8a5c]"
                  aria-hidden="true"
                />
              ) : (
                <CircleAlert className="mt-0.5 size-5 shrink-0 text-[#d97706]" aria-hidden="true" />
              )}
              <span className="min-w-0">
                <b className="block text-sm leading-snug text-malam">{ch.label}</b>
                <span className="mt-0.5 block text-xs text-tinta/65">{ch.hint}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-5 border-t border-malam/[0.08] pt-4">
        <p className="mb-2.5 flex items-center gap-2 text-sm font-bold text-malam">
          <LogIn className="size-4 text-tinta/60" aria-hidden="true" /> Riwayat masuk
          <span className="font-medium text-tinta/55">10 kali terakhir</span>
        </p>
        {logins.length ? (
          <ul className="grid gap-2.5 md:grid-cols-2">
            {logins.map((l, i) => {
              const Icon = /android|ios|iphone|ipad/i.test(l.device ?? "") ? Smartphone : Monitor;
              return (
                <li
                  key={l.last.toISOString()}
                  className="flex items-center gap-3 rounded-2xl bg-krem/50 px-3.5 py-2.5 ring-1 ring-malam/[0.06]"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-malam/[0.06] text-malam/70">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <b className="truncate text-sm text-malam">
                        {l.device ?? "Perangkat tidak dikenal"}
                      </b>
                      {l.count > 1 && (
                        <span className="shrink-0 rounded-full bg-malam/[0.07] px-2 py-0.5 text-[11px] font-bold text-malam/70 tabular-nums">
                          {l.count}x
                        </span>
                      )}
                    </span>
                    <span className="block truncate text-xs text-tinta/60">
                      {l.count > 1
                        ? `${stamp(l.first)} - ${dayKey(l.first) === dayKey(l.last) ? clock(l.last) : stamp(l.last)}`
                        : stamp(l.last)}{" "}
                      WIB
                      {l.ip && ` · IP ${l.ip}`}
                    </span>
                  </span>
                  {i === 0 && (
                    <span className="shrink-0 rounded-full bg-kelapa/12 px-2 py-0.5 text-xs font-bold text-[#1d6b4c]">
                      Terbaru
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-3 text-sm text-tinta/65">
            Riwayat mulai tercatat pada saat masuk berikutnya.
          </p>
        )}
      </div>
    </Card>
  );
}

// ---------------- Activity ----------------

const KIND_ICON: Record<string, typeof FileText> = {
  "report.created": FileText,
  "report.comment": MessageSquare,
  "report.status_changed": ClipboardCheck,
  "report.assigned": Sparkles,
  "report.unassigned": XCircle,
  "auth.sign_in": LogIn,
};
/** Icons by action family when there is no exact one. */
const PREFIX_ICON: [string, typeof FileText][] = [
  ["export.", Download],
  ["attachment.", Download],
  ["settings.", Settings],
  ["profile.", UserRound],
  ["user.", Users],
  ["auth.", KeyRound],
];
const KIND_TONE: Record<string, string> = {
  "report.created": "bg-[#1f6fd1]/12 text-[#1f6fd1]",
  "report.comment": "bg-[#7a4fd6]/12 text-[#7a4fd6]",
  "report.status_changed": "bg-kelapa/15 text-[#1d6b4c]",
  "auth.sign_in": "bg-malam/[0.06] text-malam/70",
};
const PREFIX_TONE: [string, string][] = [
  ["export.", "bg-[#0f8a8a]/12 text-[#0f7676]"],
  ["attachment.", "bg-[#0f8a8a]/12 text-[#0f7676]"],
  ["profile.", "bg-[#7a4fd6]/12 text-[#7a4fd6]"],
  ["user.", "bg-[#1f6fd1]/12 text-[#1f6fd1]"],
];

type ActivityItem = {
  at: Date;
  kind: string;
  title: string;
  detail?: string | null;
  url?: string | null;
};
const WIB = "Asia/Jakarta";
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: WIB });
const clock = (d: Date) =>
  d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: WIB });

/** Groups a page by WIB day, folding back-to-back repeats (same action, same detail) into one row. */
export function groupActivity<T extends ActivityItem>(items: T[], now = new Date()) {
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000));
  const days: {
    key: string;
    label: string;
    date: string;
    rows: { item: T; count: number; first: Date }[];
  }[] = [];
  for (const it of items) {
    const key = dayKey(it.at);
    let day = days.at(-1);
    if (day?.key !== key) {
      day = {
        key,
        label: key === today ? "Hari ini" : key === yesterday ? "Kemarin" : "",
        date: it.at.toLocaleDateString("id-ID", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: WIB,
        }),
        rows: [],
      };
      days.push(day);
    }
    const last = day.rows.at(-1);
    if (
      last &&
      last.item.kind === it.kind &&
      last.item.title === it.title &&
      (last.item.detail ?? "") === (it.detail ?? "") &&
      (last.item.url ?? "") === (it.url ?? "")
    ) {
      last.count++;
      last.first = it.at; // newest first, so the later item is the earlier time
    } else day.rows.push({ item: it, count: 1, first: it.at });
  }
  return days;
}

export function ActivityTimeline() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const q = useQuery({
    ...orpc.profile.activity.queryOptions({ input: { page, pageSize } }),
    placeholderData: keepPreviousData,
  });
  const d = q.data;
  if (!d)
    return q.isError ? (
      <ErrorState error={q.error} onRetry={() => q.refetch()} />
    ) : (
      <Skeleton className="h-96 w-full rounded-3xl" />
    );
  const days = groupActivity(d.items);
  return (
    <Card
      icon={History}
      title="Aktivitas saya"
      subtitle={`${nf.format(d.total)} aktivitas tercatat`}
    >
      {!d.items.length ? (
        <p className="py-10 text-center text-sm text-tinta/65">Belum ada aktivitas tercatat.</p>
      ) : (
        <div className={cn("space-y-6 transition-opacity", q.isPlaceholderData && "opacity-60")}>
          {days.map((day) => (
            <section key={day.key}>
              <div className="mb-2.5 flex items-baseline justify-between gap-3 px-1">
                <h3 className="text-sm font-bold text-malam">
                  {day.label || day.date}
                  {day.label && <span className="ml-2 font-medium text-tinta/55">{day.date}</span>}
                </h3>
                <span className="shrink-0 text-xs font-semibold text-tinta/55 tabular-nums">
                  {nf.format(day.rows.reduce((n, r) => n + r.count, 0))} aktivitas
                </span>
              </div>
              <ol className="divide-y divide-malam/[0.06] overflow-hidden rounded-2xl bg-krem/40 ring-1 ring-malam/[0.06]">
                {day.rows.map(({ item: it, count, first }, i) => {
                  const Icon =
                    KIND_ICON[it.kind] ??
                    PREFIX_ICON.find(([p]) => it.kind.startsWith(p))?.[1] ??
                    BellRing;
                  const tone =
                    KIND_TONE[it.kind] ??
                    PREFIX_TONE.find(([p]) => it.kind.startsWith(p))?.[1] ??
                    "bg-emas/20 text-[#8a5a00]";
                  const time =
                    count > 1 && clock(first) !== clock(it.at)
                      ? `${clock(first)} - ${clock(it.at)}`
                      : clock(it.at);
                  const body = (
                    <>
                      <span
                        className={cn("grid size-9 shrink-0 place-items-center rounded-xl", tone)}
                      >
                        <Icon className="size-[18px]" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <b className="truncate text-sm text-malam">{it.title}</b>
                          {count > 1 && (
                            <span className="shrink-0 rounded-full bg-malam/[0.07] px-2 py-0.5 text-[11px] font-bold text-malam/70 tabular-nums">
                              {count}x
                            </span>
                          )}
                        </span>
                        {it.detail && (
                          <span className="mt-0.5 block truncate text-[13px] text-tinta/65">
                            {it.detail}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-sm font-semibold text-malam/80 tabular-nums">
                          {time}
                        </span>
                        <span className="block text-[11px] text-tinta/50">{ago(it.at)}</span>
                      </span>
                    </>
                  );
                  const row = "flex items-center gap-3.5 px-4 py-3";
                  return (
                    <motion.li
                      key={`${it.at.toISOString()}-${it.kind}-${it.title}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i, 8) * 0.025 }}
                    >
                      {it.url ? (
                        <Link href={it.url} className={cn(row, "transition hover:bg-white/70")}>
                          {body}
                        </Link>
                      ) : (
                        <div className={row}>{body}</div>
                      )}
                    </motion.li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
      <div className="mt-6">
        <PagerBar
          page={d.page}
          pageSize={d.pageSize}
          total={d.total}
          onPageChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
          sizes={[20, 50]}
          noun="aktivitas"
          loading={q.isPlaceholderData}
        />
      </div>
    </Card>
  );
}

// ---------------- Notification preferences ----------------

function Toggle({
  checked,
  onChange,
  icon: Icon,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  icon: typeof Mail;
  label: string;
  hint: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-4 rounded-2xl bg-krem/50 p-4 ring-1 ring-malam/[0.06]">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-malam shadow-sm">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-sm text-malam">{label}</b>
        <span className="text-sm text-tinta/70">{hint}</span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative mt-2 h-6 w-11 shrink-0 rounded-full bg-malam/20 transition peer-checked:bg-kelapa peer-focus-visible:ring-2 peer-focus-visible:ring-emas after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5"
      />
    </label>
  );
}

/** Which emails to receive and when push stays quiet; fields depend on the role. */
export function PrefsForm({ userRole: role, part }: { userRole: string; part: "email" | "quiet" }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const q = useQuery(orpc.profile.prefs.queryOptions());
  const save = useMutation(orpc.profile.savePrefs.mutationOptions());
  const [p, setP] = useState<NotificationPrefs | null>(null);
  useEffect(() => {
    if (q.data && !p) setP(q.data);
  }, [q.data, p]);
  if (!p) return <Skeleton className="h-80 w-full rounded-3xl" />;
  const staff = role !== "member";

  async function submit() {
    if (!p) return;
    try {
      const next = await save.mutateAsync(p);
      queryClient.setQueryData(orpc.profile.prefs.queryKey(), next);
      toast.show(part === "email" ? "Pengaturan email disimpan." : "Jam tenang disimpan.");
    } catch (e) {
      toast.show(apiErrorMessage(e));
    }
  }

  return (
    <div className="max-w-3xl space-y-4">
      {part === "email" && (
        <Card icon={Mail} title="Email" subtitle="Notifikasi di aplikasi tetap selalu muncul">
          <div className="space-y-3">
            {staff && role !== "viewer" && (
              <Toggle
                icon={BellRing}
                checked={p.emailUrgent}
                onChange={(emailUrgent) => setP({ ...p, emailUrgent })}
                label="Laporan mendesak"
                hint="Email setiap ada laporan mendesak baru di wilayah Anda."
              />
            )}
            {role === "viewer" && (
              <Toggle
                icon={Sparkles}
                checked={p.emailDaily}
                onChange={(emailDaily) => setP({ ...p, emailDaily })}
                label="Ringkasan harian"
                hint="Email ringkasan laporan kemarin setiap pagi pukul 06.30 WIB."
              />
            )}
            {!staff && (
              <Toggle
                icon={ClipboardCheck}
                checked={p.emailReviewed}
                onChange={(emailReviewed) => setP({ ...p, emailReviewed })}
                label="Keputusan laporan"
                hint="Email ketika laporan Anda diterima atau ditolak petugas."
              />
            )}
            {staff && role === "superadmin" && (
              <p className="rounded-xl bg-[#eaf1ff] px-4 py-3 text-xs text-malam/75">
                Alamat email jaga untuk laporan mendesak diatur di Pengaturan sistem › Penerima
                Laporan Mendesak.
              </p>
            )}
          </div>
        </Card>
      )}
      {part === "quiet" && (
        <Card
          icon={Moon}
          title="Jam tenang"
          subtitle="Tanpa notifikasi push di ponsel atau peramban"
        >
          <div className="space-y-4">
            <Toggle
              icon={Moon}
              checked={p.quiet.enabled}
              onChange={(enabled) => setP({ ...p, quiet: { ...p.quiet, enabled } })}
              label="Aktifkan jam tenang"
              hint="Push tidak dikirim pada jam ini (WIB). Notifikasinya tetap ada di aplikasi."
            />
            <div
              className={cn(
                "grid grid-cols-2 gap-3 transition-opacity",
                !p.quiet.enabled && "pointer-events-none opacity-50",
              )}
            >
              <label className="text-sm font-bold text-malam">
                Mulai
                <input
                  type="time"
                  value={p.quiet.start}
                  onChange={(e) =>
                    setP({
                      ...p,
                      quiet: { ...p.quiet, start: e.target.value || DEFAULT_PREFS.quiet.start },
                    })
                  }
                  className={cn(inputClass, "mt-1.5 py-2.5 text-sm")}
                />
              </label>
              <label className="text-sm font-bold text-malam">
                Selesai
                <input
                  type="time"
                  value={p.quiet.end}
                  onChange={(e) =>
                    setP({
                      ...p,
                      quiet: { ...p.quiet, end: e.target.value || DEFAULT_PREFS.quiet.end },
                    })
                  }
                  className={cn(inputClass, "mt-1.5 py-2.5 text-sm")}
                />
              </label>
            </div>
            <p className="text-xs text-tinta/60">
              Push per perangkat diaktifkan dari halaman Notifikasi pada perangkat itu.
            </p>
          </div>
        </Card>
      )}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={submit}
          disabled={save.isPending}
          className={buttonClass.primary}
        >
          {save.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <Save className="size-4" aria-hidden="true" />
          )}
          Simpan
        </button>
      </div>
      <Toast message={toast.message} />
    </div>
  );
}
