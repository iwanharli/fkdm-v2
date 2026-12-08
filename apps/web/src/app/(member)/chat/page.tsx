import type { Metadata } from "next";
import { ChatView } from "@/components/chat/chat-view";

export const metadata: Metadata = { title: "Chat — FKDM Jakarta" };

// The page renders only after MemberShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function ChatPage() {
  return (
    <>
      <div className="mb-8">
        <p className="text-xs font-bold tracking-[0.25em] text-ondel uppercase">Diskusi wilayah</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-malam sm:text-3xl">Chat</h1>
      </div>
      <ChatView />
    </>
  );
}
