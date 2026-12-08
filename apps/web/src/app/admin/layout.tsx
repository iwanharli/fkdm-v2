import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = { title: "Panel Petugas | FKDM Jakarta" };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  // AdminShell reads the URL (usePathname); dynamic routes need it inside Suspense.
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#f6f1e6]" />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
