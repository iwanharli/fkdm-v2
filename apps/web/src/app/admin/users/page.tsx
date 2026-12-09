import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageFallback } from "@/components/admin/page-fallback";
import { SuperadminOnly } from "@/components/admin/superadmin-only";
import { TableSkeleton } from "@/components/skeletons";
import { UsersView } from "./users-view";

export const metadata: Metadata = { title: "Pengguna & Akses | Panel Petugas FKDM" };

// The page renders only after AdminShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function AdminUsersPage() {
  return (
    <Suspense
      fallback={
        <AdminPageFallback>
          <TableSkeleton label="pengguna" cols={7} />
        </AdminPageFallback>
      }
    >
      <SuperadminOnly title="Pengguna & akses" what="Akun pengguna">
        <UsersView />
      </SuperadminOnly>
    </Suspense>
  );
}
