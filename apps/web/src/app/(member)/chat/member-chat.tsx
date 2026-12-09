import { ChatView } from "@/components/chat/chat-view";

/** `failed`: the API could not open the chat and sent the person back (/chat/gagal). */
export function MemberChat({ failed = false }: { failed?: boolean }) {
  return (
    <>
      <h1 className="mb-6 text-2xl font-extrabold tracking-tight text-malam sm:text-3xl">
        Diskusi wilayah
      </h1>
      <ChatView failed={failed} />
    </>
  );
}
