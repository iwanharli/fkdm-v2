"use client";

import { useQuery } from "@tanstack/react-query";
import { orpc } from "@/lib/api";

/** Chat rooms and unread messages; also feeds the menu badges. */
export function useChatStatus(enabled = true) {
  return useQuery({
    ...orpc.chat.status.queryOptions(),
    enabled,
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
}

/** "Kel Pasar Manggis - 31.74.02.1006" → name and region code. */
export function splitRoomName(name: string) {
  const m = /^(.*) - (\d{2}(?:\.[\d.]+)?)$/.exec(name);
  return m ? { name: m[1] ?? name, code: m[2] ?? null } : { name, code: null };
}
