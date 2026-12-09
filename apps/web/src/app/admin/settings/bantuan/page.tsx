import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageFallback } from "@/components/admin/page-fallback";
import { SuperadminOnly } from "@/components/admin/superadmin-only";
import { ListSkeleton } from "@/components/skeletons";
import { SettingsView } from "../settings-view";

export const metadata: Metadata = {
  title: "Tanya Jawab | Pengaturan Sistem | Panel Petugas FKDM",
};

// The page renders only after AdminShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function SettingsHelpPage() {
  return (
    <Suspense
      fallback={
        <AdminPageFallback>
          <ListSkeleton label="pertanyaan bantuan" count={4} />
        </AdminPageFallback>
      }
    >
      <SuperadminOnly title="Pengaturan sistem" what="Pengaturan sistem">
        <SettingsView section="bantuan" />
      </SuperadminOnly>
    </Suspense>
  );
}
