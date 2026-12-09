import type { Metadata } from "next";
import { ActivityTimeline } from "@/components/account/profile-sections";

export const metadata: Metadata = { title: "Aktivitas | Profil | Panel Petugas FKDM" };

// The page renders only after AdminShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function AdminProfileAktivitasPage() {
  return <ActivityTimeline />;
}
