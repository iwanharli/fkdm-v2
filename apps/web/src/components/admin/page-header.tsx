"use client";

import { MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Skyline } from "@/components/landing/skyline";
import { shortRegion } from "@/lib/format";
import { useTopbarSlot } from "./admin-shell";
import { HeaderControls } from "./header-controls";

/**
 * Top of every staff page: eyebrow, title and subtitle on the left; page controls (period,
 * region), notifications and account on the right; a faint city skyline behind it.
 * Rendered into the shell's fixed top bar, so it stays put while the page scrolls.
 */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  scope,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  scope?: string;
  actions?: ReactNode;
}) {
  const slot = useTopbarSlot();
  if (!slot) return null;
  return createPortal(
    <div className="relative isolate flex flex-wrap items-center justify-between gap-x-6 gap-y-3 min-[1600px]:flex-nowrap">
      <Skyline
        id="page-header-city"
        className="pointer-events-none absolute -inset-y-4 right-0 -z-10 h-auto w-full max-w-3xl opacity-[0.05] [mask-image:linear-gradient(to_right,transparent,black_35%,black_85%,transparent)]"
      />
      <div className="min-w-0 min-[1600px]:flex-1">
        {eyebrow && (
          <p className="text-[11px] font-bold tracking-[0.18em] text-ondel uppercase">{eyebrow}</p>
        )}
        <h1 className="text-2xl leading-tight font-extrabold tracking-tight text-malam sm:text-[1.75rem]">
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
      <div className="flex flex-wrap items-center gap-2.5 min-[1600px]:shrink-0 min-[1600px]:flex-nowrap">
        {actions}
        <HeaderControls />
      </div>
    </div>,
    slot,
  );
}
