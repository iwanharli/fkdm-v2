import {
  FileText,
  LayoutDashboard,
  type LucideIcon,
  Map as MapIcon,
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
      { href: "/admin/reports", label: "Laporan", icon: FileText, soon: true },
      { href: "/admin/analysis", label: "Peta & Analisis", icon: MapIcon, soon: true },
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
