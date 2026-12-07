import type { Metadata } from "next";
import { ReportWizard } from "./report-wizard";

export const metadata: Metadata = { title: "Buat Laporan — FKDM Jakarta" };

export default function NewReportPage() {
  return <ReportWizard />;
}
