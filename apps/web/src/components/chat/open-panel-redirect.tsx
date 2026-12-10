"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Spinner } from "@/components/ui/form";
import { OPEN_ROOM_KEY } from "./chat-widget";

/**
 * Old chat addresses (/chat, /chat/gagal, bookmarks and v1 links): chat now lives in the
 * floating panel, so go home and open it there.
 */
export function OpenPanelRedirect() {
  const router = useRouter();
  useEffect(() => {
    sessionStorage.setItem(OPEN_ROOM_KEY, "*");
    router.replace("/dashboard");
  }, [router]);
  return (
    <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-tinta/70">
      <Spinner className="size-5 text-malam/50" /> Membuka chat…
    </div>
  );
}
