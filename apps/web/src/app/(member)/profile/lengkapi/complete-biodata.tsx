"use client";

import { useRouter } from "next/navigation";
import { BiodataForm } from "@/components/account/biodata-form";
import { useMe } from "@/components/member-shell";

/** Biodata gate: a pelapor lands here from "Buat laporan" until every required field is filled. */
export function CompleteBiodata() {
  const router = useRouter();
  const me = useMe();
  return (
    <div>
      <div className="mb-4">
        <h1 className="text-2xl font-extrabold tracking-tight text-malam">
          Lengkapi biodata
        </h1>
        <p className="mt-1 text-sm text-tinta/70">
          {me.biodataMissing.length
            ? "Lengkapi biodata sebelum membuat laporan. Data ini membantu petugas memverifikasi dan menindaklanjuti laporan Anda."
            : "Biodata Anda sudah lengkap. Anda dapat memperbaruinya kapan saja."}
        </p>
      </div>
      <BiodataForm onSaved={() => router.replace("/reports/new")} />
    </div>
  );
}
