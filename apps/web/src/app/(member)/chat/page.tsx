import type { Metadata } from "next";
import { MemberChat } from "./member-chat";

export const metadata: Metadata = { title: "Chat | FKDM Jakarta" };

// The page renders only after MemberShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function ChatPage() {
  return <MemberChat />;
}
