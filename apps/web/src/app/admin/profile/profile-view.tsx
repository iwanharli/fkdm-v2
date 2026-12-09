"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ChangePasswordCard } from "@/components/account/change-password";
import { EmailChangeCard } from "@/components/account/email-change";
import { IdentityCard } from "@/components/account/identity-card";
import { ProfileForm } from "@/components/account/profile-form";
import {
  PerformanceSection,
  PrefsForm,
  SecurityOverview,
} from "@/components/account/profile-sections";
import { SessionsCard } from "@/components/account/sessions";
import { SettingsFrame } from "@/components/account/settings-menu";
import { TwoFactorCard } from "@/components/account/two-factor";
import { useStaff } from "@/components/admin/admin-shell";
import { PageHeader } from "@/components/admin/page-header";

const BASE = "/admin/profile";
const TABS = [
  { href: BASE, label: "Profil" },
  { href: `${BASE}/aktivitas`, label: "Aktivitas" },
  { href: `${BASE}/pengaturan`, label: "Pengaturan Akun" },
];

const subtitleFor = (pathname: string) =>
  pathname.startsWith(`${BASE}/pengaturan`)
    ? "Data diri, login, email, dan jam tenang notifikasi"
    : pathname.startsWith(`${BASE}/aktivitas`)
      ? "Jejak tindakan Anda di aplikasi, terbaru di atas"
      : "Identitas akun, kinerja tinjauan, dan keamanan akun Anda";

/**
 * The staff member's own account. Rendered by `layout.tsx`, so the header and tabs stay
 * mounted while the tabs and settings sections (child routes) change.
 */
export function ProfileFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <>
      <PageHeader title="Profil saya" subtitle={subtitleFor(pathname)} tabs={TABS} />
      {children}
    </>
  );
}

/** Settings menu for `pengaturan/layout.tsx`; the role decides which email options show. */
export function SettingsFrameStaff({ children }: { children: ReactNode }) {
  const me = useStaff();
  return (
    // The panel's scroll area is padded past its top bar, and sticky counts from that padding.
    <div className="[--settings-top:0px]">
      <SettingsFrame base={BASE} userRole={me.role}>
        {children}
      </SettingsFrame>
    </div>
  );
}

export function ProfileOverview() {
  return (
    <div className="space-y-6">
      <IdentityCard />
      <PerformanceSection />
      <SecurityOverview />
    </div>
  );
}

export function DataDiriSection() {
  return (
    <div className="space-y-6">
      <IdentityCard />
      <ProfileForm />
      <EmailChangeCard />
    </div>
  );
}

export function SecuritySection() {
  return (
    <div className="space-y-6">
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <ChangePasswordCard />
        <TwoFactorCard />
      </div>
      <SessionsCard />
    </div>
  );
}

export function EmailPrefsSection() {
  const me = useStaff();
  return <PrefsForm userRole={me.role} part="email" />;
}

export function QuietPrefsSection() {
  const me = useStaff();
  return <PrefsForm userRole={me.role} part="quiet" />;
}
