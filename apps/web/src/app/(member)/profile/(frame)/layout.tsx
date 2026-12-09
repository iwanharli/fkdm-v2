import { ProfileFrame } from "../profile-view";

/** Identity card and tabs stay mounted while the tabs (child routes) change. */
export default function ProfileFrameLayout({ children }: { children: React.ReactNode }) {
  return <ProfileFrame>{children}</ProfileFrame>;
}
