import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContentHero, ContentShell } from "@/components/landing/content-shell";
import { ArticleSkeleton } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getPage } from "@/lib/content";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getPage((await params).slug);
  return { title: typeof page === "object" ? `${page.title} | FKDM Jakarta` : "FKDM Jakarta" };
}

// The pages the footer links to are rendered ahead of time, so they open without a skeleton;
// any other slug still renders on request.
export function generateStaticParams() {
  return [{ slug: "tentang-kami" }, { slug: "kebijakan-privasi" }, { slug: "syarat-ketentuan" }];
}

/** Static pages such as Tentang Kami (v1 /halaman/{slug}). */
export default function StaticPage({ params }: Props) {
  return (
    <ContentShell>
      <Suspense
        fallback={
          <>
            <section className="bg-[linear-gradient(180deg,#9fd3f1_0%,#d6ecf7_60%,#fbf3e4_100%)] pt-32 pb-14 dark:bg-malam dark:bg-none">
              <div className="mx-auto max-w-5xl space-y-4 px-5 sm:px-8">
                <Skeleton className="h-3 w-40" />
                <Skeleton className="h-9 w-72" />
              </div>
            </section>
            <ArticleSkeleton />
          </>
        }
      >
        <PageBody params={params} />
      </Suspense>
    </ContentShell>
  );
}

async function PageBody({ params }: Props) {
  const page = await getPage((await params).slug);
  if (page === "missing") notFound();
  if (page === "error")
    return (
      <>
        <ContentHero title="Halaman belum dapat dimuat" crumb="Halaman" />
        <p className="mx-auto max-w-3xl px-5 py-14 text-tinta/70 sm:px-8 dark:text-white/70">
          Server sedang tidak dapat dihubungi. Coba muat ulang beberapa saat lagi.
        </p>
      </>
    );
  return (
    <>
      <ContentHero title={page.title} crumb={page.title} />
      <article className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
        {/* Sanitised by the API (apps/api/src/content.ts). */}
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: HTML is allow-listed server side */}
        <div className="prose-fkdm" dangerouslySetInnerHTML={{ __html: page.body }} />
        <p className="mt-12 border-t border-malam/10 pt-5 text-sm text-tinta/50 dark:border-white/10 dark:text-white/50">
          Diperbarui{" "}
          {page.updatedAt.toLocaleDateString("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
      </article>
    </>
  );
}
