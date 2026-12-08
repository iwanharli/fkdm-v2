import {
  Activity,
  ChartColumn,
  ClipboardCheck,
  FileText,
  Gauge,
  LayoutDashboard,
  type LucideIcon,
  MapPinned,
  Megaphone,
  MessagesSquare,
  NotebookText,
  ScrollText,
  Settings,
  Tags,
  UserCog,
  UsersRound,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Planned, not built yet: shown greyed with a "Segera" tag and not clickable. */
  soon?: boolean;
  /** Visible only to these roles. */
  roles?: string[];
};

const ACTORS = ["admin", "superadmin"];

/**
 * The staff panel menu, by task: overview and what needs doing, the reports themselves, reading
 * the situation, the pelapor community, and administration (superadmin).
 */
export const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: "Utama",
    items: [
      { href: "/admin", label: "Dasbor", icon: LayoutDashboard },
      {
        href: "/admin/queue",
        label: "Perlu Tindakan",
        icon: ClipboardCheck,
        roles: ACTORS,
        soon: true,
      },
    ],
  },
  {
    title: "Laporan",
    items: [
      { href: "/admin/reports", label: "Semua Laporan", icon: FileText },
      { href: "/admin/map", label: "Peta Sebaran", icon: MapPinned },
    ],
  },
  {
    title: "Analitik",
    items: [
      { href: "/admin/analysis", label: "Analisis Laporan", icon: ChartColumn },
      { href: "/admin/analysis/ringkasan", label: "Ringkasan Mingguan", icon: NotebookText },
      { href: "/admin/early-warning", label: "Peringatan Dini", icon: Activity, soon: true },
      {
        href: "/admin/performance",
        label: "Kinerja Wilayah",
        icon: Gauge,
        roles: ["superadmin", "viewer"],
        soon: true,
      },
    ],
  },
  {
    title: "Komunitas",
    items: [
      { href: "/admin/members", label: "Data Pelapor", icon: UsersRound },
      { href: "/admin/alerts", label: "Imbauan Wilayah", icon: Megaphone },
      { href: "/admin/chat", label: "Diskusi Wilayah", icon: MessagesSquare },
    ],
  },
  {
    title: "Administrasi",
    items: [
      { href: "/admin/users", label: "Pengguna & Akses", icon: UserCog, roles: ["superadmin"] },
      { href: "/admin/categories", label: "Kategori Laporan", icon: Tags, roles: ["superadmin"] },
      {
        href: "/admin/settings",
        label: "Pengaturan Sistem",
        icon: Settings,
        roles: ["superadmin"],
      },
      {
        href: "/admin/audit",
        label: "Log Audit",
        icon: ScrollText,
        roles: ["superadmin"],
        soon: true,
      },
    ],
  },
];

/** The menu entry for a path: the longest matching href, so a sub-page lights only its own item. */
export function activeHref(pathname: string, items: NavItem[]): string | undefined {
  return items
    .filter((i) => !i.soon && (pathname === i.href || pathname.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}
