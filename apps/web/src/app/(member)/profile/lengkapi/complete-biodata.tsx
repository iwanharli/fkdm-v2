"use client";

import { ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { BiodataForm } from "@/components/account/biodata-form";
import { useMe } from "@/components/member-shell";

/** Biodata gate: a pelapor lands here from "Buat laporan" until every required field is filled. */
export function CompleteBiodata() {
  const router = useRouter();
  const me = useMe();
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold tracking-tight text-malam sm:text-3xl">
          Lengkapi biodata
        </h1>
        <p className="mt-2 text-tinta/70">
          {me.biodataMissing.length
            ? "Sebelum membuat laporan, lengkapi biodata Anda terlebih dahulu. Data ini membantu petugas memverifikasi dan menindaklanjuti laporan."
            : "Biodata Anda sudah lengkap. Anda dapat memperbaruinya kapan saja."}
        </p>
        <p className="mt-3 inline-flex items-center gap-2 text-sm text-tinta/60">
          <ShieldCheck className="size-4 text-kelapa" aria-hidden="true" />
          Data pribadi disimpan aman dan tidak ditampilkan kepada publik.
        </p>
      </div>
      <BiodataForm onSaved={() => router.replace("/reports/new")} />
    </div>
  );
}
