"use client";

import { CrashPanel } from "@/components/crash-panel";
import { ContentHero, ContentShell } from "@/components/landing/content-shell";

/** Unexpected errors on public pages (landing, help, sign-in). */
export default function PublicError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <ContentShell>
      <ContentHero title="Terjadi kendala" crumb="Galat" />
      <div className="px-5 py-12">
        <CrashPanel error={error} retry={retry} home={{ href: "/", label: "Ke beranda" }} />
      </div>
    </ContentShell>
  );
}
