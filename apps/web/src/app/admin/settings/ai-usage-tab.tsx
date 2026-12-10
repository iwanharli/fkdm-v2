"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  CircleCheck,
  CircleX,
  Coins,
  Cpu,
  MapPin,
  ReceiptText,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BAR_CURSOR, Empty, SegmentBar, SeriesTooltip } from "@/components/admin/charts";
import { StatTile } from "@/components/admin/stat-tile";
import { ListSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/form";
import { PagerBar } from "@/components/ui/pagination";
import { orpc } from "@/lib/api";
import { nf } from "@/lib/format";
import { cn } from "@/lib/utils";

/** "$6.28", "$0.0207": cents for big amounts, four decimals for tiny ones. */
const usd = (v: number) => `$${v >= 1 || v === 0 ? v.toFixed(2) : v.toFixed(4)}`;
const tokens = (v: number) =>
  v >= 1_000_000
    ? `${(v / 1_000_000).toFixed(1).replace(".", ",")} jt`
    : v >= 1000
      ? `${(v / 1000).toFixed(1).replace(".", ",")} rb`
      : nf.format(v);
const when = (d: Date) =>
  d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
const PURPOSE: Record<string, string> = {
  weekly: "Analisis mingguan",
  agency: "Brief instansi",
  issue: "Nama isu",
  test: "Uji koneksi",
};

/** AI spending: the provider balance, costs and every call. */
export function AiUsageTab() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const report = useQuery({
    ...orpc.admin.settings.aiUsage.queryOptions({ input: { page, pageSize } }),
    placeholderData: keepPreviousData,
  });
  const r = report.data;
  if (!r)
    return report.isError ? (
      <ErrorState error={report.error} onRetry={() => report.refetch()} />
    ) : (
      <div className="rounded-2xl bg-white ring-1 ring-malam/[0.07]">
        <ListSkeleton label="penggunaan AI" count={4} />
      </div>
    );

  const b = r.balance;
  const low = !!b && b.total < r.lowBalance;
  const runsLeft = b && r.avgWeeklyCost ? Math.floor(b.total / r.avgWeeklyCost) : null;
  const m = r.thisMonth;
  const okRate = m.calls ? Math.round((m.ok / m.calls) * 100) : null;
  const vsLast =
    r.lastMonth.costUsd > 0
      ? Math.round(((m.costUsd - r.lastMonth.costUsd) / r.lastMonth.costUsd) * 100)
      : null;
  const output = m.completionTokens - m.reasoningTokens;
  const inputMiss = m.promptTokens - m.cacheHitTokens;

  return (
    <div className="space-y-6">
      {/* Balance and headline numbers */}
      <div className="grid gap-6 xl:grid-cols-[24rem_minmax(0,1fr)]">
        <section
          className={cn(
            "relative overflow-hidden rounded-3xl p-6 text-white shadow-[0_24px_50px_-30px_rgba(11,23,54,0.7)]",
            low
              ? "bg-gradient-to-br from-[#7a1520] to-[#b0202f]"
              : "bg-gradient-to-br from-malam to-[#1c2f63]",
          )}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 size-56 rounded-full bg-emas/20 blur-2xl"
          />
          <div className="relative flex items-start justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-bold text-white/80">
              <Wallet className="size-5 text-emas" aria-hidden="true" /> Saldo DeepSeek
            </p>
            <button
              type="button"
              onClick={() => report.refetch()}
              disabled={report.isFetching}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white/80 ring-1 ring-white/20 transition hover:bg-white/10 disabled:opacity-60"
            >
              {report.isFetching ? (
                <Spinner className="size-3.5" />
              ) : (
                <RefreshCw className="size-3.5" aria-hidden="true" />
              )}
              Perbarui
            </button>
          </div>
          {b ? (
            <>
              <p className="relative mt-4 text-5xl font-extrabold tracking-tight tabular-nums">
                {usd(b.total)}
                <span className="ml-2 text-base font-bold text-white/60">{b.currency}</span>
              </p>
              <p className="relative mt-1 text-sm text-white/70">
                Isi ulang {usd(b.toppedUp)}
                {b.granted > 0 && ` · bonus ${usd(b.granted)}`}
              </p>
              {runsLeft !== null && (
                <p className="relative mt-4 rounded-2xl bg-white/10 px-4 py-3 text-sm ring-1 ring-white/15">
                  Cukup untuk sekitar <b className="text-emas">{nf.format(runsLeft)} analisis</b>{" "}
                  lagi pada biaya rata-rata {usd(r.avgWeeklyCost ?? 0)} per analisis.
                </p>
              )}
              {low && (
                <p className="relative mt-3 flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-3 text-sm font-bold">
                  <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                  Saldo di bawah {usd(r.lowBalance)}. Isi ulang di platform.deepseek.com.
                </p>
              )}
              {!b.available && (
                <p className="relative mt-3 text-sm font-bold text-[#ffb4b4]">
                  DeepSeek menandai akun tidak tersedia untuk dipakai.
                </p>
              )}
              <p className="relative mt-4 text-xs text-white/55">
                {b.live ? "Dibaca langsung" : "Pembacaan terakhir"} {when(b.at)} WIB
                {r.balanceError && !b.live && ` · ${r.balanceError}`}
              </p>
            </>
          ) : (
            <p className="relative mt-4 text-sm text-white/75">
              {r.balanceError ?? "Saldo belum pernah dibaca."}
            </p>
          )}
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          <StatTile
            index={0}
            icon={Coins}
            tone="amber"
            label="Biaya bulan ini (perkiraan)"
            value={0}
            text={usd(m.costUsd)}
            note={
              vsLast === null
                ? `bulan lalu ${usd(r.lastMonth.costUsd)}`
                : `${vsLast > 0 ? "+" : ""}${vsLast}% dari bulan lalu (${usd(r.lastMonth.costUsd)})`
            }
          />
          <StatTile
            index={1}
            icon={ReceiptText}
            tone="red"
            label="Terpakai dari saldo bulan ini"
            value={0}
            text={usd(r.spentThisMonth)}
            note="selisih saldo antar pembacaan (isi ulang tidak dihitung)"
          />
          <StatTile
            index={2}
            icon={Activity}
            tone="blue"
            label="Panggilan AI bulan ini"
            value={m.calls}
            note={
              okRate === null
                ? "belum ada panggilan"
                : `${okRate}% berhasil · ${m.calls - m.ok} gagal`
            }
          />
          <StatTile
            index={3}
            icon={Cpu}
            tone="violet"
            label="Rata-rata per analisis"
            value={0}
            text={r.avgWeeklyCost === null ? "-" : usd(r.avgWeeklyCost)}
            note={`90 hari terakhir · model aktif ${r.model}`}
          />
        </div>
      </div>

      {/* Trends */}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card icon={Coins} title="Biaya harian" subtitle="30 hari terakhir, perkiraan dari token">
          {r.daily.some((d) => d.calls) ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%" debounce={200}>
                <BarChart
                  data={r.daily.map((d) => ({
                    ...d,
                    label: d.day.slice(8) + "/" + d.day.slice(5, 7),
                  }))}
                  margin={{ top: 8, right: 8, bottom: 0, left: -6 }}
                >
                  <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={{ stroke: "var(--chart-grid)" }}
                    tick={{ fill: "#6b6b7b", fontSize: 11 }}
                    minTickGap={12}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "#6b6b7b", fontSize: 11 }}
                    tickFormatter={(v: number) => usd(v)}
                    width={64}
                  />
                  <Tooltip
                    cursor={BAR_CURSOR}
                    content={<SeriesTooltip format={usd} total={false} />}
                  />
                  <Bar
                    dataKey="costUsd"
                    name="Biaya"
                    fill="#f2a600"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={22}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty />
          )}
        </Card>
        <Card
          icon={Wallet}
          title="Riwayat saldo"
          subtitle="Dibaca sebelum dan sesudah setiap analisis, saat uji, dan saat halaman ini dibuka"
        >
          {r.balanceHistory.length > 1 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%" debounce={200}>
                <AreaChart
                  data={r.balanceHistory.map((h) => ({
                    total: h.total,
                    label: h.at.toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "short",
                      timeZone: "Asia/Jakarta",
                    }),
                    when: when(h.at),
                  }))}
                  margin={{ top: 8, right: 8, bottom: 0, left: -6 }}
                >
                  <defs>
                    <linearGradient id="bal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#257de0" stopOpacity={0.3} />
                      <stop offset="1" stopColor="#257de0" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={{ stroke: "var(--chart-grid)" }}
                    tick={{ fill: "#6b6b7b", fontSize: 11 }}
                    minTickGap={16}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "#6b6b7b", fontSize: 11 }}
                    tickFormatter={(v: number) => usd(v)}
                    domain={["auto", "auto"]}
                    tickCount={3}
                    allowDecimals
                    width={64}
                  />
                  <Tooltip
                    cursor={{ stroke: "#8a93a6", strokeWidth: 1 }}
                    content={({ active, payload }) => (
                      <SeriesTooltip
                        active={active}
                        payload={payload}
                        label={payload?.[0]?.payload?.when}
                        format={usd}
                        total={false}
                      />
                    )}
                  />
                  <Area
                    type="stepAfter"
                    dataKey="total"
                    stroke="#257de0"
                    strokeWidth={2}
                    fill="url(#bal)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-16 text-center text-sm text-tinta/65">
              Riwayat saldo muncul setelah ada dua pembacaan.
            </p>
          )}
        </Card>
      </div>

      {/* Tokens and regions */}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card
          icon={Cpu}
          title="Komposisi token bulan ini"
          subtitle="Token output termasuk token penalaran model"
        >
          {m.calls ? (
            <>
              <SegmentBar
                segments={[
                  {
                    key: "miss",
                    label: "Input baru (cache miss)",
                    count: inputMiss,
                    color: "#257de0",
                  },
                  {
                    key: "hit",
                    label: "Input dari cache (lebih murah)",
                    count: m.cacheHitTokens,
                    color: "#00b894",
                  },
                  { key: "out", label: "Output jawaban", count: output, color: "#f2a600" },
                  {
                    key: "reason",
                    label: "Output penalaran",
                    count: m.reasoningTokens,
                    color: "#6a4ce2",
                  },
                ]}
              />
              <p className="mt-4 text-sm text-tinta/70">
                Total {tokens(m.promptTokens + m.completionTokens)} token. Penalaran memakai{" "}
                {m.completionTokens
                  ? Math.round((m.reasoningTokens / m.completionTokens) * 100)
                  : 0}
                % dari output; token output paling mahal.
              </p>
            </>
          ) : (
            <Empty />
          )}
        </Card>
        <Card icon={MapPin} title="Per wilayah bulan ini" subtitle="Analisis mingguan saja" flush>
          {r.byScope.length ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#eef1f7] text-left text-xs font-bold text-tinta/70 [&_th]:px-5 [&_th]:py-2.5">
                  <th>Wilayah</th>
                  <th className="text-right">Analisis</th>
                  <th className="text-right">Token</th>
                  <th className="text-right">Biaya</th>
                </tr>
              </thead>
              <tbody>
                {r.byScope.map((x) => (
                  <tr key={x.name} className="border-t border-malam/[0.06]">
                    <td className="px-5 py-2.5 font-semibold text-malam">{x.name}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums">{x.calls}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums">{tokens(x.tokens)}</td>
                    <td className="px-5 py-2.5 text-right font-bold tabular-nums">
                      {usd(x.costUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="p-6">
              <Empty />
            </div>
          )}
        </Card>
      </div>

      {/* Every call */}
      <Card
        icon={ReceiptText}
        title="Riwayat panggilan AI"
        subtitle={`${nf.format(r.allTime.calls)} panggilan sepanjang waktu · ${usd(r.allTime.costUsd)} · ${tokens(r.allTime.promptTokens + r.allTime.completionTokens)} token`}
        flush
      >
        {r.recent.items.length ? (
          <div className="scroll-quiet overflow-x-auto">
            <table className="w-full min-w-[960px] text-sm">
              <thead>
                <tr className="bg-[#eef1f7] text-left text-xs font-bold text-tinta/70 [&_th]:px-4 [&_th]:py-2.5">
                  <th>Waktu</th>
                  <th>Tujuan</th>
                  <th>Wilayah · pekan</th>
                  <th>Model</th>
                  <th className="text-right">Input</th>
                  <th className="text-right">Output (penalaran)</th>
                  <th className="text-right">Durasi</th>
                  <th className="text-right">Biaya</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody className={cn("transition-opacity", report.isPlaceholderData && "opacity-60")}>
                {r.recent.items.map((x) => (
                  <tr key={x.id} className="border-t border-malam/[0.06] hover:bg-krem/40">
                    <td className="px-4 py-2.5 whitespace-nowrap text-tinta/80">{when(x.at)}</td>
                    <td className="px-4 py-2.5">
                      <span className="font-semibold text-malam">
                        {PURPOSE[x.purpose] ?? x.purpose}
                      </span>
                      {x.actor && (
                        <span className="block text-xs text-tinta/60">oleh {x.actor}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-tinta/80">
                      {x.purpose !== "test"
                        ? `${x.scope?.replace("Kota Administrasi ", "").replace("Kabupaten Administrasi ", "Kab. ") ?? "Seluruh Jakarta"}${x.weekStart ? ` · ${x.weekStart}` : ""}`
                        : "-"}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-tinta/70">{x.model}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {nf.format(x.promptTokens)}
                      {x.cacheHitTokens > 0 && (
                        <span className="block text-xs text-[#00876b]">
                          {nf.format(x.cacheHitTokens)} cache
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {nf.format(x.completionTokens)}
                      {x.reasoningTokens > 0 && (
                        <span className="block text-xs text-[#6a4ce2]">
                          {nf.format(x.reasoningTokens)} penalaran
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap tabular-nums">
                      {(x.durationMs / 1000).toFixed(1).replace(".", ",")} dtk
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold text-malam tabular-nums">
                      {usd(x.costUsd)}
                    </td>
                    <td className="px-4 py-2.5">
                      {x.ok ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-kelapa/12 px-2 py-0.5 text-xs font-bold text-[#1d6b4c]">
                          <CircleCheck className="size-3.5" aria-hidden="true" /> Berhasil
                        </span>
                      ) : (
                        <span
                          title={x.error ?? ""}
                          className="inline-flex max-w-56 items-center gap-1 truncate rounded-full bg-ondel/10 px-2 py-0.5 text-xs font-bold text-ondel"
                        >
                          <CircleX className="size-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{x.error ?? "Gagal"}</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-6">
            <Empty />
          </div>
        )}
        <div className="px-4 pb-4">
          <PagerBar
            page={r.recent.page}
            pageSize={r.recent.pageSize}
            total={r.recent.total}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n);
              setPage(1);
            }}
            sizes={[20, 50, 100]}
            noun="panggilan"
            loading={report.isPlaceholderData}
          />
        </div>
      </Card>
    </div>
  );
}
