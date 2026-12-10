"use client";

import type { ReportsListInput } from "@fkdm/shared";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

/**
 * Stepping through the reports still waiting for review, in the order and with the filters of
 * the admin report list last seen (per browser tab). The waiting list is taken once and kept:
 * a report decided on the way stays in it, so "next" keeps working through the queue.
 */
type ListInput = Omit<ReportsListInput, "page" | "pageSize">;

const LIST_KEY = "fkdm-admin-report-list";
const QUEUE_KEY = "fkdm-admin-report-queue";
const PAGE = 50;
/** Enough for any real queue; past this the last ones are not stepped to. */
const MAX_PAGES = 10;

/** Called by the list each time it shows: the next report page takes a fresh queue. */
export function rememberReportList(ctx: { input: ListInput }) {
  try {
    sessionStorage.setItem(LIST_KEY, JSON.stringify(ctx.input));
    sessionStorage.removeItem(QUEUE_KEY);
  } catch {}
}

function readJson<T>(key: string): T | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}

type Queue = { key: string; codes: string[]; total: number };

async function waitingQueue(input: ListInput): Promise<Queue> {
  const waiting = { ...input, status: "submitted" as const };
  const key = JSON.stringify(waiting);
  const cached = readJson<Queue>(QUEUE_KEY);
  if (cached?.key === key) return cached;
  const codes: string[] = [];
  let total = 0;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await api.admin.reports.list({ ...waiting, page, pageSize: PAGE });
    total = res.total;
    codes.push(...res.items.map((r) => r.code));
    if (codes.length >= res.total || !res.items.length) break;
  }
  const queue = { key, codes, total };
  try {
    sessionStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {}
  return queue;
}

/** Previous and next waiting report around this one; null when opened outside the list. */
export function useReportNeighbors(code: string) {
  const [queue, setQueue] = useState<Queue | null>(null);
  useEffect(() => {
    const input = readJson<ListInput>(LIST_KEY);
    if (!input) return;
    let live = true;
    waitingQueue(input)
      .then((q) => live && setQueue(q))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  if (!queue || !queue.codes.length) return null;
  const i = queue.codes.indexOf(code);
  if (i < 0) return { position: null, total: queue.total, prev: undefined, next: queue.codes[0] };
  return {
    position: i + 1,
    total: queue.total,
    prev: i > 0 ? queue.codes[i - 1] : undefined,
    next: i < queue.codes.length - 1 ? queue.codes[i + 1] : undefined,
  };
}
