"use client";

import { ChangePasswordCard } from "@/components/account/change-password";
import { ProfileForm } from "@/components/account/profile-form";
import { SessionsCard } from "@/components/account/sessions";
import { TwoFactorCard } from "@/components/account/two-factor";

export function ProfileView() {
  return (
    <>
      <div className="mb-8">
        <p className="text-xs font-bold tracking-[0.25em] text-ondel uppercase">Akun</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-malam sm:text-3xl">
          Profil
        </h1>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-2">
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
