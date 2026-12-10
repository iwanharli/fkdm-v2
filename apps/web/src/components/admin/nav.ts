import {
  Activity,
  ChartColumn,
  ClipboardCheck,
  FileDown,
  FileText,
  Layers,
  LayoutDashboard,
  type LucideIcon,
  Megaphone,
  MessagesSquare,
  Settings,
  UserCog,
  UsersRound,
} from "lucide-react";

export type NavTab = {
  href: string;
  label: string;
  /** Starts a new group in the tab bar: a thin line before it. */
  divider?: boolean;
  /** Visible only to these roles. */
  roles?: string[];
};

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Planned, not built yet: shown greyed with a "Segera" tag and not clickable. */
  soon?: boolean;
  /** Visible only to these roles. */
  roles?: string[];
  /** Related pages shown as tabs under the page title; the entry stays lit on all of them. */
  tabs?: NavTab[];
};

const ACTORS = ["admin", "superadmin"];
const SUPERADMIN = ["superadmin"];

/**
 * The staff panel menu, by task: overview, what needs doing and analytics; the reports
 * themselves; the pelapor community; and administration (superadmin). Related pages share one
 * entry and are reached by tabs, so the sidebar stays short.
 */
export const NAV: {
  title: string;
  /** Group colour on the white (day) and navy (night) sidebar. */
  accent: { day: string; night: string };
  items: NavItem[];
}[] = [
  {
    title: "Utama",
    accent: { day: "#b87a00", night: "#f5b82e" },
    items: [
      { href: "/admin", label: "Dasbor", icon: LayoutDashboard },
      { href: "/admin/queue", label: "Perlu Tindakan", icon: ClipboardCheck, roles: ACTORS },
      {
        href: "/admin/analysis",
        label: "Analitik",
        icon: ChartColumn,
        tabs: [
          { href: "/admin/analysis", label: "Analisis" },
          { href: "/admin/analysis/ringkasan", label: "Ringkasan Mingguan" },
          { href: "/admin/analysis/instansi", label: "Brief Instansi" },
          { href: "/admin/performance", label: "Kinerja Wilayah" },
        ],
      },
    ],
  },
  {
    title: "Laporan",
    accent: { day: "#1f6fd1", night: "#5eb3ff" },
    items: [
      { href: "/admin/reports", label: "Laporan", icon: FileText },
      { href: "/admin/isu", label: "Klasifikasi Isu", icon: Layers },
      { href: "/admin/early-warning", label: "Peringatan Dini", icon: Activity },
      { href: "/admin/export", label: "Ekspor Data", icon: FileDown },
    ],
  },
  {
    title: "Komunitas",
    accent: { day: "#13855c", night: "#34c38f" },
    items: [
      { href: "/admin/members", label: "Pelapor", icon: UsersRound },
      { href: "/admin/alerts", label: "Imbauan Wilayah", icon: Megaphone },
    ],
  },
  {
    title: "Administrasi",
    accent: { day: "#d63a4c", night: "#ff8a8a" },
    items: [
      { href: "/admin/users", label: "Pengguna & Akses", icon: UserCog, roles: SUPERADMIN },
      { href: "/admin/chat", label: "Kelola Chat", icon: MessagesSquare, roles: SUPERADMIN },
      {
        href: "/admin/settings",
        label: "Pengaturan",
        icon: Settings,
        roles: SUPERADMIN,
        tabs: [
          // Content people read, then how reports are handled, connections, AI, the record.
          { href: "/admin/settings", label: "Halaman Publik" },
          { href: "/admin/settings/bantuan", label: "Tanya Jawab" },
          { href: "/admin/categories", label: "Kategori Laporan", divider: true },
          { href: "/admin/settings/instansi", label: "Instansi" },
          { href: "/admin/settings/aturan", label: "Tenggat & Peringatan Dini" },
          { href: "/admin/settings/notifikasi", label: "Penerima Laporan Mendesak" },
          { href: "/admin/settings/email", label: "Server Email", divider: true },
          { href: "/admin/settings/google", label: "Login Google" },
          { href: "/admin/settings/keamanan", label: "Turnstile & Sentry" },
          { href: "/admin/settings/chat", label: "Chat Matrix" },
          { href: "/admin/settings/lokasi", label: "Geocoding" },
          { href: "/admin/settings/ai", label: "Analisis AI", divider: true },
          { href: "/admin/settings/ai/penggunaan", label: "Biaya AI" },
          { href: "/admin/audit", label: "Log Audit", divider: true },
        ],
      },
    ],
  },
];

// The dashboard (/admin) is the panel's root: it lights only on itself, not on every page.
const matches = (pathname: string, href: string) =>
  pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));

/** The entry (or tab) for a path: the longest matching href, so a sub-page lights only its own. */
export function activeHref(
  pathname: string,
  items: { href: string; soon?: boolean; tabs?: { href: string }[] }[],
): string | undefined {
  let best: { href: string; length: number } | undefined;
  for (const item of items) {
    if (item.soon) continue;
    for (const href of [item.href, ...(item.tabs ?? []).map((t) => t.href)])
      if (matches(pathname, href) && href.length > (best?.length ?? -1))
        best = { href: item.href, length: href.length };
  }
  return best?.href;
}

/** The tabs to show on a page: those of the menu entry it belongs to, for this role. */
export function sectionTabs(pathname: string, role: string): NavTab[] {
  const allowed = (i: { roles?: string[] }) => !i.roles || i.roles.includes(role);
  const items = NAV.flatMap((g) => g.items.filter(allowed));
  const item = items.find((i) => i.href === activeHref(pathname, items));
  const tabs = item?.tabs?.filter(allowed) ?? [];
  // Only on the tabbed pages themselves, not on what opens from them (a report's detail).
  return tabs.length > 1 && tabs.some((t) => t.href === pathname) ? tabs : [];
}
