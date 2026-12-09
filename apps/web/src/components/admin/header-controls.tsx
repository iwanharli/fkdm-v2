"use client";

import type { Notification } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  LogOut,
  Radar,
  Sparkles,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/account/avatar";
import { EmailLabel } from "@/components/account/email-label";
import { NotificationIcon } from "@/components/notification-icon";
import { ThemeToggle } from "@/components/theme-toggle";
import { inputClass, Spinner } from "@/components/ui/form";
import { Popover } from "@/components/ui/popover";
import { orpc } from "@/lib/api";
import { ago, ROLE_LABEL } from "@/lib/format";
import { PERIODS, type PeriodDays } from "@/lib/periods";
import { useSignOut } from "@/lib/use-sign-out";
import { cn } from "@/lib/utils";
import { useStaff } from "./admin-shell";

const fmt = (d: Date, withYear: boolean) =>
  d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  });

/** The dates a rolling period covers, e.g. "8 Nov – 7 Des 2026". */
const fmtIso = (iso: string) => fmt(new Date(`${iso}T00:00:00`), true);

function periodRangeText(days: PeriodDays) {
  if (days === null) return "Semua waktu";
  const end = new Date();
  const start = new Date(end);
  start.setDate(end.getDate() - (days - 1));
  return `${fmt(start, start.getFullYear() !== end.getFullYear())} – ${fmt(end, true)}`;
}

/** Period selector shown as the date range it covers. */
export function PeriodMenu({
  value,
  onChange,
  range,
  onRangeChange,
  full = false,
}: {
  /** Fill the parent (a form field) instead of the top bar's fixed width. */
  full?: boolean;
  value: PeriodDays;
  onChange: (days: PeriodDays) => void;
  /** A custom date range (YYYY-MM-DD, WIB, inclusive); when set it replaces the preset. */
  range?: { from: string; to: string };
  /** Enables the "Rentang tanggal" section in the menu. */
  onRangeChange?: (from: string, to: string) => void;
}) {
  const custom = !!range && (!!range.from || !!range.to);
  const label = custom
    ? `${range.from ? fmtIso(range.from) : "Awal"} – ${range.to ? fmtIso(range.to) : "hari ini"}`
    : periodRangeText(value);
  return (
    <Popover
      label="Pilih periode"
      wide
      className="w-[17rem] py-1.5"
      button={(open) => (
        <span
          className={cn(
            // Fixed width that fits the longest range ("12 Des 2025 – 7 Des 2026"), so it never jumps.
            "flex w-full items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-malam shadow-sm ring-1 ring-malam/10 transition hover:ring-malam/25",
            !full && "sm:w-[17rem]",
            open && "ring-malam/30",
          )}
        >
          <CalendarDays className="size-4 shrink-0 text-malam/70" aria-hidden="true" />
          <span className="flex-1 truncate text-left">{label}</span>
          <ChevronDown className="size-4 shrink-0 text-malam/60" aria-hidden="true" />
        </span>
      )}
    >
      {(close) => (
        <>
          {PERIODS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                onChange(p.days);
                close();
              }}
              className="flex w-full items-center justify-between px-4 py-2 text-left text-sm hover:bg-krem/60"
            >
              <span>
                <span className="font-semibold text-malam">
                  {p.days === null ? "Semua waktu" : `${p.label} terakhir`}
                </span>
                {p.days !== null && (
                  <span className="block text-xs text-tinta/70">{periodRangeText(p.days)}</span>
                )}
              </span>
              {!custom && value === p.days && (
                <Check className="size-4 text-ondel" aria-hidden="true" />
              )}
            </button>
          ))}
          {onRangeChange && (
            <fieldset className="mt-1 border-t border-malam/[0.07] px-4 pt-3 pb-2">
              <legend className="sr-only">Rentang tanggal</legend>
              <p className="flex items-center justify-between text-sm font-semibold text-malam">
                Rentang tanggal
                {custom && <Check className="size-4 text-ondel" aria-hidden="true" />}
              </p>
              <div className="mt-2 space-y-2">
                <label className="flex items-center gap-2 text-xs text-tinta/70">
                  <span className="w-12">Dari</span>
                  <input
                    type="date"
                    value={range?.from ?? ""}
                    max={range?.to || undefined}
                    onChange={(e) => onRangeChange(e.target.value, range?.to ?? "")}
                    className={cn(inputClass, "flex-1 py-1.5 text-sm")}
                  />
                </label>
                <label className="flex items-center gap-2 text-xs text-tinta/70">
                  <span className="w-12">Sampai</span>
                  <input
                    type="date"
                    value={range?.to ?? ""}
                    min={range?.from || undefined}
                    onChange={(e) => onRangeChange(range?.from ?? "", e.target.value)}
                    className={cn(inputClass, "flex-1 py-1.5 text-sm")}
                  />
                </label>
              </div>
            </fieldset>
          )}
        </>
      )}
    </Popover>
  );
}

