import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A shimmering placeholder block; size and shape come from `className`. */
export function Skeleton({ className, dark = false }: { className?: string; dark?: boolean }) {
  return <div className={cn("skeleton", dark && "skeleton-dark", className)} aria-hidden="true" />;
}

/** Lines of text; the last one shorter, like a real paragraph. */
export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("space-y-2.5", className)} aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholder rows
        <Skeleton key={i} className={cn("h-3", i === lines - 1 ? "w-2/3" : "w-full")} />
      ))}
    </div>
  );
}

/** Wraps a page's skeleton: screen readers hear what is loading, sighted people see the shape. */
export function Loading({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">Memuat {label}…</span>
      {children}
    </div>
  );
}
