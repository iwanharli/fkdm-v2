import type { Metadata } from "next";
import { Suspense } from "react";
import { MemberReportsSkeleton } from "@/components/skeletons";
import { MyReports } from "./my-reports";

export const metadata: Metadata = { title: "Laporan Saya | FKDM Jakarta" };

// The page renders only after MemberShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function MyReportsPage() {
  return (
    <Suspense fallback={<MemberReportsSkeleton />}>
      <MyReports />
    </Suspense>
  );
}