function NotificationsMenu() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const list = useQuery({
    ...orpc.notifications.list.queryOptions({ input: { page: 1, pageSize: 6 } }),
    refetchInterval: 60_000,
  });
  const markRead = useMutation(orpc.notifications.markRead.mutationOptions());
  const unread = list.data?.unread ?? 0;
  const refresh = () => queryClient.invalidateQueries({ queryKey: orpc.notifications.key() });

  async function open(n: Notification, close: () => void) {
    close();
    if (!n.readAt) await markRead.mutateAsync({ ids: [n.id] }).catch(() => {});
    await refresh();
    if (n.url) router.push(n.url);
  }

  return (
    <Popover
      label={unread ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
      className="w-80"
      button={() => (
        <span className="relative flex size-11 items-center justify-center rounded-full bg-white text-malam shadow-sm ring-1 ring-malam/10 transition hover:ring-malam/25">
          <Bell className="size-5" aria-hidden="true" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex min-w-5 items-center justify-center rounded-full bg-ondel px-1 text-xs leading-5 font-bold text-white ring-2 ring-[#f6f1e6]">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </span>
      )}
    >
      {(close) => (
        <>
          <div className="flex items-center justify-between border-b border-malam/[0.07] px-4 py-3">
            <p className="font-bold text-malam">Notifikasi</p>
            {unread > 0 && (
              <button
                type="button"
                onClick={async () => {
                  await markRead.mutateAsync({});
                  await refresh();
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-ondel hover:underline"
              >
                <CheckCheck className="size-3.5" aria-hidden="true" /> Tandai dibaca
              </button>
            )}
          </div>
          {!list.data ? (
            <div className="flex justify-center py-8 text-malam/60">
              <Spinner className="size-5" />
            </div>
          ) : list.data.items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-tinta/65">Belum ada notifikasi.</p>
          ) : (
            <ul className="scroll-quiet max-h-96 divide-y divide-malam/[0.06] overflow-y-auto">
              {list.data.items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => open(n, close)}
                    className={cn(
                      "flex w-full gap-3 px-4 py-3 text-left transition hover:bg-krem/60",
                      !n.readAt && "bg-emas/[0.07]",
                    )}
                  >
                    <NotificationIcon n={n} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-malam">{n.title}</span>
                      {n.body && (
                        <span className="line-clamp-2 text-xs text-tinta/70">{n.body}</span>
                      )}
                      <span className="mt-0.5 block text-xs text-tinta/70">{ago(n.createdAt)}</span>
                    </span>
                    {!n.readAt && (
                      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-ondel">
                        <span className="sr-only">Belum dibaca</span>
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/admin/notifications"
            onClick={close}
            className="block border-t border-malam/[0.07] px-4 py-2.5 text-center text-sm font-bold text-malam transition hover:bg-krem/60 hover:text-ondel"
          >
            Lihat semua notifikasi
          </Link>
        </>
      )}
    </Popover>
  );
}

function AccountMenu() {
  const me = useStaff();
  const { signOut, pending } = useSignOut();
  return (
    <Popover
      label="Akun"
      className="w-64"
      button={() => (
        <Avatar
          name={me.name}
          image={me.image}
          userRole={me.role}
          className="size-11 text-sm shadow-sm"
        />
      )}
    >
      {() => (
        <>
          <div className="border-b border-malam/[0.07] px-4 py-3">
            <p className="truncate font-bold text-malam">{me.name}</p>
            <p className="truncate text-xs text-tinta/65">
              {ROLE_LABEL[me.role] ?? me.role} · {me.code}
            </p>
            <p className="truncate text-xs text-tinta/65">
              <EmailLabel email={me.email} />
            </p>
          </div>
          <Link
            href="/admin/profile"
            className="flex w-full items-center gap-2 px-4 py-3 text-sm font-semibold text-malam hover:bg-krem/60"
          >
            <UserRound className="size-4" aria-hidden="true" /> Profil & keamanan
          </Link>
          <Link
            href="/admin/changelog"
            className="flex w-full items-center gap-2 px-4 py-3 text-sm font-semibold text-malam hover:bg-krem/60"
          >
            <Sparkles className="size-4" aria-hidden="true" /> Catatan rilis
          </Link>
          <button
            type="button"
            onClick={signOut}
            disabled={pending}
            className="flex w-full items-center gap-2 px-4 py-3 text-sm font-semibold text-ondel hover:bg-ondel/5"
          >
            {pending ? (
              <Spinner className="size-4" />
            ) : (
              <LogOut className="size-4" aria-hidden="true" />
            )}
            Keluar
          </button>
        </>
      )}
    </Popover>
  );
}

/** Notifications and account, at the right end of every staff page header. */
/**
 * Way into the full-screen command center: a navy pill with a gold radar and a live dot, so it
 * reads as the place to watch the situation, not one more menu item.
 */
function CommandCenterLink() {
  return (
    <Link
      href="/admin/command-center"
      title="Buka Command Center (layar penuh, live)"
      className="group relative inline-flex h-11 items-center gap-2.5 rounded-full bg-[#0b1736] pr-1.5 pl-1.5 text-white shadow-[0_8px_24px_-12px_rgba(11,23,54,0.8)] ring-1 ring-emas/40 transition hover:shadow-[0_8px_28px_-8px_rgba(245,184,46,0.6)] hover:ring-emas/70 sm:pr-4 dark:bg-[#16244c]"
    >
      <span className="relative grid size-8 place-items-center rounded-full bg-gradient-to-br from-emas to-[#f97316] text-[#0b1736]">
        <Radar
          className="size-4 transition-transform duration-700 group-hover:rotate-180"
          aria-hidden="true"
        />
        <span className="absolute -top-0.5 -right-0.5 flex size-2.5">
          <span className="absolute inset-0 animate-ping rounded-full bg-kelapa opacity-70" />
          <span className="relative size-2.5 rounded-full bg-kelapa ring-2 ring-[#0b1736]" />
        </span>
      </span>
      <span className="hidden text-sm leading-tight font-bold whitespace-nowrap sm:block">
        Command Center
      </span>
      <span className="sr-only sm:hidden">Command Center</span>
    </Link>
  );
}

export function HeaderControls() {
  return (
    <div className="flex items-center gap-2.5">
      <CommandCenterLink />
      <ThemeToggle />
      <NotificationsMenu />
      <AccountMenu />
    </div>
  );
}
