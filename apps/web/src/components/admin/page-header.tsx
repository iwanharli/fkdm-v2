"use client";

import { MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Skyline } from "@/components/landing/skyline";
import { shortRegion } from "@/lib/format";
import { useTopbarSlot } from "./admin-shell";
import { HeaderControls } from "./header-controls";

/**
 * Top of every staff page: title and subtitle on the left; page controls (period,
 * region), notifications and account on the right; a faint city skyline behind it.
 * Rendered into the shell's fixed top bar, so it stays put while the page scrolls.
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
    </div>,
    slot,
  );
}
