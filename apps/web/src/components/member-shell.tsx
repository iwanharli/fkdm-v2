"use client";

import { type CurrentUser, isStaff } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  ChevronDown,
  FileText,
  House,
  IdCard,
  LogOut,
  MessagesSquare,
  Plus,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, type ReactNode, useContext, useEffect, useRef } from "react";
import { Avatar } from "@/components/account/avatar";
import { useChatStatus } from "@/components/chat/chat-view";
import { ChatWidget, OPEN_CHAT_EVENT } from "@/components/chat/chat-widget";
import { FkdmLogo } from "@/components/landing/logo";
import { GigiBalang, KawungPattern } from "@/components/landing/ornaments";
import { ReportOutboxBanner } from "@/components/report-outbox-banner";
import { MemberShellSkeleton } from "@/components/skeletons";
import { useSplash } from "@/components/splash";
import { ThemeToggle } from "@/components/theme-toggle";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/form";
import { Popover } from "@/components/ui/popover";
import { orpc } from "@/lib/api";
import { staffPathFor } from "@/lib/auth";
import { errorKind } from "@/lib/errors";
import { rememberNext } from "@/lib/stored-state";
import { useAppThemeScope } from "@/lib/theme";
import { useSignOut } from "@/lib/use-sign-out";
import { cn } from "@/lib/utils";

const MeContext = createContext<CurrentUser | null>(null);

const SCROLL_ID = "member-scroll";

/** Pelapor pages scroll inside the shell (not the window): use this instead of window.scrollTo. */
export function scrollMemberTop(behavior: ScrollBehavior = "auto") {
  document.getElementById(SCROLL_ID)?.scrollTo({ top: 0, behavior });
}

/** The signed-in user, available inside MemberShell. */
export function useMe(): CurrentUser {
  const me = useContext(MeContext);
  if (!me) throw new Error("useMe must be used inside MemberShell");
  return me;
}

const LINKS = [
  { href: "/dashboard", label: "Beranda", icon: House },
  { href: "/reports", label: "Laporan", icon: FileText },
  { href: "/notifications", label: "Notifikasi", icon: Bell },
] as const;

const isActive = (pathname: string, href: string) =>
  href === "/reports"
    ? pathname === "/reports" || (pathname.startsWith("/reports/") && pathname !== "/reports/new")
    : pathname.startsWith(href);

