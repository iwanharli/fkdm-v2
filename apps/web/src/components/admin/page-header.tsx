import { MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { shortRegion } from "@/lib/format";

export function PageHeader({
  eyebrow,
  title,
  scope,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  scope?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="text-xs font-bold tracking-[0.25em] text-ondel uppercase">{eyebrow}</p>
        )}
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-malam sm:text-3xl">
          {title}
        </h1>
        {scope && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-tinta/70 ring-1 ring-malam/10">
            <MapPin className="size-3.5 text-ondel" aria-hidden="true" />
            Wilayah: {shortRegion(scope)}
          </p>
        )}
      </div>
      {actions}
    </div>
  );
}
