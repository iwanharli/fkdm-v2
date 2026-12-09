import { Home, LifeBuoy } from "lucide-react";
import Link from "next/link";
import { ContentHero, ContentShell } from "@/components/landing/content-shell";
import { ErrorMascot } from "@/components/ui/error-mascot";

export default function NotFound() {
  return (
    <ContentShell>
      <ContentHero
        title="Halaman tidak ditemukan"
        crumb="404"
        lead="Alamat yang Anda buka tidak ada atau sudah dipindahkan."
      />
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-5 py-12 sm:px-8">
        <ErrorMascot kind="notFound" className="mr-2 size-28" />
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full bg-malam px-5 py-3 text-sm font-bold text-white transition hover:bg-malam-2"
        >
          <Home className="size-4" aria-hidden="true" /> Ke beranda
        </Link>
        <Link
          href="/bantuan"
          className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-bold text-malam ring-1 ring-malam/15 transition hover:ring-malam/40"
        >
          <LifeBuoy className="size-4" aria-hidden="true" /> Bantuan
        </Link>
      </div>
    </ContentShell>
  );
}
