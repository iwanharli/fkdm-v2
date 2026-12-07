import type { Metadata } from "next";
import { Suspense } from "react";
import { SuperadminOnly } from "@/components/admin/superadmin-only";
import { UsersView } from "./users-view";

export const metadata: Metadata = { title: "Pengguna — Panel Petugas FKDM" };

export default function AdminUsersPage() {
  return (
    <Suspense>
      <SuperadminOnly>
        <UsersView />
      </SuperadminOnly>
    </Suspense>
  );
}
