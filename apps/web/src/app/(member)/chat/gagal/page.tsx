import type { Metadata } from "next";
import { OpenPanelRedirect } from "@/components/chat/open-panel-redirect";

export const metadata: Metadata = { title: "Chat | FKDM Jakarta" };
export const instant = false;

/** Old address the API used when the chat app could not open: open the panel instead. */
export default function ChatFailedPage() {
  return <OpenPanelRedirect />;
}
