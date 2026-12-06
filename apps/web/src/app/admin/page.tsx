import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { KembangKelapa } from "@/components/landing/ornaments";

export const metadata: Metadata = { title: "Panel Admin — FKDM Jakarta" };

// shortcut: placeholder until the admin panel (phase 2) is built.
export default function AdminPage() {
  return (
    <AppShell roles={["admin", "superadmin", "viewer"]}>
      <section className="relative mx-auto max-w-2xl overflow-hidden rounded-[2rem] bg-malam px-8 py-16 text-center text-white">
        <KembangKelapa className="absolute -top-16 -right-16 size-56 animate-spin-slow opacity-25" />
        <p className="text-xs font-bold tracking-[0.3em] text-emas uppercase">Panel Admin</p>
        <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">Sedang dibangun</h1>
        <p className="mx-auto mt-4 max-w-md text-white/70">
          Dashboard, daftar laporan, dan peninjauan laporan akan tersedia di sini.
        </p>
        <Link
          href="/reports/new"
          className="mt-8 inline-flex rounded-full bg-emas px-6 py-3 font-bold text-malam transition hover:bg-emas-2"
        >
          Coba form laporan
        </Link>
      </section>
    </AppShell>
  );
}
