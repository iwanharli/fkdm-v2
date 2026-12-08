import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { KawungPattern } from "./ornaments";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/** Public text pages (help, privacy, ...): the landing header and footer around a title band (sky by day, navy at night). */
export function ContentShell({ children }: { children: ReactNode }) {
  return (
    <div className="theme-scope">
      <SiteHeader />
      <main className="min-h-dvh bg-krem dark:bg-night">{children}</main>
      <SiteFooter />
    </div>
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
    <section className="relative isolate overflow-hidden bg-[linear-gradient(180deg,#9fd3f1_0%,#d6ecf7_60%,#fbf3e4_100%)] pt-32 pb-14 text-malam dark:bg-malam dark:bg-none dark:text-white">
      <KawungPattern
        id="kawung-content"
        className="-z-10 text-malam/[0.04] dark:text-white/[0.04]"
      />
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <nav
          aria-label="Lokasi halaman"
          className="flex items-center gap-1.5 text-sm text-malam/55 dark:text-white/55"
        >
          <Link href="/" className="hover:text-ondel dark:hover:text-emas">
            Beranda
          </Link>
          <ChevronRight className="size-3.5" aria-hidden="true" />
          <span className="text-malam/80 dark:text-white/80">{crumb}</span>
        </nav>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
          {title}
        </h1>
        {lead && (
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-malam/70 dark:text-white/75">
            {lead}
          </p>
        )}
      </div>
    </section>
  );
}
