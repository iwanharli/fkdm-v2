"use client";

import { isStaff } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { OPEN_ROOM_KEY } from "@/components/chat/chat-widget";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";

export function OpenChatRoom() {
  const { room } = useParams<{ room: string }>();
  const router = useRouter();
  const me = useQuery({ ...orpc.me.queryOptions(), retry: false });

  useEffect(() => {
    if (me.isError) {
      router.replace("/login");
      return;
    }
    if (!me.data) return;
    sessionStorage.setItem(OPEN_ROOM_KEY, decodeURIComponent(room));
    router.replace(isStaff(me.data.role) ? "/admin" : "/dashboard");
  }, [me.data, me.isError, room, router]);

  return (
    <div className="flex min-h-dvh items-center justify-center gap-3 bg-krem text-sm text-tinta/70">
      <Spinner className="size-5 text-malam/50" /> Membuka chat…
    </div>
  );
}
