import { ChatView } from "@/components/chat/chat-view";

/** `failed`: the API could not open the chat and sent the person back (/chat/gagal). */
export function MemberChat({ failed = false }: { failed?: boolean }) {
  return (
    <>
      <div className="mb-8">
        <p className="text-xs font-bold tracking-[0.25em] text-ondel uppercase">Diskusi wilayah</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-malam sm:text-3xl">Chat</h1>
      </div>
      <ChatView failed={failed} />
    </>
  );
}