/** Layout for volunteers: header on wide screens, bottom tabs on phones. Staff may use it too. */
export function MemberShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const me = useQuery({ ...orpc.me.queryOptions(), retry: false });
  useAppThemeScope();
  const unread = useQuery({
    ...orpc.notifications.unread.queryOptions(),
    enabled: !!me.data,
    refetchInterval: 60_000,
  });
  const chat = useChatStatus(!!me.data);
  const scroller = useRef<HTMLElement>(null);
  // The browser does not reset an inner scroller on navigation: every page starts at the top.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset on every route change
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [pathname]);
  const { signOut, pending: leaving } = useSignOut();

  // Only a missing or expired session means signing in again; a server or network problem
  // shows an error with a retry instead of throwing people out.
  const signedOut = me.isError && errorKind(me.error) === "unauthorized";
  useEffect(() => {
    if (signedOut) {
      rememberNext(pathname);
      router.replace("/login");
    }
  }, [signedOut, pathname, router]);

  // Staff work in the panel; only pelapor file reports.
  const staff = !!me.data && isStaff(me.data.role);
  const splash = useSplash();
  const ready = !!me.data && !staff;
  useEffect(() => {
    if (ready) splash.ready();
  }, [ready, splash]);
  useEffect(() => {
    if (staff) router.replace(staffPathFor(pathname));
  }, [staff, pathname, router]);

  if (me.isError && !signedOut) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-krem p-5">
        <ErrorState error={me.error} onRetry={() => me.refetch()} className="w-full max-w-lg" />
      </div>
    );
  }

  if (!me.data || staff) {
    return <MemberShellSkeleton />;
  }

  const user = me.data;
  const badge = unread.data?.count ?? 0;
  const chatBadge = chat.data?.unread ?? 0;
  // The report form has its own sticky actions at the bottom; hide the tabs there.
  const showTabs = pathname !== "/reports/new";

  return (
    <MeContext.Provider value={user}>
      {/* The header stays put; only the page below it scrolls, with room always kept for the
          scrollbar so pages of different lengths do not shift sideways. */}
      <div className="relative isolate flex h-dvh flex-col bg-krem">
        <KawungPattern id="kawung-member" className="-z-10 text-malam/[0.035]" />
        {/* Literal navy: the header stays night blue in both themes. */}
        <header className="relative z-20 shrink-0 bg-[#0b1736] text-white">
          <div className="mx-auto flex h-16 max-w-[88rem] items-center gap-6 px-5 sm:px-8 xl:px-12">
            <Link href="/dashboard" className="flex items-center gap-3">
              <FkdmLogo preload className="h-10" />
              <span className="text-lg font-extrabold">
                FKDM <span className="text-emas">Jakarta</span>
              </span>
            </Link>

            <nav className="hidden flex-1 items-center gap-1 md:flex" aria-label="Menu pelapor">
              {LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={isActive(pathname, l.href) ? "page" : undefined}
                  className={cn(
                    "relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition",
                    isActive(pathname, l.href)
                      ? "bg-white/10 text-white"
                      : "text-white/70 hover:text-white",
                  )}
                >
                  <l.icon
                    className={cn(
                      "size-4",
                      isActive(pathname, l.href) ? "text-emas" : "opacity-70",
                    )}
                    aria-hidden="true"
                  />
                  {l.label}
                  {l.href === "/notifications" && badge > 0 && <Badge n={badge} />}
                </Link>
              ))}
            </nav>

            <div className="ml-auto flex items-center gap-3">
              <ThemeToggle />
              <Link
                href="/reports/new"
                className="hidden items-center gap-1.5 rounded-full bg-emas px-4 py-2 text-sm font-bold text-malam transition hover:bg-emas-2 md:inline-flex"
              >
                <Plus className="size-4" aria-hidden="true" /> Buat laporan
              </Link>
              <Popover
                label="Akun"
                className="w-64"
                button={(open) => (
                  <span
                    className={cn(
                      "flex items-center gap-2.5 rounded-full p-1 transition hover:bg-white/10 lg:pr-3",
                      open && "bg-white/10",
                    )}
                  >
                    <Avatar
                      name={user.name}
                      image={user.image}
                      userRole="member"
                      className="size-9 text-sm"
                    />
                    <span className="hidden max-w-40 truncate text-sm font-bold lg:block">
                      {user.name}
                    </span>
                    <ChevronDown
                      className="hidden size-4 text-white/60 lg:block"
                      aria-hidden="true"
                    />
                  </span>
                )}
              >
                {() => (
                  <>
                    <div className="border-b border-malam/[0.07] px-4 py-3">
                      <p className="truncate font-bold text-malam">{user.name}</p>
                      <p className="truncate text-xs text-tinta/65">Pelapor · {user.code}</p>
                    </div>
                    <Link
                      href="/profile"
                      className="flex w-full items-center gap-2 px-4 py-3 text-sm font-semibold text-malam hover:bg-krem/60"
                    >
                      <UserRound className="size-4" aria-hidden="true" /> Profil & keamanan
                    </Link>
                    <button
                      type="button"
                      onClick={signOut}
                      disabled={leaving}
                      className="flex w-full items-center gap-2 px-4 py-3 text-sm font-semibold text-ondel hover:bg-ondel/5"
                    >
                      {leaving ? (
                        <Spinner className="size-4" />
                      ) : (
                        <LogOut className="size-4" aria-hidden="true" />
                      )}
                      Keluar
                    </button>
                  </>
                )}
              </Popover>
            </div>
          </div>
          <GigiBalang id="gb-member" className="absolute -bottom-5 left-0 h-5 text-[#0b1736]" />
        </header>

        <main
          id={SCROLL_ID}
          ref={scroller}
          className="scroll-quiet min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]"
        >
          <div
            className={cn(
              "mx-auto max-w-[88rem] px-5 pt-12 sm:px-8 xl:px-12",
              showTabs ? "pb-32 md:pb-12" : "pb-12",
            )}
          >
            {user.biodataMissing.length > 0 && pathname !== "/profile/lengkapi" && (
              <Link
                href="/profile/lengkapi"
                className="mb-6 flex items-center gap-3 rounded-2xl bg-emas/15 px-5 py-4 text-sm text-malam ring-1 ring-emas/40 transition hover:bg-emas/25"
              >
                <IdCard className="size-5 shrink-0 text-ondel" aria-hidden="true" />
                <span className="flex-1">
                  <b>Biodata belum lengkap.</b> Lengkapi {user.biodataMissing.join(", ")} sebelum
                  membuat laporan baru.
                </span>
                <span className="font-bold whitespace-nowrap text-ondel">Lengkapi</span>
              </Link>
            )}
            <ReportOutboxBanner userId={user.id} />
            {children}
          </div>
        </main>
        <ChatWidget phoneButton={false} />

        {showTabs && (
          <nav
            className="fixed inset-x-0 bottom-0 z-40 border-t border-malam/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
            aria-label="Menu pelapor"
          >
            <ul className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
              <Tab
                href="/dashboard"
                label="Beranda"
                icon={House}
                active={isActive(pathname, "/dashboard")}
              />
              <Tab
                href="/reports"
                label="Laporan"
                icon={FileText}
                active={isActive(pathname, "/reports")}
              />
              <li className="flex justify-center">
                <Link
                  href="/reports/new"
                  className="-mt-7 flex size-14 items-center justify-center rounded-full bg-emas text-malam shadow-[0_10px_24px_-8px_rgba(245,184,46,0.9)] ring-4 ring-white"
                  aria-label="Buat laporan"
                >
                  <Plus className="size-7" />
                </Link>
              </li>
              {/* Opens the floating chat panel (its round button stays off the tab bar). */}
              <li>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event(OPEN_CHAT_EVENT))}
                  className="relative flex w-full flex-col items-center gap-1 py-1 text-xs font-semibold text-tinta/70"
                >
                  <span className="relative">
                    <MessagesSquare className="size-5" aria-hidden="true" />
                    {chatBadge > 0 && (
                      <Badge n={chatBadge} label="pesan" className="absolute -top-1.5 -right-2.5" />
                    )}
                  </span>
                  Chat
                </button>
              </li>
              <Tab
                href="/notifications"
                label="Notifikasi"
                icon={Bell}
                active={isActive(pathname, "/notifications")}
                badge={badge}
              />
            </ul>
          </nav>
        )}
      </div>
    </MeContext.Provider>
  );
}

function Tab({
  href,
  label,
  icon: Icon,
  active,
  badge = 0,
  badgeLabel,
}: {
  href: string;
  label: string;
  icon: typeof Bell;
  active: boolean;
  badge?: number;
  badgeLabel?: string;
}) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex flex-col items-center gap-1 py-1 text-xs font-semibold",
          active ? "text-malam" : "text-tinta/70",
        )}
      >
        <span className="relative">
          <Icon className={cn("size-5", active && "text-ondel")} aria-hidden="true" />
          {badge > 0 && (
            <Badge n={badge} label={badgeLabel} className="absolute -top-1.5 -right-2.5" />
          )}
        </span>
        {label}
      </Link>
    </li>
  );
}

function Badge({
  n,
  label = "notifikasi",
  className,
}: {
  n: number;
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex min-w-4.5 items-center justify-center rounded-full bg-ondel px-1 text-xs leading-4.5 font-bold text-white",
        className,
      )}
    >
      <span aria-hidden="true">{n > 99 ? "99+" : n}</span>
      <span className="sr-only">
        {n} {label} belum dibaca
      </span>
    </span>
  );
}
