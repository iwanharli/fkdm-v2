import type { Metadata } from "next";
import { SuperadminOnly } from "@/components/admin/superadmin-only";
import { CategoriesView } from "./categories-view";

export const metadata: Metadata = { title: "Kategori — Panel Petugas FKDM" };

export default function AdminCategoriesPage() {
  return (
    <SuperadminOnly>
      <CategoriesView />
    </SuperadminOnly>
  );
}
