import { MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { Skyline } from "@/components/landing/skyline";
import { shortRegion } from "@/lib/format";
import { HeaderControls } from "./header-controls";

/**
 * Top of every staff page: eyebrow, title and subtitle on the left; page controls (period,
 * region), notifications and account on the right; a faint city skyline behind it.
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
  return (
    <div className="relative isolate z-20 mb-7 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
      <Skyline
        id="page-header-city"
        className="pointer-events-none absolute -top-8 right-0 -z-10 h-36 w-full max-w-3xl opacity-[0.05] [mask-image:linear-gradient(to_right,transparent,black_35%,black_85%,transparent)]"
      />
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-xs font-bold tracking-[0.2em] text-ondel uppercase">{eyebrow}</p>
        )}
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-malam sm:text-[2rem] sm:leading-10">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-malam/75">{subtitle}</p>}
        {scope && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-tinta/70 ring-1 ring-malam/10">
            <MapPin className="size-3.5 text-ondel" aria-hidden="true" />
            Wilayah: {shortRegion(scope)}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        {actions}
        <HeaderControls />
      </div>
    </div>
  );
}
