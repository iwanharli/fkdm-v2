import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageFallback } from "@/components/admin/page-fallback";
import { MembersSkeleton } from "@/components/skeletons";
import { MembersView } from "./members-view";

export const metadata: Metadata = { title: "Data Pelapor | Panel Petugas FKDM" };

// The page renders only after AdminShell has loaded the signed-in account, so Next.js cannot
// render it while prerendering to check instant navigation; skip that check here.
export const instant = false;

export default function MembersPage() {
  return (
    <Suspense
      fallback={
        <AdminPageFallback>
          <MembersSkeleton />
        </AdminPageFallback>
      }
    >
      <MembersView />
    </Suspense>
  );
}
