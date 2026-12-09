import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageFallback } from "@/components/admin/page-fallback";
import { ReportDetailSkeleton } from "@/components/skeletons";
import { ReportDetailView } from "./report-detail";

export const metadata: Metadata = { title: "Detail Laporan | Panel Petugas FKDM" };

// The page renders only after AdminShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function AdminReportPage() {
  return (
    <Suspense
      fallback={
        <AdminPageFallback>
          <ReportDetailSkeleton />
        </AdminPageFallback>
      }
    >
      <ReportDetailView />
    </Suspense>
  );
}
