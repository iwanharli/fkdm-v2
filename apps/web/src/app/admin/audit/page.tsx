import type { Metadata } from "next";
import { SuperadminOnly } from "@/components/admin/superadmin-only";
import { AuditView } from "./audit-view";

export const metadata: Metadata = { title: "Log Audit | Panel Petugas FKDM" };

// The page renders only after AdminShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function AdminAuditPage() {
  return (
    <SuperadminOnly title="Log audit" what="Log audit">
      <AuditView />
    </SuperadminOnly>
  );
}
