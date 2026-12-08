"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";
import { NAV_LINKS } from "./content";
import { FkdmLogo } from "./logo";
import { SectionLink } from "./section-link";

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-500",
        scrolled || open
          ? "bg-white/80 shadow-[0_8px_30px_-14px_rgba(11,23,54,0.35)] backdrop-blur-xl dark:bg-malam/85 dark:shadow-[0_8px_30px_-12px_rgba(0,0,0,0.5)]"
          : "bg-transparent",
      )}
    >
      <nav
        className="mx-auto flex h-18 max-w-7xl items-center justify-between px-5 sm:px-8"
        aria-label="Utama"
      >
        <Link href="/" className="group flex items-center gap-3 text-malam dark:text-white">
          <FkdmLogo
            preload
            className="h-11 transition-transform duration-500 group-hover:-rotate-6"
          />
          <span className="leading-tight">
            <span className="block text-lg font-extrabold tracking-tight">
              FKDM <span className="text-ondel dark:text-emas">Jakarta</span>
            </span>
            <span className="block text-[11px] font-medium tracking-wide text-malam/60 dark:text-white/60">
              Forum Kewaspadaan Dini Masyarakat
            </span>
          </span>
        </Link>

        <ul className="hidden items-center gap-1 xl:flex">
          {NAV_LINKS.map((l) => (
            <li key={l.id}>
              <SectionLink
                id={l.id}
                className="rounded-full px-4 py-2 text-sm font-semibold text-malam/75 transition hover:bg-malam/5 hover:text-malam dark:font-medium dark:text-white/75 dark:hover:bg-white/10 dark:hover:text-white"
              >
                {l.label}
              </SectionLink>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-4 xl:flex">
          <ThemeToggle />
          {/* One way in: pelapor file reports and staff open the panel after signing in. */}
          <Link
            href="/login"
            className="rounded-full bg-emas px-6 py-2.5 text-sm font-bold text-malam shadow-[0_8px_24px_-8px_var(--color-emas)] transition hover:-translate-y-0.5 hover:bg-emas-2"
          >
            Masuk
          </Link>
        </div>

        <div className="flex items-center gap-2 xl:hidden">
          <ThemeToggle />
          <button
            type="button"
            className="rounded-full p-2 text-malam dark:text-white"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </nav>

      {open && (
        <div
          id="mobile-menu"
          className="border-t border-malam/10 px-5 pb-6 xl:hidden dark:border-white/10"
        >
          <ul className="flex flex-col py-3">
            {NAV_LINKS.map((l) => (
              <li key={l.id}>
                <SectionLink
                  id={l.id}
                  onNavigate={() => setOpen(false)}
                  className="block rounded-lg px-3 py-3 text-base font-medium text-malam/85 hover:bg-malam/5 dark:text-white/85 dark:hover:bg-white/10"
                >
                  {l.label}
                </SectionLink>
              </li>
            ))}
          </ul>
          <Link
            href="/login"
            className="block rounded-full bg-emas py-3 text-center font-bold text-malam"
          >
            Masuk
          </Link>
        </div>
      )}
    </header>
  );
}
