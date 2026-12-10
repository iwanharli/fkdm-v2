import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageFallback } from "@/components/admin/page-fallback";
import { SuperadminOnly } from "@/components/admin/superadmin-only";
import { ListSkeleton } from "@/components/skeletons";
import { ChatPageView } from "./chat-page-view";

export const metadata: Metadata = { title: "Kelola Chat | Panel Petugas FKDM" };

// The page renders only after AdminShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

/** Kelola Chat, for superadmins; everyone chats through the floating chat button. */
export default function AdminChatPage() {
  return (
    <Suspense
      fallback={
        <AdminPageFallback>
          <ListSkeleton label="ruang chat" count={6} />
        </AdminPageFallback>
      }
    >
      <SuperadminOnly title="Kelola Chat" what="Kelola Chat">
        <ChatPageView />
      </SuperadminOnly>
    </Suspense>
  );
}
