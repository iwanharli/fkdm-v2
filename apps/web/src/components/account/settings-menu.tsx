"use client";

import { isPlaceholderEmail } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, KeyRound, Mail, Moon, UserRound } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef } from "react";
import { orpc } from "@/lib/api";
import { cn } from "@/lib/utils";

/** The four account settings sections, each its own route under `<base>/pengaturan/`. */
export const SETTINGS = [
  {
    slug: "data-diri",
    icon: UserRound,
    title: "Data diri",
    desc: "Foto profil, nama lengkap, nomor HP, dan alamat email.",
    tone: "bg-[#1f6fd1]/12 text-[#1f6fd1]",
  },
  {
    slug: "keamanan",
    icon: KeyRound,
    title: "Login dan keamanan",
    desc: "Kata sandi, verifikasi dua langkah, dan perangkat yang masuk.",
    tone: "bg-kelapa/15 text-[#1d6b4c]",
  },
  {
    slug: "email",
    icon: Mail,
    title: "Notifikasi email",
    desc: "Email pemberitahuan yang ingin Anda terima.",
    tone: "bg-[#7a4fd6]/12 text-[#7a4fd6]",
  },
  {
    slug: "jam-tenang",
    icon: Moon,
    title: "Jam tenang",
    desc: "Jam tanpa notifikasi push di ponsel atau peramban.",
    tone: "bg-emas/20 text-[#8a5a00]",
  },
] as const;

export type SettingsSlug = (typeof SETTINGS)[number]["slug"];

/** One line of current state per section, so the menu says what is set without opening it. */
function useStatus(role: string): Partial<Record<SettingsSlug, { text: string; warn?: boolean }>> {
  const profile = useQuery(orpc.profile.get.queryOptions()).data;
  const security = useQuery(orpc.profile.security.queryOptions()).data;
  const prefs = useQuery(orpc.profile.prefs.queryOptions()).data;
  const biodata = useQuery({
    ...orpc.profile.biodata.queryOptions(),
    enabled: role === "member",
  }).data;
  // First what blocks a pelapor's reports, then what is missing, then an unproven email.
  const dataStatus = () => {
    if (biodata?.missing.length)
      return { text: `Belum lengkap: ${biodata.missing.join(", ")}`, warn: true };
    if (!profile?.phone) return { text: "Nomor HP belum diisi", warn: true };
    if (isPlaceholderEmail(profile.email)) return { text: "Email belum diatur", warn: true };
    if (!profile.emailVerified) return { text: "Email belum terverifikasi", warn: true };
    return { text: "Lengkap" };
  };
  const email = prefs
    ? role === "member"
      ? prefs.emailReviewed
      : role === "viewer"
        ? prefs.emailDaily
        : prefs.emailUrgent
    : undefined;
  return {
    "data-diri": profile && (role !== "member" || biodata) && dataStatus(),
    keamanan: security && {
      text: security.twoFactor ? "Dua langkah aktif" : "Dua langkah belum aktif",
      warn: !security.twoFactor,
    },
    email: email !== undefined ? { text: email ? "Aktif" : "Dimatikan" } : undefined,
    "jam-tenang": prefs && {
      text: prefs.quiet.enabled ? `${prefs.quiet.start} - ${prefs.quiet.end} WIB` : "Tidak aktif",
    },
  };
}

/**
 * The settings frame: the four sections as a side menu on the left (a scrolling row on phones),
 * the chosen section on the right.
 */
export function SettingsLayout({
  base,
  userRole: role,
  slug,
  children,
}: {
  base: string;
  userRole: string;
  slug: SettingsSlug;
  children: ReactNode;
}) {
  const status = useStatus(role);
  const nav = useRef<HTMLElement>(null);
  // On phones the menu is a scrolling row: bring the current section into view (each section is
  // its own route, so this runs once per section).
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-centre when the section changes
  useEffect(() => {
    const el = nav.current;
    const active = el?.querySelector<HTMLElement>("[aria-current=page]");
    if (el && active && el.scrollWidth > el.clientWidth)
      el.scrollTo({
        left: active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2,
        behavior: "smooth",
      });
  }, [slug]);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[18.5rem_minmax(0,1fr)]">
      <nav
        ref={nav}
        aria-label="Pengaturan akun"
        className="scroll-quiet flex gap-1.5 overflow-x-auto rounded-3xl bg-white p-2 shadow-[0_20px_50px_-40px_rgba(11,23,54,0.5)] ring-1 ring-malam/[0.07] lg:sticky lg:top-[var(--settings-top,1.5rem)] lg:flex-col lg:overflow-visible lg:p-2.5"
      >
        {SETTINGS.map((s) => {
          const active = s.slug === slug;
          const st = status[s.slug];
          return (
            <Link
              key={s.slug}
              href={`${base}/pengaturan/${s.slug}`}
              // Stay where the menu is; only the section on the right changes.
              scroll={false}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex shrink-0 items-center gap-3 rounded-2xl px-3 py-2.5 transition",
                active
                  ? "bg-malam text-white shadow-[0_10px_24px_-14px_rgba(11,23,54,0.8)]"
                  : "hover:bg-krem/70",
              )}
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-xl",
                  active ? "bg-white/10 text-emas" : s.tone,
                )}
              >
                <s.icon className="size-[18px]" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <b className={cn("block truncate text-sm", active ? "text-white" : "text-malam")}>
                  {s.title}
                </b>
                <span
                  className={cn(
                    "hidden truncate text-xs lg:flex lg:items-center lg:gap-1.5",
                    active ? "text-white/65" : st?.warn ? "text-[#b45309]" : "text-tinta/60",
                  )}
                >
                  {st?.warn && (
                    <span
                      aria-hidden="true"
                      className="size-1.5 shrink-0 rounded-full bg-[#f59e0b]"
                    />
                  )}
                  {st?.text ?? "\u00a0"}
                </span>
              </span>
              <ChevronRight
                className={cn(
                  "hidden size-4 shrink-0 transition lg:block",
                  active ? "text-emas" : "text-tinta/30 group-hover:translate-x-0.5",
                )}
                aria-hidden="true"
              />
            </Link>
          );
        })}
      </nav>
      <motion.div
        key={slug}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
        className="min-w-0"
      >
        {children}
      </motion.div>
    </div>
  );
}

/** The section from the address: `<base>/pengaturan` itself shows "Data diri". */
function slugFrom(pathname: string): SettingsSlug {
  const last = pathname.split("/").pop();
  return SETTINGS.find((s) => s.slug === last)?.slug ?? "data-diri";
}

/**
 * Settings frame for a `pengaturan/layout.tsx`: it stays mounted while the sections (child
 * routes) change, so the menu does not flash or jump on every click.
 */
export function SettingsFrame({
  base,
  userRole,
  children,
}: {
  base: string;
  userRole: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  return (
    <SettingsLayout base={base} userRole={userRole} slug={slugFrom(pathname)}>
      {children}
    </SettingsLayout>
  );
}
