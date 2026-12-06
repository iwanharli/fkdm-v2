import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { ReportWizard } from "./report-wizard";

export const metadata: Metadata = { title: "Buat Laporan — FKDM Jakarta" };

export default function NewReportPage() {
  return (
    <AppShell>
      <ReportWizard />
    </AppShell>
  );
}
