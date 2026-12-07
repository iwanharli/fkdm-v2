import type { Metadata } from "next";
import { NotificationsView } from "./notifications-view";

export const metadata: Metadata = { title: "Notifikasi — FKDM Jakarta" };

export default function NotificationsPage() {
  return <NotificationsView />;
}
