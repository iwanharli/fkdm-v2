import {
  ChartColumn,
  FileText,
  LayoutDashboard,
  type LucideIcon,
  MapPinned,
  Tags,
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
    ],
  },
  {
    title: "Kelola",
    items: [
      { href: "/admin/users", label: "Pengguna", icon: Users, soon: true, roles: ["superadmin"] },
      {
        href: "/admin/categories",
        label: "Kategori",
        icon: Tags,
        soon: true,
        roles: ["superadmin"],
      },
    ],
  },
];

export const ROLE_LABEL: Record<string, string> = {
  member: "Relawan",
  admin: "Admin",
  superadmin: "Superadmin",
  viewer: "Pemantau",
};
