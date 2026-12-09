import { SettingsFrameStaff } from "../profile-view";

/** The settings menu stays mounted while the sections (child routes) change. */
export default function AdminProfileSettingsLayout({ children }: { children: React.ReactNode }) {
  return <SettingsFrameStaff>{children}</SettingsFrameStaff>;
}
