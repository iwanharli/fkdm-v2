import { ProfileFrame } from "./profile-view";

/** Header and tabs stay mounted while the tabs (child routes) change. */
export default function AdminProfileLayout({ children }: { children: React.ReactNode }) {
  return <ProfileFrame>{children}</ProfileFrame>;
}
