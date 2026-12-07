import type { Metadata } from "next";
import { ProfileView } from "./profile-view";

export const metadata: Metadata = { title: "Profil — FKDM Jakarta" };

export default function ProfilePage() {
  return <ProfileView />;
}
