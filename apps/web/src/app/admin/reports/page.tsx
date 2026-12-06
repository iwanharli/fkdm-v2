import type { Metadata } from "next";
import { Suspense } from "react";
import { ReportsView } from "./reports-view";

export const metadata: Metadata = { title: "Laporan — Panel Petugas FKDM" };

export default function AdminReportsPage() {
  return (
    <Suspense>
      <ReportsView />
    </Suspense>
  );
}
