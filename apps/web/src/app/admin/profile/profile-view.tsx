"use client";

import { ChangePasswordCard } from "@/components/account/change-password";
import { IdentityCard } from "@/components/account/identity-card";
import { ProfileForm } from "@/components/account/profile-form";
import {
  ActivityTimeline,
  PerformanceSection,
  PrefsForm,
  SecurityOverview,
} from "@/components/account/profile-sections";
import { SessionsCard } from "@/components/account/sessions";
import { TwoFactorCard } from "@/components/account/two-factor";
import { useStaff } from "@/components/admin/admin-shell";
import { PageHeader } from "@/components/admin/page-header";

const TABS = [
  { href: "/admin/profile", label: "Profil" },
  { href: "/admin/profile/keamanan", label: "Keamanan" },
  { href: "/admin/profile/aktivitas", label: "Aktivitas" },
  { href: "/admin/profile/notifikasi", label: "Notifikasi" },
];

const SUBTITLE = {
  profil: "Identitas akun dan kinerja tinjauan Anda",
  keamanan: "Kata sandi, verifikasi dua langkah, perangkat, dan riwayat masuk",
  aktivitas: "Jejak tindakan Anda di aplikasi, terbaru di atas",
  notifikasi: "Email yang Anda terima dan jam tenang notifikasi push",
};

/** The staff member's own account, one tab per route. */
export function ProfileView({ tab = "profil" }: { tab?: keyof typeof SUBTITLE }) {
  const me = useStaff();
  return (
    <>
      <PageHeader title="Profil saya" subtitle={SUBTITLE[tab]} tabs={TABS} />
      {tab === "profil" && (
        <div className="space-y-6">
          <IdentityCard />
          <PerformanceSection />
          <ProfileForm />
        </div>
      )}
      {tab === "keamanan" && (
        <div className="space-y-6">
          <SecurityOverview />
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <ChangePasswordCard />
            <TwoFactorCard />
          </div>
          <SessionsCard />
        </div>
      )}
      {tab === "aktivitas" && <ActivityTimeline />}
      {tab === "notifikasi" && <PrefsForm userRole={me.role} />}
    </>
  );
}
