import type { Metadata } from "next";
import { CompleteBiodata } from "./complete-biodata";

export const metadata: Metadata = { title: "Lengkapi Biodata | FKDM Jakarta" };

// Renders only after MemberShell has loaded the account (see the other pelapor pages).
export const instant = false;

export default function CompleteBiodataPage() {
  return <CompleteBiodata />;
}
