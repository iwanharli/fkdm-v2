"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BiodataForm } from "@/components/account/biodata-form";
import { ChangePasswordCard } from "@/components/account/change-password";
import { EmailChangeCard } from "@/components/account/email-change";
import { IdentityCard } from "@/components/account/identity-card";
import {
  ActivityTimeline,
  MyReportsStats,
  PrefsForm,
  SecurityOverview,
} from "@/components/account/profile-sections";
import { SessionsCard } from "@/components/account/sessions";
import { SettingsLayout, type SettingsSlug } from "@/components/account/settings-menu";
import { TwoFactorCard } from "@/components/account/two-factor";
import { GOOGLE_ENABLED } from "@/lib/auth";
import { cn } from "@/lib/utils";

const BASE = "/profile";
const TABS = [
  { href: BASE, label: "Profil" },
  { href: `${BASE}/aktivitas`, label: "Aktivitas" },
  { href: `${BASE}/pengaturan`, label: "Pengaturan" },
];

export type ProfileTab = "profil" | "aktivitas" | "pengaturan" | SettingsSlug;

/** The pelapor's own account: identity and report numbers, then one tab per route. */
export function ProfileView({ tab = "profil" }: { tab?: ProfileTab }) {
  const pathname = usePathname();
  const section: SettingsSlug | null =
    tab === "pengaturan" ? "data-diri" : tab === "profil" || tab === "aktivitas" ? null : tab;
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight text-malam sm:text-3xl">Profil</h1>
      <IdentityCard>
        <MyReportsStats />
      </IdentityCard>

      <nav
        aria-label="Bagian profil"
        className="scroll-quiet my-6 flex gap-1 overflow-x-auto rounded-2xl bg-[#eef1f7] p-1.5 ring-1 ring-malam/[0.06]"
      >
        {TABS.map((t) => {
          const active = t.href === BASE ? pathname === BASE : pathname.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative shrink-0 rounded-xl px-4 py-2 text-sm font-bold whitespace-nowrap transition",
                active
                  ? "bg-white text-malam shadow-[0_2px_8px_-2px_rgba(11,23,54,0.18)]"
                  : "text-tinta/65 hover:bg-white/60 hover:text-malam",
              )}
            >
              {t.label}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-4 -bottom-px h-[3px] rounded-t-full bg-emas"
                />
              )}
            </Link>
          );
        })}
      </nav>

      {tab === "profil" && <SecurityOverview />}
      {tab === "aktivitas" && <ActivityTimeline />}
      {section && (
        <SettingsLayout base={BASE} userRole="member" slug={section}>
          {section === "data-diri" && (
            <div className="space-y-6">
              <BiodataForm />
              {!GOOGLE_ENABLED && <EmailChangeCard hideWhenUnset />}
            </div>
          )}
          {section === "keamanan" && (
            <div className="space-y-6">
              <div className="grid items-start gap-6 lg:grid-cols-2">
                <ChangePasswordCard />
                <TwoFactorCard />
              </div>
              <SessionsCard />
            </div>
          )}
          {section === "email" && <PrefsForm userRole="member" part="email" />}
          {section === "jam-tenang" && <PrefsForm userRole="member" part="quiet" />}
        </SettingsLayout>
      )}
    </>
  );
}
