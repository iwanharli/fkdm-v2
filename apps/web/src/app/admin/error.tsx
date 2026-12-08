"use client";

import { CrashPanel } from "@/components/crash-panel";

/** Unexpected errors inside the staff panel; the sidebar and top bar stay usable. */
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="py-10">
      <CrashPanel error={error} retry={retry} home={{ href: "/admin", label: "Ke dashboard" }} />
    </div>
  );
}
