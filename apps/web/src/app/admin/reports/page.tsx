import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageFallback } from "@/components/admin/page-fallback";
import { ReportsTableSkeleton } from "@/components/skeletons";
import { ReportsView } from "./reports-view";

export const metadata: Metadata = { title: "Semua Laporan | Panel Petugas FKDM" };

// The page renders only after AdminShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function AdminReportsPage() {
  return (
    <Suspense
      fallback={
        <AdminPageFallback>
          <ReportsTableSkeleton />
        </AdminPageFallback>
      }
    >
      <ReportsView />
    </Suspense>
  );
}
