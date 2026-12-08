"use client";

import { LockKeyhole } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useStaff } from "./admin-shell";
import { PageHeader } from "./page-header";

/**
 * Pages only superadmins may use (users, categories, settings). Other staff see the page title
 * and why, instead of an access error from the API (which still checks the role).
 */
export function SuperadminOnly({
  children,
  title,
  what,
}: {
  children: ReactNode;
  title: string;
  /** What the page manages, e.g. "Akun pengguna". */
  what: string;
}) {
  const me = useStaff();
  if (me.role === "superadmin") return children;
  return (
    <>
      <PageHeader title={title} />
      <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-2xl bg-white px-6 py-12 text-center ring-1 ring-malam/[0.07]">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-malam/[0.06] text-malam/60">
          <LockKeyhole className="size-7" aria-hidden="true" />
        </span>
        <div>
          <p className="text-lg font-extrabold text-malam">Khusus superadmin</p>
          <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-tinta/60">
            {what} hanya dapat dikelola superadmin. Hubungi superadmin bila ada yang perlu diubah.
          </p>
        </div>
        <Link
          href="/admin"
          className="mt-1 rounded-xl px-4 py-2 text-sm font-bold text-malam ring-1 ring-malam/15 hover:bg-malam/5"
        >
          Ke dashboard
        </Link>
      </div>
    </>
  );
}
