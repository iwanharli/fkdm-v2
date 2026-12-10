"use client";

import { type CurrentUser, isStaff } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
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
import { ChatWidget } from "@/components/chat/chat-widget";
import { SelamatDatang } from "@/components/landing/daylight";
import { FkdmLogo } from "@/components/landing/logo";
import { Skyline } from "@/components/landing/skyline";
import { AdminShellSkeleton } from "@/components/skeletons";
import { useSplash } from "@/components/splash";
import { ErrorState } from "@/components/ui/error-state";
import { orpc } from "@/lib/api";
import { errorKind } from "@/lib/errors";
import { readStored, rememberNext, writeStored } from "@/lib/stored-state";
import { useAppThemeScope } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { CommandCenterLoader } from "./command-center-loader";
import { GlobalFiltersProvider } from "./global-filters";
import { activeHref, NAV, type NavItem } from "./nav";

type Me = CurrentUser;
const COMMAND_CENTER = "/admin/command-center";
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
  // Desktop sidebar narrowed to icons; the choice stays on this device.
  const [collapsed, setCollapsed] = useState(() =>
    readStored<boolean>("admin-sidebar-collapsed", false),
  );
  const toggleSidebar = () =>
    setCollapsed((c) => {
      writeStored("admin-sidebar-collapsed", !c);
      return !c;
    });
  const [topbar, setTopbar] = useState<HTMLElement | null>(null);
  const scroller = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const forbidden = me.data && !isStaff(me.data.role);
  const splash = useSplash();
  const ready = !!me.data && !forbidden;
  useEffect(() => {
    if (ready) splash.ready();
  }, [ready, splash]);

  // The top bar floats over the content; its height (one or two rows) offsets the content and
  // the scrollbar track so both start right below it. Written straight to the style (no React
  // render) so it lands before the frame is painted; an empty bar (between pages) keeps the
  // last height, so the content does not jump up.
  useEffect(() => {
    if (!topbar) return;
    const observer = new ResizeObserver(() => {
      if (topbar.offsetHeight)
        topbar.parentElement?.style.setProperty("--topbar-h", `${topbar.offsetHeight}px`);
    });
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
    return pathname === COMMAND_CENTER ? <CommandCenterLoader /> : <AdminShellSkeleton />;
  }

  // The command center fills the screen: same account, filters and theme, no sidebar or top bar.
  if (pathname === COMMAND_CENTER) {
    return (
      <MeContext.Provider value={me.data}>
        <GlobalFiltersProvider>{children}</GlobalFiltersProvider>
      </MeContext.Provider>
    );
  }

  return (
    <MeContext.Provider value={me.data}>
      <div
        className={cn(
          "min-h-dvh bg-[#f6f1e6] transition-[padding] duration-300 ease-out lg:flex lg:h-dvh lg:flex-col print:block print:h-auto print:bg-white print:pl-0",
          collapsed ? "lg:pl-20" : "lg:pl-64",
        )}
      >
        {/* Desktop sidebar; the round button on its edge narrows it to icons and back. */}
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-40 hidden transition-[width] duration-300 ease-out lg:block print:hidden",
            collapsed ? "w-20" : "w-64",
          )}
        >
          <Sidebar user={me.data} pathname={pathname} collapsed={collapsed} />
          <button
            type="button"
            onClick={toggleSidebar}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Lebarkan menu" : "Ciutkan menu"}
            title={collapsed ? "Lebarkan menu" : "Ciutkan menu"}
            className="absolute top-9 -right-3.5 z-10 flex size-7 items-center justify-center rounded-full bg-emas text-[#0b1736] shadow-[0_4px_12px_-2px_rgba(11,23,54,0.35)] ring-2 ring-[#fff] transition hover:scale-110 hover:bg-emas-2 dark:shadow-[0_4px_12px_-2px_rgba(11,23,54,0.5)] dark:ring-[#0b1736]"
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="size-4" aria-hidden="true" />
            )}
          </button>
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
          // 88 px, the usual one-row bar, until it is measured.
          className="[--topbar-h:88px] lg:relative lg:min-h-0 lg:flex-1 print:static"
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
            className="scroll-quiet scroll-under-topbar relative [scrollbar-gutter:stable] px-4 py-6 sm:px-8 lg:h-full lg:overflow-y-auto lg:px-10 lg:pt-[calc(var(--topbar-h)+1.5rem)] print:h-auto print:overflow-visible print:pt-6"
          >
            <TopbarSlot.Provider value={topbar}>
              <GlobalFiltersProvider>{children}</GlobalFiltersProvider>
            </TopbarSlot.Provider>
          </main>
          <ChatWidget />
        </div>
      </div>
    </MeContext.Provider>
  );
}

