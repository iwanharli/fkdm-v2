"use client";

import { type CurrentUser, isStaff } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import { LogOut, Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { useChatStatus } from "@/components/chat/chat-view";
import { FkdmLogo } from "@/components/landing/logo";
import { Monas, Skyline } from "@/components/landing/skyline";
import { AdminShellSkeleton } from "@/components/skeletons";
import { useSplash } from "@/components/splash";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { errorKind } from "@/lib/errors";
import { ROLE_LABEL } from "@/lib/format";
import { rememberNext } from "@/lib/stored-state";
import { useAppThemeScope } from "@/lib/theme";
import { useSignOut } from "@/lib/use-sign-out";
import { cn } from "@/lib/utils";
import { GlobalFiltersProvider } from "./global-filters";
import { NAV } from "./nav";

type Me = CurrentUser;
const MeContext = createContext<Me | null>(null);

/** Element at the top of the content column where PageHeader renders, above the scrolling area. */
const TopbarSlot = createContext<HTMLElement | null>(null);
export const useTopbarSlot = () => useContext(TopbarSlot);

/** The signed-in staff member, available inside AdminShell. */
export function useStaff(): Me {
  const me = useContext(MeContext);
  if (!me) throw new Error("useStaff must be used inside AdminShell");
  return me;
}

export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const me = useQuery({ ...orpc.me.queryOptions(), retry: false });
  useAppThemeScope();
  const [open, setOpen] = useState(false);
  const [topbar, setTopbar] = useState<HTMLElement | null>(null);
  const scroller = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [topbarHeight, setTopbarHeight] = useState(0);
  const forbidden = me.data && !isStaff(me.data.role);
  const splash = useSplash();
  const ready = !!me.data && !forbidden;
  useEffect(() => {
    if (ready) splash.ready();
  }, [ready, splash]);

  // The top bar floats over the content; its height (one or two rows) offsets the content and
  // the scrollbar track so both start right below it.
  useEffect(() => {
    if (!topbar) return;
    const observer = new ResizeObserver(() => setTopbarHeight(topbar.offsetHeight));
    observer.observe(topbar);
    return () => observer.disconnect();
  }, [topbar]);

  // From lg the page scrolls inside <main>, which the browser does not reset on navigation.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset on every route change
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [pathname]);

  // Only a missing or expired session means signing in again; a server or network problem
  // shows an error with a retry instead of throwing people out.
  const signedOut = me.isError && errorKind(me.error) === "unauthorized";
  useEffect(() => {
    if (signedOut) {
      rememberNext(pathname);
      router.replace("/login");
    }
    if (forbidden) router.replace("/reports/new");
  }, [signedOut, forbidden, pathname, router]);

  if (me.isError && !signedOut) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-krem p-5">
        <ErrorState error={me.error} onRetry={() => me.refetch()} className="w-full max-w-lg" />
      </div>
    );
  }

  if (!me.data || forbidden) {
    return <AdminShellSkeleton />;
  }

  return (
    <MeContext.Provider value={me.data}>
      <div className="min-h-dvh bg-[#f6f1e6] lg:flex lg:h-dvh lg:flex-col lg:pl-64 print:block print:h-auto print:bg-white print:pl-0">
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block print:hidden">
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
                className="fixed inset-y-0 left-0 z-50 w-64 lg:hidden"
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

        <div className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-malam/10 bg-[#f6f1e6]/85 px-4 backdrop-blur-xl sm:px-8 lg:hidden print:hidden">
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

        {/*
          From lg the white top bar (page title, filters, notifications, account) floats over
          <main>, which alone scrolls: content passes under the bar, which turns frosted once the
          page is scrolled. <main> is positioned so absolutely placed children (e.g. sr-only text)
          scroll with it instead of stretching the document.
        */}
        <div
          className="lg:relative lg:min-h-0 lg:flex-1 print:static"
          style={{ "--topbar-h": `${topbarHeight}px` } as CSSProperties}
        >
          <header
            ref={setTopbar}
            className={cn(
              "z-20 border-b px-4 py-4 transition-[background-color,box-shadow,border-color] duration-300 empty:hidden sm:px-8 lg:absolute lg:inset-x-0 lg:top-0 lg:px-10 print:static print:shadow-none",
              scrolled
                ? "border-malam/[0.08] bg-white/85 shadow-[0_12px_32px_-20px_rgba(11,23,54,0.45)] backdrop-blur-xl backdrop-saturate-150"
                : "border-malam/[0.06] bg-white",
            )}
          />
          <main
            ref={scroller}
            onScroll={(e) => {
              const next = e.currentTarget.scrollTop > 4;
              if (next !== scrolled) setScrolled(next);
            }}
            className="scroll-quiet scroll-under-topbar relative px-4 py-6 sm:px-8 lg:h-full lg:overflow-y-auto lg:px-10 lg:pt-[calc(var(--topbar-h)+1.5rem)] print:h-auto print:overflow-visible print:pt-6"
          >
            <TopbarSlot.Provider value={topbar}>
              <GlobalFiltersProvider>{children}</GlobalFiltersProvider>
            </TopbarSlot.Provider>
          </main>
        </div>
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
  const { signOut, pending: leaving } = useSignOut();
  // Desktop sidebar and mobile drawer can both be in the page: keep their SVG ids apart.
  const svgId = `sb${useId().replace(/:/g, "")}`;
  const chatUnread = useChatStatus().data?.unread ?? 0;

  return (
    <div className="relative isolate flex h-full flex-col overflow-hidden bg-[#0b1736] text-white">
      <span
        className="absolute inset-y-0 right-0 w-1 bg-gradient-to-b from-emas via-ondel to-emas"
        aria-hidden="true"
      />
      {/* Monas over the night city at the foot of the sidebar; shrinks away on short screens. */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-[4.75rem] -z-10 h-[clamp(0px,calc(100dvh-620px),230px)]"
        aria-hidden="true"
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_40%_100%,#3a2a6b_0%,transparent_70%)]" />
        <Skyline
          id={`${svgId}-city`}
          className="absolute bottom-0 h-1/2 w-full"
          monasClassName="hidden"
        />
        <Monas
          id={`${svgId}-monas`}
          rings={0}
          className="absolute bottom-0 left-[38%] h-[92%] -translate-x-1/2"
        />
      </div>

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

      <nav
        className="scroll-quiet-dark flex-1 space-y-7 overflow-y-auto px-4"
        aria-label="Menu admin"
      >
        {NAV.map((group) => {
          const items = group.items.filter((i) => !i.roles || i.roles.includes(user.role));
          if (!items.length) return null;
          return (
            <div key={group.title}>
              <p className="px-3 text-xs font-bold tracking-[0.2em] text-white/65 uppercase">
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
                      {item.href === "/admin/chat" && chatUnread > 0 && (
                        <span className="rounded-full bg-ondel px-1.5 py-0.5 text-xs leading-none font-bold text-white tabular-nums">
                          {chatUnread > 99 ? "99+" : chatUnread}
                          <span className="sr-only"> pesan belum dibaca</span>
                        </span>
                      )}
                      {item.soon && (
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-bold tracking-wide text-white/55 uppercase">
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
      </nav>

      <div className="m-4 flex items-center gap-3 rounded-2xl bg-white/[0.06] p-3 ring-1 ring-white/10 backdrop-blur">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emas font-extrabold text-malam">
          {user.name.trim().charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-sm font-bold" title={user.code}>
            {user.name}
          </span>
          <span className="block truncate text-xs text-white/55">
            {ROLE_LABEL[user.role] ?? user.role}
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
