import type { Metadata } from "next";
import { Suspense } from "react";
import { MemberReportDetailSkeleton } from "@/components/skeletons";
import { MyReportDetail } from "./my-report-detail";

export const metadata: Metadata = { title: "Detail Laporan | FKDM Jakarta" };

// The page renders only after MemberShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function MyReportPage() {
  return (
    <Suspense fallback={<MemberReportDetailSkeleton />}>
      <MyReportDetail />
    </Suspense>
  );
}
