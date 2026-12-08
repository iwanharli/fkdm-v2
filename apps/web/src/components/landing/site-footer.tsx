import Link from "next/link";
import { NAV_LINKS } from "./content";
import { FkdmLogo } from "./logo";
import { GigiBalang } from "./ornaments";
import { SectionLink } from "./section-link";

export function SiteFooter() {
  return (
    <footer className="relative bg-malam pt-16 text-white/70">
      <GigiBalang id="gb-footer" className="absolute top-0 left-0 h-6 text-krem dark:text-night" />
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3 text-white">
            <FkdmLogo className="h-14" />
            <span className="text-xl font-extrabold">
              FKDM <span className="text-emas">Jakarta</span>
            </span>
          </div>
          <p className="mt-4 max-w-md text-sm leading-relaxed">
            Forum Kewaspadaan Dini Masyarakat Provinsi Jakarta, jembatan antara warga dan pemerintah
            untuk menjaga Jakarta tetap aman, tangguh, dan harmonis.
          </p>
        </div>
        <nav aria-label="Navigasi bawah">
          <p className="text-sm font-bold text-white">Jelajahi</p>
          <ul className="mt-4 space-y-2 text-sm">
            {NAV_LINKS.map((l) => (
              <li key={l.id}>
                <SectionLink id={l.id} className="transition hover:text-emas">
                  {l.label}
                </SectionLink>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Informasi">
          <p className="text-sm font-bold text-white">Informasi</p>
          <ul className="mt-4 space-y-2 text-sm">
            <li>
              <Link href="/bantuan" className="transition hover:text-emas">
                Bantuan
              </Link>
            </li>
            <li>
              <Link href="/halaman/tentang-kami" className="transition hover:text-emas">
                Tentang Kami
              </Link>
            </li>
            <li>
              <Link href="/halaman/kebijakan-privasi" className="transition hover:text-emas">
                Kebijakan Privasi
              </Link>
            </li>
            <li>
              <Link href="/halaman/syarat-ketentuan" className="transition hover:text-emas">
                Syarat dan Ketentuan
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-5 py-6 text-xs text-white/45 sm:px-8">
          © FKDM Provinsi Jakarta · Menuju 500 Tahun Jakarta
        </p>
      </div>
    </footer>
  );
}
