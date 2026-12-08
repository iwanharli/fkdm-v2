import type { Metadata } from "next";
import { Suspense } from "react";
import { OpenReport } from "./open-report";

export const metadata: Metadata = {
  title: "Membuka laporan | FKDM Jakarta",
  robots: { index: false },
};

/**
 * v1 report links (/laporan/view/{code}, also the QR code on v1 PDFs). Reports are not public:
 * this sends people to sign in, then to the report in the panel or their own report page.
 */
export default function V1ReportLink() {
  return (
    <Suspense>
      <OpenReport />
    </Suspense>
  );
}