function Sidebar({
  user,
  pathname,
  collapsed = false,
  onClose,
}: {
  user: Me;
  pathname: string;
  /** Icons only (desktop); labels stay readable to screen readers and as tooltips. */
  collapsed?: boolean;
  onClose?: () => void;
}) {
  // Desktop sidebar and mobile drawer can both be in the page: keep their SVG ids apart.
  const svgId = `sb${useId().replace(/:/g, "")}`;
  const chatUnread = useChatStatus().data?.unread ?? 0;
  const allowed = (i: NavItem) => !i.roles || i.roles.includes(user.role);
  // One lit entry: the longest matching path (Analisis vs. its Ringkasan Mingguan sub-page).
  const current = activeHref(
    pathname,
    NAV.flatMap((g) => g.items.filter(allowed)),
  );

  return (
    // Literal colours: a pale sky by day that runs into the day city at the bottom, navy at
    // night (the panel's night palette swaps the colour names).
    <div className="relative isolate flex h-full flex-col overflow-hidden bg-[linear-gradient(180deg,#f7f9fd_0%,#eaf1f9_55%,#dce9f5_100%)] text-[#0b1736] shadow-[1px_0_0_rgba(11,23,54,0.06)] dark:bg-[#0b1736] dark:bg-none dark:text-white">
      <span
        className="absolute inset-y-0 right-0 w-1 bg-gradient-to-b from-emas via-ondel to-emas"
        aria-hidden="true"
      />
      {/* Fixed left padding so the logo stays put (centred in the 80 px rail) while the
          sidebar narrows; the name fades and is clipped by the edge. */}
      <div className="flex items-center justify-between pt-6 pr-6 pb-8 pl-[22px]">
        <Link
          href="/admin"
          className="flex items-center gap-3"
          aria-label="FKDM Jakarta, Panel Petugas"
        >
          <FkdmLogo preload className="h-11 shrink-0" />
          <span
            className={cn(
              "leading-tight whitespace-nowrap transition-opacity duration-200",
              collapsed && "opacity-0",
            )}
          >
            <span className="block text-lg font-extrabold">
              FKDM <span className="text-[#d62839] dark:text-emas">Jakarta</span>
            </span>
            <span className="block text-xs text-[#0b1736]/65 dark:text-white/70">
              Panel Petugas
            </span>
          </span>
        </Link>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#0b1736]/65 hover:bg-[#0b1736]/5 dark:text-white/70 dark:hover:bg-white/10"
            aria-label="Tutup menu"
          >
            <X className="size-5" />
          </button>
        )}
      </div>

      <nav
        className="scroll-quiet min-h-0 shrink space-y-5 overflow-x-hidden overflow-y-auto px-3 pb-4"
        aria-label="Menu admin"
      >
        {NAV.map((group) => {
          const items = group.items.filter(allowed);
          if (!items.length) return null;
          return (
            <div
              key={group.title}
              className="[--accent:var(--accent-day)] dark:[--accent:var(--accent-night)]"
              style={
                {
                  "--accent-day": group.accent.day,
                  "--accent-night": group.accent.night,
                } as CSSProperties
              }
            >
              {/* The group title fades into a short rule under the icon column. */}
              <p className="relative pl-[18px] text-xs font-bold tracking-[0.2em] whitespace-nowrap text-[#0b1736]/65 uppercase dark:text-white/65">
                <span
                  className={cn(
                    "inline-flex items-center gap-2 transition-opacity duration-200",
                    collapsed && "opacity-0",
                  )}
                >
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-(--accent)" />
                  {group.title}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-1/2 left-3 h-px w-8 bg-(--accent)/40 opacity-0 transition-opacity duration-200",
                    collapsed && "opacity-100",
                  )}
                />
              </p>
              <ul className="mt-2 space-y-1">
                {items.map((item) => {
                  const active = item.href === current;
                  const Icon = item.icon;
                  const body = (
                    <>
                      {active && (
                        <motion.span
                          layoutId="nav-active"
                          className="absolute inset-y-1.5 left-0 w-1 rounded-full bg-(--accent)"
                          transition={{ type: "spring", stiffness: 500, damping: 40 }}
                        />
                      )}
                      {/* Icon in a tile of the group colour: soft at rest, solid when active. */}
                      <span
                        className={cn(
                          "relative grid size-7 shrink-0 place-items-center rounded-lg transition-colors",
                          active
                            ? "bg-(--accent) text-[#fff] shadow-[0_4px_14px_-4px_var(--accent)] dark:text-[#0b1736]"
                            : "bg-(--accent)/12 text-(--accent) group-hover/item:bg-(--accent)/20",
                        )}
                      >
                        <Icon className="size-[17px]" aria-hidden="true" />
                        {item.href === "/admin/chat" && chatUnread > 0 && (
                          <span
                            className={cn(
                              "absolute -top-1 -right-1 size-2.5 rounded-full bg-ondel opacity-0 ring-2 ring-[#fff] transition-opacity duration-200 dark:ring-[#0b1736]",
                              collapsed && "opacity-100",
                            )}
                          />
                        )}
                      </span>
                      {/* Labels stay in place (and for screen readers); they fade and clip. */}
                      <span
                        className={cn(
                          "flex flex-1 items-center gap-2 whitespace-nowrap transition-opacity duration-200",
                          collapsed && "opacity-0",
                        )}
                      >
                        <span className="flex-1">{item.label}</span>
                        {item.href === "/admin/chat" && chatUnread > 0 && (
                          <span className="rounded-full bg-ondel px-1.5 py-0.5 text-xs leading-none font-bold text-white tabular-nums">
                            {chatUnread > 99 ? "99+" : chatUnread}
                            <span className="sr-only"> pesan belum dibaca</span>
                          </span>
                        )}
                        {item.soon && (
                          <span className="rounded-full bg-[#0b1736]/[0.06] px-2 py-0.5 text-xs font-bold tracking-wide text-[#0b1736]/70 uppercase dark:bg-white/10 dark:text-white/70">
                            Segera
                          </span>
                        )}
                      </span>
                    </>
                  );
                  const cls = cn(
                    // pl 14 px: the 28 px icon tile sits at the centre of the 80 px rail in both widths.
                    "group/item relative flex items-center gap-3 rounded-xl py-1 pr-3 pl-[14px] text-sm font-semibold transition-colors",
                    active
                      ? "bg-gradient-to-r from-(--accent)/12 to-transparent text-[#0b1736] dark:from-(--accent)/18 dark:to-white/[0.03] dark:text-white"
                      : "text-[#0b1736]/75 dark:text-white/75",
                    item.soon
                      ? "cursor-default opacity-60"
                      : "hover:bg-[#0b1736]/[0.04] hover:text-[#0b1736] dark:hover:bg-white/5 dark:hover:text-white",
                  );
                  return (
                    <li key={item.href}>
                      {item.soon ? (
                        <span
                          className={cls}
                          aria-disabled="true"
                          title={`${item.label}: segera hadir, sedang dikembangkan`}
                        >
                          {body}
                        </span>
                      ) : (
                        <Link
                          href={item.href}
                          className={cls}
                          aria-current={active ? "page" : undefined}
                          title={collapsed ? item.label : undefined}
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

      {/* Selamat Datang over the city in the space the menu leaves free (never behind the menu);
          it shrinks with that space and is gone when the menu fills the sidebar. mt-auto keeps
          it on the sidebar's bottom edge when there is more room than its 260 px. */}
      <div
        className="pointer-events-none relative mt-auto max-h-[260px] min-h-0 flex-1 overflow-hidden"
        aria-hidden="true"
      >
        {/* Day: a pale sky glow and hazy blue city; night: violet glow and lit windows. */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_40%_100%,#d7e8f5_0%,transparent_70%)] dark:bg-[radial-gradient(ellipse_at_40%_100%,#3a2a6b_0%,transparent_70%)]" />
        <Skyline
          id={`${svgId}-day`}
          day
          className="absolute bottom-0 h-1/2 w-full dark:hidden"
          monasClassName="hidden"
        />
        <Skyline
          id={`${svgId}-city`}
          className="absolute bottom-0 hidden h-1/2 w-full dark:block"
          monasClassName="hidden"
        />
        <SelamatDatang
          id={`${svgId}-sd`}
          rings={0}
          className={cn(
            "absolute bottom-0 -translate-x-1/2 transition-[left,height] duration-300",
            collapsed ? "left-1/2 h-[70%]" : "left-[38%] h-[92%]",
          )}
        />
      </div>
    </div>
  );
}
