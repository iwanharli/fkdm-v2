"use client";

import { ChangePasswordCard } from "@/components/account/change-password";
import { ProfileForm } from "@/components/account/profile-form";
import { SessionsCard } from "@/components/account/sessions";
import { TwoFactorCard } from "@/components/account/two-factor";
import { PageHeader } from "@/components/admin/page-header";

export function ProfileView() {
  return (
    <>
      <PageHeader title="Profil saya" subtitle="Kelola informasi akun dan keamanan masuk Anda" />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <ProfileForm />
        <div className="space-y-6">
          <ChangePasswordCard />
          <TwoFactorCard />
          <SessionsCard />
        </div>
      </div>
    </>
  );
}
