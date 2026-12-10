import { redirect } from "next/navigation";

/** Old address the API used when the chat app could not open; chat now lives in the panel. */
export default function AdminChatFailedPage() {
  redirect("/admin/chat");
}
