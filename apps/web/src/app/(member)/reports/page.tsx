import type { Metadata } from "next";
import { Suspense } from "react";
import { MyReports } from "./my-reports";

export const metadata: Metadata = { title: "Laporan Saya — FKDM Jakarta" };

export default function MyReportsPage() {
  return (
    <Suspense>
      <MyReports />
    </Suspense>
  );
}
