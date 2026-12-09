// Page-shaped loading placeholders: each mirrors its page's real layout so nothing jumps when
// the data arrives (see globals.css .skeleton and .appear).
import { FkdmLogo } from "@/components/landing/logo";
import { Loading, Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const card = "rounded-2xl bg-white shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]";
const rows = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Card with the blue-grey title bar of components/ui/card.tsx. */
function TitledCard({
  className,
  children,
  bodyClass,
}: {
  className?: string;
  children?: React.ReactNode;
  bodyClass?: string;
}) {
  return (
    <div className={cn(card, "overflow-hidden rounded-3xl", className)}>
      <div className="flex h-16 items-center gap-2.5 border-b border-malam/[0.08] bg-[#eef1f7] px-6">
        <Skeleton className="size-9 rounded-xl" />
        <Skeleton className="h-3.5 w-36" />
      </div>
      <div className={cn("p-6", bodyClass)}>{children}</div>
    </div>
  );
}

function TableRows({ count = 8, cols = 5 }: { count?: number; cols?: number }) {
  return (
    <div className={cn(card, "overflow-hidden")}>
      <div className="flex h-12 items-center gap-6 border-b border-malam/[0.08] bg-[#eef1f7] px-5">
        {rows(cols).map((i) => (
          <Skeleton key={i} className={cn("h-3", i === 0 ? "w-40" : "w-20")} />
        ))}
      </div>
      {rows(count).map((i) => (
        <div
          key={i}
          className="flex items-center gap-4 border-b border-malam/[0.06] px-5 py-3.5 last:border-0"
        >
          <Skeleton className="size-10 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton
              className={cn("h-3.5", i % 3 === 0 ? "w-3/5" : i % 3 === 1 ? "w-2/5" : "w-1/2")}
            />
            <Skeleton className="h-2.5 w-1/4" />
          </div>
          {rows(cols - 2).map((j) => (
            <Skeleton key={j} className="hidden h-3 w-20 lg:block" />
          ))}
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

// ---------------- Shells ----------------

export function AdminShellSkeleton() {
  // Same frame as AdminShell (sidebar, top bar, padding) so the real shell replaces it without
  // a jump; the content stays empty until the page shows its own skeleton.
  return (
    <Loading label="panel petugas" className="min-h-dvh bg-[#f6f1e6] lg:pl-64">
      {/* Same colours as the real sidebar: pale sky by day, navy at night (literal, see Sidebar). */}
      <div className="fixed inset-y-0 left-0 hidden w-64 flex-col bg-[linear-gradient(180deg,#f7f9fd_0%,#eaf1f9_55%,#dce9f5_100%)] text-[#0b1736] shadow-[1px_0_0_rgba(11,23,54,0.06)] lg:flex dark:bg-[#0b1736] dark:bg-none dark:text-white">
        <span className="absolute inset-y-0 right-0 w-1 bg-gradient-to-b from-emas via-ondel to-emas" />
        <div className="flex items-center gap-3 pt-6 pr-6 pb-8 pl-[22px]">
          <FkdmLogo className="h-11 shrink-0" />
          <span className="leading-tight whitespace-nowrap">
            <span className="block text-lg font-extrabold">
              FKDM <span className="text-[#d62839] dark:text-emas">Jakarta</span>
            </span>
            <span className="block text-xs text-[#0b1736]/65 dark:text-white/70">
              Panel Petugas
            </span>
          </span>
        </div>
        <div className="space-y-5 px-3">
          {/* Groups of the menu with their usual number of entries. */}
          {(
            [
              ["utama", 3],
              ["laporan", 3],
              ["komunitas", 3],
              ["administrasi", 2],
            ] as const
          ).map(([group, n]) => (
            <div key={group} className="space-y-2">
              <Skeleton className="ml-[18px] h-2.5 w-20" />
              {rows(n).map((i) => (
                <div key={i} className="flex items-center gap-3 py-1 pl-[14px]">
                  <Skeleton className="size-7 rounded-lg" />
                  <Skeleton className={cn("h-3", i % 2 ? "w-24" : "w-28")} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="flex h-16 items-center gap-3 border-b border-malam/10 px-4 sm:px-8 lg:hidden">
        <Skeleton className="size-10 rounded-xl" />
        <FkdmLogo className="h-8" />
      </div>
      <div className="hidden h-[88px] items-center gap-6 border-b border-malam/[0.06] bg-white px-10 lg:flex">
        <div className="flex-1 space-y-2">
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-3.5 w-72" />
        </div>
        <div className="flex gap-2.5">
          <Skeleton className="h-10 w-40 rounded-full" />
          <Skeleton className="size-10 rounded-full" />
          <Skeleton className="size-10 rounded-full" />
        </div>
      </div>
    </Loading>
  );
}

export function MemberShellSkeleton() {
  return (
    <Loading label="halaman" className="min-h-dvh bg-krem">
      <div className="bg-malam">
        <div className="mx-auto flex h-16 max-w-[88rem] items-center gap-6 px-5 sm:px-8 xl:px-12">
          <Skeleton dark className="size-10 rounded-full" />
          <Skeleton dark className="hidden h-4 w-32 sm:block" />
          <div className="ml-auto flex gap-3">
            <Skeleton dark className="h-9 w-24 rounded-full" />
            <Skeleton dark className="size-9 rounded-full" />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-[88rem] space-y-6 px-5 pt-12 sm:px-8 xl:px-12">
        <div className="space-y-3">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-8 w-56" />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {rows(4).map((i) => (
            <Skeleton key={i} className="h-32 rounded-3xl" />
          ))}
        </div>
      </div>
    </Loading>
  );
}

// ---------------- Staff panel pages ----------------

export function DashboardSkeleton() {
  return (
    <Loading label="dashboard" className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {rows(5).map((i) => (
          <div key={i} className={cn(card, "overflow-hidden")}>
            <Skeleton className="h-14 rounded-none" />
            <div className="space-y-3 p-5">
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-2.5 w-32" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <TitledCard bodyClass="h-72">
          <div className="flex h-full items-end gap-2">
            {rows(24).map((i) => (
              <Skeleton key={i} className="flex-1 rounded-sm" />
            ))}
          </div>
        </TitledCard>
        <TitledCard bodyClass="flex h-72 flex-col items-center gap-6">
          <Skeleton className="size-40 rounded-full" />
          <SkeletonText lines={2} className="w-full" />
        </TitledCard>
      </div>
      <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
        <TitledCard bodyClass="space-y-4">
          {rows(5).map((i) => (
            <div key={i} className="flex items-center gap-4">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-6 w-32 rounded-full" />
              <Skeleton className="h-3 flex-1" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          ))}
        </TitledCard>
        <TitledCard bodyClass="space-y-5">
          {rows(4).map((i) => (
            <div key={i} className="flex gap-3">
              <Skeleton className="mt-1 size-2.5 rounded-full" />
              <SkeletonText lines={2} className="flex-1" />
            </div>
          ))}
        </TitledCard>
      </div>
    </Loading>
  );
}

export function ReportsTableSkeleton() {
  return (
    <Loading label="daftar laporan">
      <TableRows count={10} cols={6} />
    </Loading>
  );
}

export function ReportDetailSkeleton() {
  return (
    <Loading label="detail laporan" className="space-y-6">
      <div className={cn(card, "overflow-hidden")}>
        <div className="flex items-start gap-5 p-6">
          <Skeleton className="size-14 rounded-2xl" />
          <div className="flex-1 space-y-3">
            <div className="flex gap-2">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-28 rounded-full" />
            </div>
            <Skeleton className="h-7 w-2/3" />
            <Skeleton className="h-3 w-72" />
          </div>
          <Skeleton className="h-11 w-36 rounded-xl" />
        </div>
        <div className="grid grid-cols-2 gap-px bg-malam/[0.06] lg:grid-cols-4">
          {rows(4).map((i) => (
            <div key={i} className="space-y-2 bg-krem/40 p-5">
              <Skeleton className="h-2.5 w-16" />
              <Skeleton className="h-4 w-32" />
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-[7fr_5fr]">
        <div className="space-y-6">
          <TitledCard>
            <SkeletonText lines={4} />
          </TitledCard>
          <TitledCard bodyClass="p-0">
            <Skeleton className="h-72 rounded-none" />
          </TitledCard>
        </div>
        <div className="space-y-6">
          <TitledCard bodyClass="space-y-4">
            <div className="flex justify-between">
              {rows(3).map((i) => (
                <Skeleton key={i} className="size-8 rounded-full" />
              ))}
            </div>
            <Skeleton className="h-16 rounded-xl" />
          </TitledCard>
          <TitledCard bodyClass="space-y-5">
            {rows(3).map((i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="size-9 rounded-full" />
                <SkeletonText lines={2} className="flex-1" />
              </div>
            ))}
          </TitledCard>
        </div>
      </div>
    </Loading>
  );
}

export function AnalysisSkeleton() {
  return (
    <Loading label="analisis" className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {rows(5).map((i) => (
          <div key={i} className={cn(card, "h-36 space-y-3 rounded-3xl p-5")}>
            <div className="flex items-center gap-2.5">
              <Skeleton className="size-9 rounded-xl" />
              <Skeleton className="h-3.5 w-24" />
            </div>
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <div className={cn(card, "space-y-4 p-6 xl:col-span-2")}>
          <div className="flex justify-between">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-7 w-64 rounded-full" />
          </div>
          <Skeleton className="h-64 rounded-xl" />
        </div>
        <div className="space-y-4 rounded-2xl bg-malam p-6">
          <div className="flex items-center gap-2">
            <Skeleton dark className="size-9 rounded-xl" />
            <Skeleton dark className="h-4 w-40" />
          </div>
          {rows(5).map((i) => (
            <Skeleton key={i} dark className={cn("h-3", i === 4 ? "w-1/2" : "w-full")} />
          ))}
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        {rows(3).map((i) => (
          <div key={i} className={cn(card, "space-y-4 p-6")}>
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-10 rounded-lg" />
            <SkeletonText lines={3} />
          </div>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        {rows(2).map((i) => (
          <div key={i} className={cn(card, "space-y-5 p-6")}>
            <Skeleton className="h-4 w-40" />
            {rows(5).map((j) => (
              <div key={j} className="space-y-2">
                <Skeleton className="h-3 w-1/3" />
                <Skeleton
                  className={cn(
                    "h-2 rounded-full",
                    ["w-full", "w-4/5", "w-3/5", "w-2/5", "w-1/4"][j],
                  )}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </Loading>
  );
}

export function SummariesSkeleton() {
  return (
    <Loading label="ringkasan mingguan" className="space-y-4">
      {rows(3).map((i) => (
        <div key={i} className={cn(card, "space-y-3 p-5")}>
          <div className="flex gap-2">
            <Skeleton className="h-4 w-56" />
            <Skeleton className="h-4 w-24 rounded-full" />
          </div>
          <SkeletonText lines={3} />
          <div className="flex gap-3 pt-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-24 rounded-full" />
            <Skeleton className="h-4 w-24 rounded-full" />
          </div>
        </div>
      ))}
    </Loading>
  );
}

export function MembersSkeleton() {
  return (
    <Loading label="daftar pelapor">
      <TableRows count={10} cols={7} />
    </Loading>
  );
}

export function MemberDetailSkeleton() {
  return (
    <Loading label="detail pelapor" className="space-y-6">
      <div className={cn(card, "overflow-hidden")}>
        <div className="flex items-center gap-5 p-6">
          <Skeleton className="size-16 rounded-2xl" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-7 w-64" />
            <Skeleton className="h-3 w-96 max-w-full" />
            <Skeleton className="h-3 w-56" />
          </div>
          <Skeleton className="h-20 w-44 rounded-2xl" />
        </div>
        <div className="grid grid-cols-2 gap-px bg-malam/[0.06] sm:grid-cols-3 xl:grid-cols-6">
          {rows(6).map((i) => (
            <div key={i} className="space-y-2 bg-krem/40 px-6 py-4">
              <Skeleton className="h-2.5 w-16" />
              <Skeleton className="h-7 w-10" />
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-[7fr_5fr]">
        <TitledCard bodyClass="h-64">
          <div className="flex h-full items-end gap-3">
            {rows(12).map((i) => (
              <Skeleton key={i} className="flex-1 rounded-sm" />
            ))}
          </div>
        </TitledCard>
        <TitledCard bodyClass="space-y-5">
          {rows(4).map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-2 rounded-full" />
            </div>
          ))}
        </TitledCard>
      </div>
    </Loading>
  );
}

/** Notification lists, staff and pelapor. */
export function NotificationsSkeleton() {
  return (
    <Loading label="notifikasi" className="space-y-5">
      {rows(2).map((g) => (
        <div key={g} className="space-y-2">
          <Skeleton className="h-3.5 w-24" />
          <div className={cn(card, "divide-y divide-malam/[0.06]")}>
            {rows(g ? 2 : 3).map((i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4">
                <Skeleton className="size-10 rounded-full" />
                <SkeletonText lines={2} className="flex-1" />
                <Skeleton className="h-3 w-10" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </Loading>
  );
}

export function ChangelogSkeleton() {
  return (
    <Loading label="catatan rilis" className="relative max-w-4xl space-y-6 pl-9">
      {rows(3).map((i) => (
        <div key={i} className={cn(card, "space-y-4 p-6")}>
          <div className="flex gap-2">
            <Skeleton className="h-7 w-16 rounded-lg" />
            <Skeleton className="h-7 w-32" />
          </div>
          <Skeleton className="h-5 w-1/2" />
          {rows(3).map((j) => (
            <div key={j} className="flex gap-2.5">
              <Skeleton className="size-4 rounded-full" />
              <SkeletonText lines={2} className="flex-1" />
            </div>
          ))}
        </div>
      ))}
    </Loading>
  );
}

/** Lists inside settings tabs and similar white cards. */
export function ListSkeleton({ label, count = 4 }: { label: string; count?: number }) {
  return (
    <Loading label={label} className="divide-y divide-malam/[0.06]">
      {rows(count).map((i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <SkeletonText lines={2} className="flex-1" />
          <Skeleton className="size-8 rounded-lg" />
          <Skeleton className="size-8 rounded-lg" />
        </div>
      ))}
    </Loading>
  );
}

export function ChatSkeleton() {
  return (
    <Loading
      label="chat"
      className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
    >
      <div className="space-y-4 rounded-2xl bg-malam p-6">
        <Skeleton dark className="size-12 rounded-2xl" />
        <Skeleton dark className="h-5 w-40" />
        <Skeleton dark className="h-3 w-full" />
        <Skeleton dark className="h-3 w-4/5" />
        <Skeleton dark className="h-11 w-36 rounded-xl" />
      </div>
      <div className={cn(card, "divide-y divide-malam/[0.06]")}>
        <div className="flex justify-between px-5 py-4">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-12" />
        </div>
        {rows(4).map((i) => (
          <div key={i} className="flex items-center gap-3.5 px-5 py-3.5">
            <Skeleton className="size-9 rounded-xl" />
            <SkeletonText lines={2} className="flex-1" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

/** Profile cards (form fields). */
export function FormSkeleton({ label, fields = 3 }: { label: string; fields?: number }) {
  return (
    <Loading label={label} className="space-y-5">
      {rows(fields).map((i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-11 rounded-xl" />
        </div>
      ))}
    </Loading>
  );
}

// ---------------- Pelapor pages ----------------

/** Pelapor home: greeting, four figures, then two rows of panels. */
export function MemberHomeSkeleton() {
  return (
    <Loading label="beranda" className="space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-3 w-80" />
        </div>
        <Skeleton className="h-11 w-40 rounded-xl" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {rows(4).map((i) => (
          <div key={i} className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-malam/[0.07]">
            <div className="flex justify-between">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="size-8 rounded-lg" />
            </div>
            <Skeleton className="h-8 w-14" />
            <Skeleton className="h-2.5 w-28" />
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Latest reports on the left (two rows tall); activity and area stacked right. */}
        <div className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-malam/[0.07] lg:col-span-2 lg:row-span-2">
          <Skeleton className="h-4 w-40" />
          {rows(7).map((j) => (
            <Skeleton key={j} className={cn("h-12", j % 2 ? "w-11/12" : "w-full")} />
          ))}
        </div>
        {(["activity", "area"] as const).map((id) => (
          <div key={id} className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-malam/[0.07]">
            <Skeleton className="h-4 w-32" />
            {rows(3).map((j) => (
              <Skeleton key={j} className="h-10 w-full" />
            ))}
          </div>
        ))}
      </div>
    </Loading>
  );
}

export function MemberReportsSkeleton() {
  return (
    <Loading label="laporan" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {rows(6).map((i) => (
        <div key={i} className="overflow-hidden rounded-3xl bg-white ring-1 ring-malam/[0.07]">
          <Skeleton className="aspect-[16/8] w-full rounded-none" />
          <div className="space-y-3 p-5">
            <Skeleton className="h-5 w-24 rounded-full" />
            <Skeleton className={cn("h-5", i % 2 ? "w-3/4" : "w-2/3")} />
            <Skeleton className="h-3 w-full" />
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {rows(3).map((j) => (
                <Skeleton key={j} className="h-1.5 rounded-full" />
              ))}
            </div>
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </Loading>
  );
}

export function MemberReportDetailSkeleton() {
  return (
    <Loading label="detail laporan" className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-3 w-28" />
        <div className="flex gap-2">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-32" />
        </div>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-3 w-80 max-w-full" />
      </div>
      <Skeleton className="h-24 rounded-3xl" />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {rows(2).map((i) => (
            <div key={i} className="space-y-4 rounded-3xl bg-white p-6 ring-1 ring-malam/[0.07]">
              <Skeleton className="h-4 w-36" />
              <SkeletonText lines={4} />
            </div>
          ))}
        </div>
        <div className="space-y-6">
          <Skeleton className="h-64 rounded-3xl" />
          <Skeleton className="h-28 rounded-3xl" />
        </div>
      </div>
    </Loading>
  );
}

// ---------------- Public pages ----------------

export function ArticleSkeleton() {
  return (
    <Loading label="halaman" className="mx-auto max-w-3xl space-y-8 px-5 py-14 sm:px-8">
      {rows(3).map((i) => (
        <SkeletonText key={i} lines={i === 1 ? 5 : 4} />
      ))}
    </Loading>
  );
}

export function FaqSkeleton() {
  return (
    <Loading label="bantuan" className="space-y-3">
      <Skeleton className="h-12 rounded-2xl" />
      {rows(6).map((i) => (
        <div
          key={i}
          className="flex items-center justify-between rounded-2xl bg-white px-5 py-5 ring-1 ring-malam/[0.07]"
        >
          <Skeleton className={cn("h-4", i % 2 ? "w-1/2" : "w-2/3")} />
          <Skeleton className="size-5 rounded-md" />
        </div>
      ))}
    </Loading>
  );
}

/** Any table page (categories, users): header and rows. */
export function TableSkeleton({
  label,
  count = 8,
  cols = 5,
}: {
  label: string;
  count?: number;
  cols?: number;
}) {
  return (
    <Loading label={label}>
      <TableRows count={count} cols={cols} />
    </Loading>
  );
}
