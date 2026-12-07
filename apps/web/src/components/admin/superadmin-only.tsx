"use client";

import { ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { useStaff } from "./admin-shell";

/** Pages for the superadmin only; other staff see a short explanation instead. */
export function SuperadminOnly({ children }: { children: ReactNode }) {
  const me = useStaff();
  if (me.role === "superadmin") return children;
  return (
    <div className="mx-auto mt-16 max-w-md rounded-3xl bg-white p-8 text-center ring-1 ring-malam/[0.07]">
      <ShieldAlert className="mx-auto size-10 text-ondel" aria-hidden="true" />
      <h1 className="mt-4 text-xl font-extrabold text-malam">Khusus superadmin</h1>
      <p className="mt-2 text-sm text-tinta/60">Halaman ini hanya dapat dibuka oleh superadmin.</p>
    </div>
  );
}
