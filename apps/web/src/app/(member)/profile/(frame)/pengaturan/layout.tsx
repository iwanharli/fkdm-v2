import { SettingsFrame } from "@/components/account/settings-menu";

/** The settings menu stays mounted while the sections (child routes) change. */
export default function ProfileSettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <SettingsFrame base="/profile" userRole="member">
      {children}
    </SettingsFrame>
  );
}
