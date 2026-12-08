import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContentHero, ContentShell } from "@/components/landing/content-shell";
import { Spinner } from "@/components/ui/form";
import { getPage } from "@/lib/content";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getPage((await params).slug);
  return { title: typeof page === "object" ? `${page.title} | FKDM Jakarta` : "FKDM Jakarta" };
}

/** Static pages such as Tentang Kami (v1 /halaman/{slug}). */
export default function StaticPage({ params }: Props) {
  return (
    <ContentShell>
      <Suspense
        fallback={
          <div className="flex h-96 items-center justify-center text-malam/60">
            <Spinner className="size-7" />
          </div>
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
        <p className="mx-auto max-w-3xl px-5 py-14 text-tinta/70 sm:px-8">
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
        <p className="mt-12 border-t border-malam/10 pt-5 text-sm text-tinta/50">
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
