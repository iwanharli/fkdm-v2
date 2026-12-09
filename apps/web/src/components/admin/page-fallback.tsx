"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { useTopbarSlot } from "./admin-shell";
import { HeaderControls } from "./header-controls";

/**
 * Suspense fallback for staff pages. With cacheComponents a client navigation shows the
 * fallback until the page streams in; an empty one blanks the content and the top bar. This
 * keeps the top bar (title placeholder, the real controls) and shows the page's skeleton.
 */
export function AdminPageFallback({ children }: { children: ReactNode }) {
  const slot = useTopbarSlot();
  return (
    <>
      {slot &&
        createPortal(
          <div className="flex items-center gap-6" aria-hidden="true">
            <div className="min-w-0 flex-1 space-y-2 py-0.5">
              <Skeleton className="h-7 w-52 max-w-full" />
              <Skeleton className="h-3.5 w-72 max-w-full" />
            </div>
            <div className="flex shrink-0 items-center gap-2.5 print:hidden">
              <HeaderControls />
            </div>
          </div>,
          slot,
        )}
      {children}
    </>
  );
}
