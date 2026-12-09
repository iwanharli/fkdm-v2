"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BiodataForm } from "@/components/account/biodata-form";
import { ChangePasswordCard } from "@/components/account/change-password";
import { EmailChangeCard } from "@/components/account/email-change";
import { IdentityCard } from "@/components/account/identity-card";
import { MyReportsStats, PrefsForm } from "@/components/account/profile-sections";
import { SessionsCard } from "@/components/account/sessions";
import { TwoFactorCard } from "@/components/account/two-factor";
import { useGoogleEnabled } from "@/lib/use-google";
import { cn } from "@/lib/utils";

const BASE = "/profile";
const TABS = [
  { href: BASE, label: "Profil" },
  { href: `${BASE}/aktivitas`, label: "Aktivitas" },
  { href: `${BASE}/pengaturan`, label: "Pengaturan" },
];

/**
 * The pelapor's own account: identity, report numbers and the tabs. Rendered by the
 * `(frame)/layout.tsx`, so it stays mounted while the tabs and settings sections (child routes)
 * change; only the part below the tabs is swapped.
 */
export function ProfileFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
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
              scroll={false}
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
      {children}
    </>
  );
}

export function DataDiriSection() {
  const googleEnabled = useGoogleEnabled();
  return (
    <div className="space-y-6">
      <BiodataForm />
      {!googleEnabled && <EmailChangeCard hideWhenUnset />}
    </div>
  );
}

export function SecuritySection() {
  return (
    <div className="space-y-6">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <ChangePasswordCard />
        <TwoFactorCard />
      </div>
      <SessionsCard />
    </div>
  );
}

export const EmailPrefsSection = () => <PrefsForm userRole="member" part="email" />;
export const QuietPrefsSection = () => <PrefsForm userRole="member" part="quiet" />;
