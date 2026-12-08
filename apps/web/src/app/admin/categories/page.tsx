import type { Metadata } from "next";
import { SuperadminOnly } from "@/components/admin/superadmin-only";
import { CategoriesView } from "./categories-view";

export const metadata: Metadata = { title: "Kategori Laporan | Panel Petugas FKDM" };

// The page renders only after AdminShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function AdminCategoriesPage() {
  return (
    <SuperadminOnly title="Kategori laporan" what="Kategori laporan">
      <CategoriesView />
    </SuperadminOnly>
  );
}
