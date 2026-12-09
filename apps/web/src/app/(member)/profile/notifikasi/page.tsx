import type { Metadata } from "next";
import { ProfileView } from "../profile-view";

export const metadata: Metadata = { title: "Notifikasi | Profil | FKDM Jakarta" };

// The page renders only after MemberShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function ProfileNotifikasiPage() {
  return <ProfileView tab="notifikasi" />;
}
