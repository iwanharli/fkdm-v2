"use client";

import { ChangePasswordCard } from "@/components/account/change-password";
import { EmailChangeCard } from "@/components/account/email-change";
import { IdentityCard } from "@/components/account/identity-card";
import { ProfileForm } from "@/components/account/profile-form";
import {
  ActivityTimeline,
  PerformanceSection,
  PrefsForm,
  SecurityOverview,
} from "@/components/account/profile-sections";
import { SessionsCard } from "@/components/account/sessions";
import { SettingsLayout, type SettingsSlug } from "@/components/account/settings-menu";
import { TwoFactorCard } from "@/components/account/two-factor";
import { useStaff } from "@/components/admin/admin-shell";
import { PageHeader } from "@/components/admin/page-header";

const BASE = "/admin/profile";
const TABS = [
  { href: BASE, label: "Profil" },
  { href: `${BASE}/aktivitas`, label: "Aktivitas" },
  { href: `${BASE}/pengaturan`, label: "Pengaturan" },
];

const SUBTITLE = {
  profil: "Identitas akun, kinerja tinjauan, dan keamanan akun Anda",
  aktivitas: "Jejak tindakan Anda di aplikasi, terbaru di atas",
  pengaturan: "Data diri, login, email, dan jam tenang notifikasi",
};

export type ProfileTab = "profil" | "aktivitas" | "pengaturan" | SettingsSlug;

/** The staff member's own account, one tab per route; each setting has its own sub-route. */
export function ProfileView({ tab = "profil" }: { tab?: ProfileTab }) {
  const me = useStaff();
  const section: SettingsSlug | null =
    tab === "pengaturan" ? "data-diri" : tab in SUBTITLE ? null : (tab as SettingsSlug);
  return (
    <>
      <PageHeader
        title="Profil saya"
        subtitle={SUBTITLE[section ? "pengaturan" : (tab as keyof typeof SUBTITLE)]}
        tabs={TABS}
      />
      {tab === "profil" && (
        <div className="space-y-6">
          <IdentityCard />
          <PerformanceSection />
          <SecurityOverview />
        </div>
      )}
      {tab === "aktivitas" && <ActivityTimeline />}
      {section && (
        // The panel's scroll area is padded past its top bar, and sticky counts from that padding.
        <div className="[--settings-top:0px]">
          <SettingsLayout base={BASE} userRole={me.role} slug={section}>
            {section === "data-diri" && (
              <div className="space-y-6">
                <IdentityCard />
                <ProfileForm />
                <EmailChangeCard />
              </div>
            )}
            {section === "keamanan" && (
              <div className="space-y-6">
                <div className="grid items-start gap-6 xl:grid-cols-2">
                  <ChangePasswordCard />
                  <TwoFactorCard />
                </div>
                <SessionsCard />
              </div>
            )}
            {section === "email" && <PrefsForm userRole={me.role} part="email" />}
            {section === "jam-tenang" && <PrefsForm userRole={me.role} part="quiet" />}
          </SettingsLayout>
        </div>
      )}
    </>
  );
}
