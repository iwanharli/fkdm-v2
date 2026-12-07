"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Filters kept in the URL, so a filtered list can be shared or bookmarked. Any change except `page` resets to page 1. */
export function useUrlFilters() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const get = (k: string) => params.get(k) ?? "";
  const set = (patch: Record<string, string>) => {
    // Start from the live URL: a debounced call may run before this render sees the last change.
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!("page" in patch)) next.delete("page");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  return { get, set };
}
