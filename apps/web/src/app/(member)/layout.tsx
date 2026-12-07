import { Suspense } from "react";
import { MemberShell } from "@/components/member-shell";

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  // MemberShell reads the URL (usePathname); dynamic routes need it inside Suspense.
  return (
    <Suspense fallback={<div className="min-h-dvh bg-krem" />}>
      <MemberShell>{children}</MemberShell>
    </Suspense>
  );
}
