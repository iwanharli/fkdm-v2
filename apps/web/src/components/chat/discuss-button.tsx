"use client";

import { useQuery } from "@tanstack/react-query";
import { MessagesSquare } from "lucide-react";
import { orpc } from "@/lib/api";
import { useChatStatus } from "./chat-view";
import { openChat } from "./chat-widget";

/**
 * "Diskusikan di chat": opens the chat panel to share this report into a region room. Shown only
 * when sharing can be allowed (chat on, not pemantau, not sensitive, pelapor: own and not
 * rejected); the server checks the rules again.
 */
export function DiscussInChatButton({
  report,
  own,
  className,
}: {
  report: { code: string; sensitive: boolean; status: string };
  /** The signed-in pelapor filed this report (ignored for staff). */
  own?: boolean;
  className?: string;
}) {
  const chat = useChatStatus();
  const me = useQuery(orpc.me.queryOptions());
  const role = me.data?.role;
  const staff = role === "admin" || role === "superadmin";
  const allowed =
    !!chat.data?.enabled &&
    !report.sensitive &&
    role !== "viewer" &&
    (staff || (own && report.status !== "rejected"));
  if (!role || !allowed) return null;
  return (
    <button type="button" onClick={() => openChat(report.code)} className={className}>
      <MessagesSquare className="size-4" aria-hidden="true" /> Diskusikan di chat
    </button>
  );
}
