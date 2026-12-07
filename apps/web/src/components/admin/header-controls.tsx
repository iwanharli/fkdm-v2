"use client";

import type { Notification } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CalendarDays, Check, CheckCheck, ChevronDown, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { ago, ROLE_LABEL } from "@/lib/format";
import { PERIODS, type PeriodDays } from "@/lib/periods";
import { useSignOut } from "@/lib/use-sign-out";
import { cn } from "@/lib/utils";
import { useStaff } from "./admin-shell";

/** A button with a dropdown panel that closes on outside click and Esc. */
function Popover({
  button,
  label,
  children,
  align = "end",
  className,
}: {
  button: (open: boolean) => ReactNode;
  label: string;
  children: (close: () => void) => ReactNode;
  align?: "start" | "end";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        className="block rounded-full"
      >
        {button(open)}
      </button>
      {open && (
        <div
          className={cn(
            "absolute top-full z-50 mt-2 overflow-hidden rounded-2xl bg-white text-tinta shadow-[0_20px_50px_-15px_rgba(11,23,54,0.35)] ring-1 ring-malam/10",
            align === "end" ? "right-0" : "left-0",
            className,
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

const fmt = (d: Date, withYear: boolean) =>
  d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  });

/** The dates a rolling period covers, e.g. "8 Nov – 7 Des 2026". */
export function periodRangeText(days: PeriodDays) {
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
}: {
  value: PeriodDays;
  onChange: (days: PeriodDays) => void;
}) {
  return (
    <Popover
      label="Pilih periode"
      className="w-[17rem] py-1.5"
      button={(open) => (
        <span
          className={cn(
            // Fixed width that fits the longest range ("12 Des 2025 – 7 Des 2026"), so it never jumps.
            "flex w-[17rem] items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-malam shadow-sm ring-1 ring-malam/10 transition hover:ring-malam/25",
            open && "ring-malam/30",
          )}
        >
          <CalendarDays className="size-4 shrink-0 text-malam/70" aria-hidden="true" />
          <span className="flex-1 text-left">{periodRangeText(value)}</span>
          <ChevronDown className="size-4 shrink-0 text-malam/50" aria-hidden="true" />
        </span>
      )}
    >
      {(close) =>
        PERIODS.map((p) => (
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
                <span className="block text-xs text-tinta/50">{periodRangeText(p.days)}</span>
              )}
            </span>
            {value === p.days && <Check className="size-4 text-ondel" aria-hidden="true" />}
          </button>
        ))
      }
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
            <span className="absolute -top-0.5 -right-0.5 flex min-w-5 items-center justify-center rounded-full bg-ondel px-1 text-[11px] leading-5 font-bold text-white ring-2 ring-[#f6f1e6]">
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
            <p className="px-4 py-8 text-center text-sm text-tinta/55">Belum ada notifikasi.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-malam/[0.06] overflow-y-auto">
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
                    <span
                      className={cn(
                        "mt-1.5 size-2 shrink-0 rounded-full",
                        n.readAt ? "bg-transparent" : "bg-ondel",
                      )}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-malam">{n.title}</span>
                      {n.body && (
                        <span className="line-clamp-2 text-xs text-tinta/60">{n.body}</span>
                      )}
                      <span className="mt-0.5 block text-[11px] text-tinta/45">
                        {ago(n.createdAt)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Popover>
  );
}

export const initials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")
  ).toUpperCase();
};

function AccountMenu() {
  const me = useStaff();
  const { signOut, pending } = useSignOut();
  return (
    <Popover
      label="Akun"
      className="w-64"
      button={() => (
        <span className="flex size-11 items-center justify-center rounded-full bg-emas text-sm font-extrabold text-malam shadow-sm ring-2 ring-white">
          {initials(me.name)}
        </span>
      )}
    >
      {() => (
        <>
          <div className="border-b border-malam/[0.07] px-4 py-3">
            <p className="truncate font-bold text-malam">{me.name}</p>
            <p className="truncate text-xs text-tinta/55">
              {ROLE_LABEL[me.role] ?? me.role} · {me.code}
            </p>
            <p className="truncate text-xs text-tinta/55">{me.email}</p>
          </div>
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
export function HeaderControls() {
  return (
    <div className="flex items-center gap-2.5">
      <NotificationsMenu />
      <AccountMenu />
    </div>
  );
}
