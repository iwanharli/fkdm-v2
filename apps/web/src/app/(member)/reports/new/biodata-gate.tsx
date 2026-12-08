"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { useMe } from "@/components/member-shell";

/** The report form opens only with complete biodata; otherwise the pelapor fills it in first. */
export function BiodataGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const incomplete = useMe().biodataMissing.length > 0;
  useEffect(() => {
    if (incomplete) router.replace("/profile/lengkapi");
  }, [incomplete, router]);
  return incomplete ? null : children;
}
