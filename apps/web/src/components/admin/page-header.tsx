"use client";

import { MapPin } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useChatStatus } from "@/components/chat/chat-view";
import { Skyline } from "@/components/landing/skyline";
import { shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useStaff, useTopbarSlot } from "./admin-shell";
import { HeaderControls } from "./header-controls";
import { activeHref, sectionTabs } from "./nav";

/**
 * Top of every staff page: title and subtitle on the left; page controls (period,
 * region), notifications and account on the right; a faint city skyline behind it.
 * Rendered into the shell's fixed top bar, so it stays put while the page scrolls. Pages that
 * share a menu entry get tabs to each other underneath.
 */
export function PageHeader({
  title,
  subtitle,
  scope,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  scope?: string;
  actions?: ReactNode;
}) {
  const slot = useTopbarSlot();
  if (!slot) return null;
  return createPortal(
    <>
      <div className="relative isolate flex flex-wrap items-center gap-x-6 gap-y-3">
        {/* Faint skyline, clipped to the top bar (-inset-y-4 = the bar's own padding) so it never
          spills over the page below; only this layer clips, menus can still overflow. */}
        <div className="pointer-events-none absolute -inset-y-4 inset-x-0 -z-10 overflow-hidden">
          <Skyline
            id="page-header-city"
            className="absolute right-0 bottom-0 h-full w-full max-w-3xl opacity-[0.05] [mask-image:linear-gradient(to_right,transparent,black_35%,black_85%,transparent)]"
          />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl leading-tight sm:truncate font-extrabold tracking-tight text-malam sm:text-[1.75rem]">
            {title}
          </h1>
          {subtitle && <p className="truncate text-sm text-malam/70">{subtitle}</p>}
          {scope && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-tinta/70 ring-1 ring-malam/10">
              <MapPin className="size-3.5 text-ondel" aria-hidden="true" />
              Wilayah: {shortRegion(scope)}
            </p>
          )}
        </div>
        {/* Below xl the page controls drop to their own row; notifications and account stay
          beside the title. */}
        {actions && (
          <div className="order-last flex w-full flex-wrap items-center gap-2.5 xl:order-none xl:w-auto xl:flex-nowrap print:hidden">
            {actions}
          </div>
        )}
        <div className="flex shrink-0 items-center gap-2.5 print:hidden">
          {actions && <span className="mr-1 hidden h-8 w-px bg-malam/10 xl:block" />}
          <HeaderControls />
        </div>
      </div>
      <SectionTabs />
    </>,
    slot,
  );
}

/** Links between the pages of one menu entry (e.g. Daftar | Peta Sebaran), as underlined tabs. */
function SectionTabs() {
  const pathname = usePathname();
  const tabs = sectionTabs(pathname, useStaff().role);
  const unread = useChatStatus().data?.unread ?? 0;
  if (!tabs.length) return null;
  const current = activeHref(pathname, tabs);
  return (
    <nav
      aria-label="Bagian halaman"
      className="scroll-quiet -mb-4 mt-3 flex gap-1 overflow-x-auto print:hidden"
    >
      {tabs.map((t) => {
        const active = t.href === current;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative inline-flex shrink-0 items-center gap-2 px-3 pt-1.5 pb-3 text-sm font-bold whitespace-nowrap transition-colors",
              active ? "text-malam" : "text-tinta/65 hover:text-malam",
            )}
          >
            {t.label}
            {t.href === "/admin/chat" && unread > 0 && (
              <span className="rounded-full bg-ondel px-1.5 py-0.5 text-xs leading-none font-bold text-white tabular-nums">
                {unread > 99 ? "99+" : unread}
                <span className="sr-only"> pesan belum dibaca</span>
              </span>
            )}
            <span
              aria-hidden="true"
              className={cn(
                "absolute inset-x-3 bottom-0 h-[3px] rounded-t-full transition-colors",
                active ? "bg-emas" : "bg-transparent",
              )}
            />
          </Link>
        );
      })}
    </nav>
  );
}
