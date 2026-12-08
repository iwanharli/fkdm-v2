"use client";

import { CrashPanel } from "@/components/crash-panel";

/** Unexpected errors on pelapor pages; the header and menu stay usable. */
export default function MemberError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <CrashPanel error={error} retry={retry} home={{ href: "/reports", label: "Ke laporan saya" }} />
  );
}
