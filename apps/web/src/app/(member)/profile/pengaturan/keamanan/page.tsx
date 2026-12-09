import type { Metadata } from "next";
import { ProfileView } from "../../profile-view";

export const metadata: Metadata = {
  title: "Login dan keamanan | Pengaturan | Profil | FKDM Jakarta",
};

// The page renders only after MemberShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function ProfilePengaturanKeamananPage() {
  return <ProfileView tab="keamanan" />;
}
