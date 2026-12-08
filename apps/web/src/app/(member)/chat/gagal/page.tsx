import type { Metadata } from "next";
import { MemberChat } from "../member-chat";

export const metadata: Metadata = { title: "Chat | FKDM Jakarta" };
export const instant = false;

/** Where the API sends people when the chat could not be opened. */
export default function ChatFailedPage() {
  return <MemberChat failed />;
}
