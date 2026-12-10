"use client";

import type { ReportsListInput } from "@fkdm/shared";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";

/**
 * The admin report list as last seen (filters, order, the codes in view), so a report's page
 * can step to the previous or next one in that same list. Per browser tab (sessionStorage).
 */
type ListContext = {
  input: Omit<ReportsListInput, "page" | "pageSize">;
  pageSize: number;
  /** Position of codes[0] in the whole list. */
  offset: number;
  codes: string[];
  total: number;
};

const KEY = "fkdm-admin-report-nav";

export function rememberReportList(ctx: ListContext) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(ctx));
  } catch {}
}

function read(): ListContext | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "null") as ListContext | null;
  } catch {
    return null;
  }
}

/**
 * The reports before and after this one in the remembered list; a missing neighbour past the
 * loaded codes is fetched (the page holding it) and added to the remembered list.
 */
export function useReportNeighbors(code: string) {
  const [ctx, setCtx] = useState<ListContext | null>(null);
  useEffect(() => setCtx(read()), []);

  const local = ctx ? ctx.codes.indexOf(code) : -1;
  const position = ctx && local >= 0 ? ctx.offset + local : -1;

  const fetchAt = useCallback(
    async (global: number) => {
      if (!ctx || global < 0 || global >= ctx.total) return;
      const page = Math.floor(global / ctx.pageSize) + 1;
      const res = await api.admin.reports.list({ ...ctx.input, page, pageSize: ctx.pageSize });
      const start = (page - 1) * ctx.pageSize;
      const codes = res.items.map((r) => r.code);
      // Join the fetched page to what we have when they touch; otherwise keep the fetched page.
      let next: ListContext;
      if (start === ctx.offset + ctx.codes.length)
        next = { ...ctx, codes: [...ctx.codes, ...codes], total: res.total };
      else if (start + codes.length === ctx.offset)
        next = { ...ctx, offset: start, codes: [...codes, ...ctx.codes], total: res.total };
      else next = { ...ctx, offset: start, codes, total: res.total };
      rememberReportList(next);
      setCtx(next);
    },
    [ctx],
  );

  // Make sure both neighbours are known before they are clicked.
  useEffect(() => {
    if (!ctx || position < 0) return;
    if (local === 0 && position > 0) void fetchAt(position - 1).catch(() => {});
    if (local === ctx.codes.length - 1 && position + 1 < ctx.total)
      void fetchAt(position + 1).catch(() => {});
  }, [ctx, local, position, fetchAt]);

  if (!ctx || position < 0) return null;
  return {
    position: position + 1,
    total: ctx.total,
    prev: local > 0 ? ctx.codes[local - 1] : undefined,
    next: local < ctx.codes.length - 1 ? ctx.codes[local + 1] : undefined,
  };
}
