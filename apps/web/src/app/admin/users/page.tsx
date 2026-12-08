import type { Metadata } from "next";
import { Suspense } from "react";
import { SuperadminOnly } from "@/components/admin/superadmin-only";
import { UsersView } from "./users-view";

export const metadata: Metadata = { title: "Pengguna & Akses | Panel Petugas FKDM" };

// The page renders only after AdminShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function AdminUsersPage() {
  return (
    <Suspense>
      <SuperadminOnly title="Pengguna & akses" what="Akun pengguna">
        <UsersView />
      </SuperadminOnly>
    </Suspense>
  );
}
