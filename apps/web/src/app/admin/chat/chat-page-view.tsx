"use client";

import { PageHeader } from "@/components/admin/page-header";
import { ChatView } from "@/components/chat/chat-view";

/** `failed`: the API could not open the chat and sent the person back (/admin/chat/gagal). */
export function ChatPageView({ failed = false }: { failed?: boolean }) {
  return (
    <>
      <PageHeader
        title="Diskusi wilayah"
        subtitle="Diskusi dengan pelapor dan petugas di wilayah tugas Anda"
      />
      <ChatView failed={failed} />
    </>
  );
}
