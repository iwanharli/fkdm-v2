import { FileText, LogIn, Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ContentHero, ContentShell } from "@/components/landing/content-shell";
import { FaqSkeleton } from "@/components/skeletons";
import { getHelp } from "@/lib/content";
import { FaqList } from "./faq-list";

export const metadata: Metadata = {
  title: "Bantuan | FKDM Jakarta",
  description: "Jawaban atas pertanyaan yang sering diajukan tentang cara melapor di FKDM Jakarta.",
};

export default function HelpPage() {
  return (
    <ContentShell>
      <ContentHero
        title="Bantuan"
        crumb="Bantuan"
        lead="Jawaban atas pertanyaan yang sering diajukan, panduan melapor, dan informasi lain tentang FKDM Jakarta."
      />
      <div className="mx-auto grid max-w-5xl gap-8 px-5 py-12 sm:px-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Suspense fallback={<FaqSkeleton />}>
          <HelpBody />
        </Suspense>
      </div>
    </ContentShell>
  );
}

async function HelpBody() {
  const help = await getHelp();
  return (
    <>
      <section aria-labelledby="faq">
        <h2 id="faq" className="mb-4 text-xl font-extrabold text-malam dark:text-white">
          Pertanyaan yang sering diajukan
        </h2>
        {help ? (
          <FaqList items={help.faqs} />
        ) : (
          <p className="rounded-2xl bg-white p-6 text-tinta/70 ring-1 ring-malam/[0.07] dark:bg-night-2 dark:text-white/70 dark:ring-white/10">
            Server sedang tidak dapat dihubungi. Coba muat ulang beberapa saat lagi.
          </p>
        )}
      </section>
      <aside className="space-y-4">
        <div className="rounded-3xl bg-malam p-6 text-white">
          <p className="font-extrabold">Siap melapor?</p>
          <p className="mt-1.5 text-sm leading-relaxed text-white/70">
            Masuk dengan ID Anggota untuk mengirim laporan dan memantau tindak lanjutnya.
          </p>
          <Link
            href="/login"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-emas px-5 py-2.5 text-sm font-bold text-malam transition hover:bg-emas-2"
          >
            <LogIn className="size-4" aria-hidden="true" /> Masuk
          </Link>
        </div>
        {help && help.pages.length > 0 && (
          <nav
            aria-label="Informasi"
            className="rounded-3xl bg-white p-6 ring-1 ring-malam/[0.07] dark:bg-night-2 dark:ring-white/10"
          >
            <p className="font-extrabold text-malam dark:text-white">Informasi</p>
            <ul className="mt-3 space-y-2">
              {help.pages.map((p) => (
                <li key={p.slug}>
                  <Link
                    href={`/halaman/${p.slug}`}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-tinta/80 hover:text-ondel dark:text-white/80"
                  >
                    <FileText
                      className="size-4 text-tinta/40 dark:text-white/40"
                      aria-hidden="true"
                    />{" "}
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="rounded-3xl bg-white p-6 ring-1 ring-malam/[0.07] dark:bg-night-2 dark:ring-white/10">
          <p className="font-extrabold text-malam dark:text-white">Masih butuh bantuan?</p>
          <p className="mt-1.5 text-sm leading-relaxed text-tinta/65 dark:text-white/65">
            Hubungi koordinator FKDM di wilayah Anda, atau petugas melalui menu Chat setelah masuk.
          </p>
          <p className="mt-3 inline-flex items-center gap-2 text-sm text-tinta/60 dark:text-white/60">
            <Mail className="size-4" aria-hidden="true" /> Akun bermasalah? Gunakan Lupa kata sandi.
          </p>
        </div>
      </aside>
    </>
  );
}
