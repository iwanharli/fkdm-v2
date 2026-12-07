import type { Metadata } from "next";
import { Suspense } from "react";
import { MyReportDetail } from "./my-report-detail";

export const metadata: Metadata = { title: "Detail Laporan — FKDM Jakarta" };

export default function MyReportPage() {
  return (
    <Suspense>
      <MyReportDetail />
    </Suspense>
  );
}
