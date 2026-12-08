import type { Metadata } from "next";
import { BiodataGate } from "./biodata-gate";
import { ReportWizard } from "./report-wizard";

export const metadata: Metadata = { title: "Buat Laporan | FKDM Jakarta" };

// The page renders only after MemberShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function NewReportPage() {
  return (
    <BiodataGate>
      <ReportWizard />
    </BiodataGate>
  );
}
