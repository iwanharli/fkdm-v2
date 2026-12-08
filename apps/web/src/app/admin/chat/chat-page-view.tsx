"use client";

import { PageHeader } from "@/components/admin/page-header";
import { ChatView } from "@/components/chat/chat-view";

export function ChatPageView() {
  return (
    <>
      <PageHeader
        title="Chat"
        subtitle="Diskusi dengan pelapor dan petugas di wilayah tugas Anda"
      />
      <ChatView />
    </>
  );
}
