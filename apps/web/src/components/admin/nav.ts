import {
  Activity,
  ChartColumn,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  type LucideIcon,
  Megaphone,
  Settings,
  UserCog,
  UsersRound,
} from "lucide-react";

export type NavTab = {
  href: string;
  label: string;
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
 * The staff panel menu, by task: overview and what needs doing, the reports themselves, reading
 * the situation, the pelapor community, and administration (superadmin). Related pages share one
 * entry and are reached by tabs, so the sidebar stays short.
 */
export const NAV: {
  title: string /** Group colour on the navy sidebar. */;
  accent: string;
  items: NavItem[];
}[] = [
  {
    title: "Utama",
    accent: "#f5b82e",
    items: [
      { href: "/admin", label: "Dasbor", icon: LayoutDashboard },
      { href: "/admin/queue", label: "Perlu Tindakan", icon: ClipboardCheck, roles: ACTORS },
    ],
  },
  {
    title: "Laporan",
    accent: "#5eb3ff",
    items: [
      {
        href: "/admin/reports",
        label: "Laporan",
        icon: FileText,
        tabs: [
          { href: "/admin/reports", label: "Daftar" },
          { href: "/admin/map", label: "Peta Sebaran" },
        ],
      },
      { href: "/admin/early-warning", label: "Peringatan Dini", icon: Activity },
    ],
  },
  {
    title: "Analitik",
    accent: "#a78bfa",
    items: [
      {
        href: "/admin/analysis",
        label: "Analitik",
        icon: ChartColumn,
        tabs: [
          { href: "/admin/analysis", label: "Analisis" },
          { href: "/admin/analysis/ringkasan", label: "Ringkasan Mingguan" },
          { href: "/admin/performance", label: "Kinerja Wilayah" },
        ],
      },
    ],
  },
  {
    title: "Komunitas",
    accent: "#34c38f",
    items: [
      { href: "/admin/members", label: "Pelapor", icon: UsersRound },
      {
        href: "/admin/alerts",
        label: "Imbauan & Diskusi",
        icon: Megaphone,
        tabs: [
          { href: "/admin/alerts", label: "Imbauan Wilayah" },
          { href: "/admin/chat", label: "Diskusi Wilayah" },
        ],
      },
    ],
  },
  {
    title: "Administrasi",
    accent: "#ff8a8a",
    items: [
      { href: "/admin/users", label: "Pengguna & Akses", icon: UserCog, roles: SUPERADMIN },
      {
        href: "/admin/settings",
        label: "Pengaturan",
        icon: Settings,
        roles: SUPERADMIN,
        tabs: [
          { href: "/admin/settings", label: "Halaman" },
          { href: "/admin/settings/bantuan", label: "Bantuan" },
          { href: "/admin/settings/notifikasi", label: "Notifikasi" },
          { href: "/admin/settings/aturan", label: "Aturan" },
          { href: "/admin/categories", label: "Kategori Laporan" },
          { href: "/admin/audit", label: "Log Audit" },
        ],
      },
    ],
  },
];

const matches = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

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
