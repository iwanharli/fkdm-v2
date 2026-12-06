"use client";

import type { CurrentUser } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import { LogOut, Menu, PenLine, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { FkdmLogo } from "@/components/landing/logo";
import { KembangKelapa } from "@/components/landing/ornaments";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { authClient } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { NAV, ROLE_LABEL } from "./nav";

type Me = CurrentUser;
const MeContext = createContext<Me | null>(null);

/** The signed-in staff member, available inside AdminShell. */
export function useStaff(): Me {
  const me = useContext(MeContext);
  if (!me) throw new Error("useStaff must be used inside AdminShell");
  return me;
}

const STAFF_ROLES = ["admin", "superadmin", "viewer"];

export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const me = useQuery({ ...orpc.me.queryOptions(), retry: false });
  const [open, setOpen] = useState(false);
  const forbidden = me.data && !STAFF_ROLES.includes(me.data.role);

  useEffect(() => {
    if (me.isError) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    if (forbidden) router.replace("/reports/new");
  }, [me.isError, forbidden, pathname, router]);

  if (!me.data || forbidden) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-krem text-malam">
        <Spinner className="size-8" />
      </div>
    );
  }

  return (
    <MeContext.Provider value={me.data}>
      <div className="min-h-dvh bg-[#f6f1e6] lg:pl-72">
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 lg:block">
          <Sidebar user={me.data} pathname={pathname} />
        </aside>

        {/* Mobile drawer */}
        <AnimatePresence>
          {open && (
            <>
              <motion.div
                className="fixed inset-0 z-40 bg-malam/60 backdrop-blur-sm lg:hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setOpen(false)}
              />
              <motion.aside
                className="fixed inset-y-0 left-0 z-50 w-72 lg:hidden"
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 380, damping: 36 }}
              >
                <Sidebar user={me.data} pathname={pathname} onClose={() => setOpen(false)} />
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <div className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-malam/10 bg-[#f6f1e6]/85 px-4 backdrop-blur-xl sm:px-8 lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-xl p-2 text-malam hover:bg-malam/5"
            aria-label="Buka menu"
          >
            <Menu className="size-6" />
          </button>
          <Link href="/admin" className="flex items-center gap-2">
            <FkdmLogo className="h-8" />
            <span className="font-extrabold text-malam">
              FKDM <span className="text-ondel">Jakarta</span>
            </span>
          </Link>
        </div>

        <main className="px-4 py-8 sm:px-8 lg:px-10">{children}</main>
      </div>
    </MeContext.Provider>
  );
}

function Sidebar({
  user,
  pathname,
  onClose,
}: {
  user: Me;
  pathname: string;
  onClose?: () => void;
}) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  async function signOut() {
    setLeaving(true);
    await authClient.signOut().catch(() => {});
    router.replace("/login");
  }

  return (
    <div className="relative isolate flex h-full flex-col overflow-hidden bg-malam text-white">
      <span
        className="absolute inset-y-0 right-0 w-1 bg-gradient-to-b from-emas via-ondel to-emas"
        aria-hidden="true"
      />
      <KembangKelapa className="absolute -bottom-24 -left-24 -z-10 size-72 animate-spin-slower opacity-10" />

      <div className="flex items-center justify-between px-6 pt-6 pb-8">
        <Link href="/admin" className="flex items-center gap-3">
          <FkdmLogo preload className="h-11" />
          <span className="leading-tight">
            <span className="block text-lg font-extrabold">
              FKDM <span className="text-emas">Jakarta</span>
            </span>
            <span className="block text-xs text-white/55">Panel Petugas</span>
          </span>
        </Link>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10"
            aria-label="Tutup menu"
          >
            <X className="size-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-7 overflow-y-auto px-4" aria-label="Menu admin">
        {NAV.map((group) => {
          const items = group.items.filter((i) => !i.roles || i.roles.includes(user.role));
          if (!items.length) return null;
          return (
            <div key={group.title}>
              <p className="px-3 text-[11px] font-bold tracking-[0.2em] text-white/40 uppercase">
                {group.title}
              </p>
              <ul className="mt-2 space-y-1">
                {items.map((item) => {
                  const active =
                    item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
                  const Icon = item.icon;
                  const body = (
                    <>
                      {active && (
                        <motion.span
                          layoutId="nav-active"
                          className="absolute inset-y-1.5 left-0 w-1 rounded-full bg-emas"
                          transition={{ type: "spring", stiffness: 500, damping: 40 }}
                        />
                      )}
                      <Icon
                        className={cn("size-5", active ? "text-emas" : "text-white/60")}
                        aria-hidden="true"
                      />
                      <span className="flex-1">{item.label}</span>
                      {item.soon && (
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white/55 uppercase">
                          Segera
                        </span>
                      )}
                    </>
                  );
                  const cls = cn(
                    "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                    active ? "bg-white/10 text-white" : "text-white/75",
                    item.soon ? "cursor-default opacity-60" : "hover:bg-white/5 hover:text-white",
                  );
                  return (
                    <li key={item.href}>
                      {item.soon ? (
                        <span className={cls} aria-disabled="true">
                          {body}
                        </span>
                      ) : (
                        <Link
                          href={item.href}
                          className={cls}
                          aria-current={active ? "page" : undefined}
                        >
                          {body}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}

        <Link
          href="/reports/new"
          onClick={onClose}
          className="mx-1 flex items-center justify-center gap-2 rounded-xl border border-emas/50 py-2.5 text-sm font-bold text-emas transition hover:bg-emas hover:text-malam"
        >
          <PenLine className="size-4" aria-hidden="true" /> Buat laporan
        </Link>
      </nav>

      <div className="m-4 flex items-center gap-3 rounded-2xl bg-white/[0.06] p-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emas font-extrabold text-malam">
          {user.name.trim().charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-sm font-bold">{user.name}</span>
          <span className="block truncate text-xs text-white/55">
            {ROLE_LABEL[user.role] ?? user.role} · {user.code}
          </span>
        </span>
        <button
          type="button"
          onClick={signOut}
          disabled={leaving}
          className="rounded-lg p-2 text-white/70 transition hover:bg-white/10 hover:text-white"
          aria-label="Keluar"
          title="Keluar"
        >
          {leaving ? <Spinner className="size-4" /> : <LogOut className="size-4" />}
        </button>
      </div>
    </div>
  );
}
