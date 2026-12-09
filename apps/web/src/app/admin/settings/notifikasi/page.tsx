import type { Metadata } from "next";
import { Suspense } from "react";
import { SuperadminOnly } from "@/components/admin/superadmin-only";
import { SettingsView } from "../settings-view";

export const metadata: Metadata = { title: "Notifikasi | Pengaturan Sistem | Panel Petugas FKDM" };

// The page renders only after AdminShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function SettingsNotificationsPage() {
  return (
    <Suspense>
      <SuperadminOnly title="Pengaturan sistem" what="Pengaturan sistem">
        <SettingsView section="notifikasi" />
      </SuperadminOnly>
    </Suspense>
  );
}
