import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { KawungPattern } from "./ornaments";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/** Public text pages (help, privacy, ...): the landing header and footer around a navy title band. */
export function ContentShell({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="min-h-dvh bg-krem">{children}</main>
      <SiteFooter />
    </>
  );
}

export function ContentHero({
  title,
  lead,
  crumb,
}: {
  title: string;
  lead?: string;
  crumb: string;
}) {
  return (
    <section className="relative isolate overflow-hidden bg-malam pt-32 pb-14 text-white">
      <KawungPattern id="kawung-content" className="-z-10 text-white/[0.04]" />
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <nav
          aria-label="Lokasi halaman"
          className="flex items-center gap-1.5 text-sm text-white/55"
        >
          <Link href="/" className="hover:text-emas">
            Beranda
          </Link>
          <ChevronRight className="size-3.5" aria-hidden="true" />
          <span className="text-white/80">{crumb}</span>
        </nav>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
          {title}
        </h1>
        {lead && <p className="mt-3 max-w-2xl text-lg leading-relaxed text-white/75">{lead}</p>}
      </div>
    </section>
  );
}
