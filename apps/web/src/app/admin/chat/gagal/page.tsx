import type { Metadata } from "next";
import { ChatPageView } from "../chat-page-view";

export const metadata: Metadata = { title: "Diskusi Wilayah | Panel Petugas FKDM" };
export const instant = false;

/** Where the API sends staff when the chat could not be opened. */
export default function AdminChatFailedPage() {
  return <ChatPageView failed />;
}
