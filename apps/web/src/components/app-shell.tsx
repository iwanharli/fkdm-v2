"use client";

import { useQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { FkdmLogo } from "@/components/landing/logo";
import { GigiBalang, KawungPattern } from "@/components/landing/ornaments";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { authClient } from "@/lib/auth";

const ROLE_LABEL: Record<string, string> = {
  member: "Relawan",
  admin: "Admin",
  superadmin: "Superadmin",
  viewer: "Pemantau",
};

/** Layout for signed-in pages. `roles` limits who may see the page. */
export function AppShell({ children, roles }: { children: ReactNode; roles?: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const me = useQuery({ ...orpc.me.queryOptions(), retry: false });
  const [leaving, setLeaving] = useState(false);

  const forbidden = me.data && roles && !roles.includes(me.data.role);

  useEffect(() => {
    if (me.isError) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    if (forbidden) router.replace(me.data.role === "member" ? "/reports/new" : "/admin");
  }, [me.isError, forbidden, me.data, pathname, router]);

  async function signOut() {
    setLeaving(true);
    await authClient.signOut().catch(() => {});
    router.replace("/login");
  }

  if (!me.data || forbidden) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-krem text-malam">
        <Spinner className="size-8" />
      </div>
    );
  }

  const user = me.data;
  return (
    <div className="relative isolate min-h-dvh bg-krem">
      <KawungPattern id="kawung-app" className="-z-10 text-malam/[0.035]" />
      <header className="relative bg-malam text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <FkdmLogo preload className="h-10" />
            <span className="hidden text-lg font-extrabold sm:inline">
              FKDM <span className="text-emas">Jakarta</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="text-right leading-tight">
              <p className="max-w-40 truncate text-sm font-bold sm:max-w-none">{user.name}</p>
              <p className="text-xs text-white/60">
                {ROLE_LABEL[user.role] ?? user.role} · {user.code}
              </p>
            </div>
            <button
              type="button"
              onClick={signOut}
              disabled={leaving}
              className="rounded-full border border-white/20 p-2.5 text-white/80 transition hover:border-white/50 hover:text-white"
              aria-label="Keluar"
              title="Keluar"
            >
              {leaving ? <Spinner className="size-4" /> : <LogOut className="size-4" />}
            </button>
          </div>
        </div>
        <GigiBalang id="gb-app" className="absolute -bottom-5 left-0 h-5 text-malam" />
      </header>
      <main className="mx-auto max-w-6xl px-5 pt-12 pb-20 sm:px-8">{children}</main>
    </div>
  );
}
