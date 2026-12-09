"use client";

import { MapPin } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Skyline } from "@/components/landing/skyline";
import { shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useStaff, useTopbarSlot } from "./admin-shell";
import { HeaderControls } from "./header-controls";
import { activeHref, type NavTab, sectionTabs } from "./nav";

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
  tabs,
}: {
  /** Tabs of a page outside the menu (e.g. the profile); default: the menu entry's tabs. */
  tabs?: NavTab[];
  title: ReactNode;
  subtitle?: ReactNode;
  scope?: string;
  actions?: ReactNode;
}) {
  const slot = useTopbarSlot();
  if (!slot) return null;
  return createPortal(
    <>
      {/* z-10: its menus (account, notifications) open over the tab bar below. */}
      <div className="relative isolate z-10 flex flex-wrap items-center gap-x-6 gap-y-3">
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
      <SectionTabs tabs={tabs} />
    </>,
    slot,
  );
}

/** Links between the pages of one menu entry (e.g. Daftar | Peta Sebaran), as underlined tabs. */
function SectionTabs({ tabs: own }: { tabs?: NavTab[] }) {
  const pathname = usePathname();
  const fromMenu = sectionTabs(pathname, useStaff().role);
  const tabs = own ?? fromMenu;
  if (!tabs.length) return null;
  const current = activeHref(pathname, tabs);
  return (
    // Its own blue-grey band under the white bar (full width, past the bar's padding), the
    // current page as a white pill with a gold underline.
    <nav
      aria-label="Bagian halaman"
      className="section-tabs scroll-quiet -mb-4 mt-4 flex gap-1 overflow-x-auto border-t border-malam/[0.07] bg-[#eef1f7] py-2 print:hidden"
    >
      {tabs.map((t, i) => {
        const active = t.href === current;
        return (
          <Fragment key={t.href}>
            {t.divider && i > 0 && (
              <span aria-hidden="true" className="mx-1.5 my-1.5 w-px shrink-0 bg-malam/15" />
            )}
            <Link
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative inline-flex shrink-0 items-center rounded-xl px-3.5 py-1.5 text-sm font-bold whitespace-nowrap transition",
                active
                  ? "bg-white text-malam shadow-[0_2px_8px_-2px_rgba(11,23,54,0.18)] ring-1 ring-malam/[0.06]"
                  : "text-tinta/65 hover:bg-white/60 hover:text-malam",
              )}
            >
              {t.label}
              <span
                aria-hidden="true"
                className={cn(
                  "absolute inset-x-3.5 -bottom-px h-[3px] rounded-t-full transition-colors",
                  active ? "bg-emas" : "bg-transparent",
                )}
              />
            </Link>
          </Fragment>
        );
      })}
    </nav>
  );
}
