"use client";

import { useQuery } from "@tanstack/react-query";
import { orpc } from "@/lib/api";

// Temporary wiring check between web and API; replace with the real home page.
export function ApiStatus() {
  const { data, error, isPending } = useQuery(orpc.ping.queryOptions({ input: { name: "web" } }));

  if (isPending) return <p className="text-muted-foreground">Menghubungi API…</p>;
  if (error) return <p className="text-destructive">API tidak terjangkau: {error.message}</p>;
  return <p>API: {data.message}</p>;
}
