import type { Metadata } from "next";
import { SecurityOverview } from "@/components/account/profile-sections";

export const metadata: Metadata = { title: "Profil | FKDM Jakarta" };

// The page renders only after MemberShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function ProfilePage() {
  return <SecurityOverview />;
}
