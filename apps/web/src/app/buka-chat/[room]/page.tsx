import type { Metadata } from "next";
import { Suspense } from "react";
import { OpenChatRoom } from "./open-chat-room";

export const metadata: Metadata = {
  title: "Membuka chat | FKDM Jakarta",
  robots: { index: false },
};

/**
 * Link from a chat notification (bell or browser push): goes to the person's home page and
 * opens that room in the floating chat panel.
 */
export default function OpenChatRoomPage() {
  return (
    <Suspense>
      <OpenChatRoom />
    </Suspense>
  );
}
