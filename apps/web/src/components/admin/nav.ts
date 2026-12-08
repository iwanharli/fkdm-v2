import {
  ChartColumn,
  FileText,
  LayoutDashboard,
  type LucideIcon,
  MapPinned,
  Megaphone,
  MessagesSquare,
  Settings,
  Tags,
  Trophy,
  Users,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Not built yet: shown disabled with a "Segera" tag. */
  soon?: boolean;
  /** Visible only to these roles. */
  roles?: string[];
};

export const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: "Utama",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
      { href: "/admin/reports", label: "Laporan", icon: FileText },
      { href: "/admin/map", label: "Peta Sebaran", icon: MapPinned },
      { href: "/admin/analysis", label: "Analisis", icon: ChartColumn },
      { href: "/admin/members", label: "Pelapor", icon: Trophy },
      { href: "/admin/alerts", label: "Peringatan", icon: Megaphone },
      { href: "/admin/chat", label: "Chat", icon: MessagesSquare },
    ],
  },
  {
    title: "Kelola",
    items: [
      { href: "/admin/users", label: "Pengguna", icon: Users, roles: ["superadmin"] },
      {
        href: "/admin/categories",
        label: "Kategori",
        icon: Tags,
        roles: ["superadmin"],
      },
      { href: "/admin/settings", label: "Pengaturan", icon: Settings, roles: ["superadmin"] },
    ],
  },
];
