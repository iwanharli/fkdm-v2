import type { Metadata } from "next";
import { Suspense } from "react";
import { ReportDetailView } from "./report-detail";

export const metadata: Metadata = { title: "Detail Laporan — Panel Petugas FKDM" };

export default function AdminReportPage() {
  return (
    <Suspense>
      <ReportDetailView />
    </Suspense>
  );
}
