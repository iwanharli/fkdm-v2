import type { Metadata } from "next";
import { OpenPanelRedirect } from "@/components/chat/open-panel-redirect";

export const metadata: Metadata = { title: "Chat | FKDM Jakarta" };

// The page renders only after MemberShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

/** Chat is the floating panel now: this address opens it on the home page. */
export default function ChatPage() {
  return <OpenPanelRedirect />;
}
