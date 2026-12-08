"use client";

import { isStaff } from "@fkdm/shared";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Spinner } from "@/components/ui/form";
import { api } from "@/lib/api";
import { rememberNext } from "@/lib/stored-state";

export function OpenReport() {
  const router = useRouter();
  const { code } = useParams<{ code: string }>();

  useEffect(() => {
    const safe = encodeURIComponent(code);
    api.me().then(
      (me) => router.replace(isStaff(me.role) ? `/admin/reports/${safe}` : `/reports/${safe}`),
      // Not signed in: come back here after signing in, then go on to the report.
      () => {
        rememberNext(`/laporan/view/${safe}`);
        router.replace("/login");
      },
    );
  }, [code, router]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-krem text-malam/70">
      <Spinner className="size-7" />
      <p className="text-sm">Membuka laporan…</p>
    </div>
  );
}
