"use client";

import { BellRing, FileText, LifeBuoy, Timer } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { useStoredFilters } from "@/lib/stored-state";
import { cn } from "@/lib/utils";
import { FaqTab } from "./faq-tab";
import { NotificationsTab } from "./notifications-tab";
import { PagesTab } from "./pages-tab";
import { RulesTab } from "./rules-tab";

const TABS = [
  { value: "", label: "Halaman", icon: FileText },
  { value: "bantuan", label: "Bantuan", icon: LifeBuoy },
  { value: "notifikasi", label: "Notifikasi", icon: BellRing },
  { value: "aturan", label: "Aturan", icon: Timer },
] as const;

/** Superadmin settings: public pages, the help FAQ, who hears about urgent reports, and review rules. */
export function SettingsView() {
  const { get, set } = useStoredFilters("admin.settings");
  const tab = TABS.find((t) => t.value === get("tab")) ?? TABS[0];

  return (
    <>
      <PageHeader
        title="Pengaturan sistem"
        subtitle="Konten publik, notifikasi, dan aturan tinjau"
      />
      <div
        role="tablist"
        aria-label="Bagian pengaturan"
        className="mb-5 inline-flex gap-1 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-malam/[0.07]"
      >
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={tab.value === t.value}
            onClick={() => set({ tab: t.value })}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition",
              tab.value === t.value ? "bg-malam text-white" : "text-tinta/65 hover:text-malam",
            )}
          >
            <t.icon className="size-4" aria-hidden="true" /> {t.label}
          </button>
        ))}
      </div>
      {tab.value === "" && <PagesTab />}
      {tab.value === "bantuan" && <FaqTab />}
      {tab.value === "notifikasi" && <NotificationsTab />}
      {tab.value === "aturan" && <RulesTab />}
    </>
  );
}
