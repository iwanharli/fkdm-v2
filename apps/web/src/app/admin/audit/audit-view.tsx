"use client";

import type { auditGroups } from "@fkdm/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ScrollText, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { TableSkeleton } from "@/components/skeletons";
import { ErrorState } from "@/components/ui/error-state";
import { inputClass } from "@/components/ui/form";
import { PagerBar } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { useStoredFilters } from "@/lib/stored-state";
import { cn } from "@/lib/utils";

/** What each recorded action means, in plain words. */
const ACTION_LABEL: Record<string, string> = {
  "user.create": "Membuat pengguna",
  "user.create_cli": "Membuat akun (baris perintah)",
  "user.update": "Mengubah pengguna",
  "user.remove": "Menghapus pengguna",
  "user.reset_password": "Mengatur ulang kata sandi pengguna",
  "user.reset_two_factor": "Mematikan verifikasi dua langkah pengguna",
  "auth.password_reset": "Mengatur ulang kata sandi (lupa sandi)",
  "auth.password_change": "Mengganti kata sandi sendiri",
  "profile.update": "Mengubah profil",
  "profile.biodata": "Mengubah biodata",
  "export.reports": "Mengekspor daftar laporan",
  "export.report_pdf": "Mengunduh PDF laporan",
  "attachment.download_original": "Mengunduh foto asli (dengan EXIF)",
  "category.create": "Membuat kategori",
  "category.update": "Mengubah kategori",
  "category.remove": "Menghapus kategori",
  "area_alert.create": "Mengirim imbauan wilayah",
  "area_alert.end": "Mengakhiri imbauan wilayah",
  "settings.urgent_emails": "Mengubah email laporan mendesak",
  "settings.rules": "Mengubah tenggat & ambang peringatan",
  "release.create": "Menambah catatan rilis",
  "release.update": "Mengubah catatan rilis",
  "release.delete": "Menghapus catatan rilis",
};

const GROUP_LABEL: Record<keyof typeof auditGroups, string> = {
  akun: "Akun & akses",
  profil: "Profil & biodata",
  ekspor: "Ekspor & unduhan",
  kategori: "Kategori",
  imbauan: "Imbauan wilayah",
  sistem: "Pengaturan & rilis",
};

const ENTITY_LABEL: Record<string, string> = {
  report: "Laporan",
  report_attachment: "Lampiran",
  user: "Pengguna",
  category: "Kategori",
  area_alert: "Imbauan",
  setting: "Pengaturan",
  release: "Catatan rilis",
};

const META_LABEL: Record<string, string> = {
  rows: "baris",
  total: "total",
  format: "format",
  filters: "filter",
  columns: "kolom",
  photos: "foto",
  report: "laporan",
  regionCode: "wilayah",
  recipients: "penerima",
};

/** Details worth a glance; long values (filters, column lists) are cut short. */
function details(meta: Record<string, unknown> | null) {
  if (!meta) return "";
  return Object.entries(meta)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => {
      const text =
        typeof v === "boolean"
          ? v
            ? "ya"
            : "tidak"
          : typeof v === "object"
            ? JSON.stringify(v)
            : String(v);
      return `${META_LABEL[k] ?? k}: ${text.length > 60 ? `${text.slice(0, 60)}…` : text}`;
    })
    .join(" · ");
}

/** Superadmin: who did what, newest first. */
export function AuditView() {
  const { get, set } = useStoredFilters("admin.audit");
  const [q, setQ] = useState(get("q"));
  // Search as you type, a moment after the last key.
  useEffect(() => {
    const t = setTimeout(() => set({ q }), 300);
    return () => clearTimeout(t);
  }, [q, set]);
  const group = get("group") as keyof typeof auditGroups | "";
  const page = Number(get("page")) || 1;
  const size = Number(get("size")) || 25;
  const list = useQuery({
    ...orpc.admin.audit.queryOptions({
      input: { q: get("q") || undefined, group: group || undefined, page, pageSize: size },
    }),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader title="Log audit" subtitle="Siapa melakukan apa dan kapan, terbaru di atas" />
      <div className="mb-4 flex flex-wrap items-center gap-2.5 rounded-2xl bg-white p-3 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07] *:min-w-0">
        <label className="relative block min-w-56 flex-1">
          <span className="sr-only">Cari</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-tinta/70"
            aria-hidden="true"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, ID Anggota, atau kode objek"
            className={cn(inputClass, "py-2.5 pl-10 text-sm")}
          />
        </label>
        <div className="w-56">
          <Select
            aria-label="Jenis aksi"
            value={group}
            onChange={(e) => set({ group: e.target.value })}
          >
            <option value="">Semua aksi</option>
            {Object.entries(GROUP_LABEL).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : !list.data ? (
        <TableSkeleton label="log audit" cols={5} />
      ) : !list.data.items.length ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl bg-white px-6 py-14 text-center text-tinta/70 ring-1 ring-malam/[0.07]">
          <ScrollText className="size-9" aria-hidden="true" />
          <p>Tidak ada catatan yang cocok.</p>
        </div>
      ) : (
        <>
          <div
            className={cn(
              "overflow-hidden rounded-3xl bg-white ring-1 ring-malam/[0.07] transition-opacity",
              list.isFetching && "opacity-70",
            )}
          >
            <table className="w-full text-left text-sm">
              <thead className="border-b border-malam/[0.08] bg-[#eef1f7] text-xs font-bold tracking-wide text-tinta/70 uppercase">
                <tr>
                  <th className="py-3 pr-3 pl-5">Waktu</th>
                  <th className="px-3 py-3">Pelaku</th>
                  <th className="px-3 py-3">Aksi</th>
                  <th className="px-3 py-3 max-lg:hidden">Objek</th>
                  <th className="py-3 pr-5 pl-3 max-xl:hidden">Rincian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-malam/[0.06]">
                {list.data.items.map((e) => (
                  <tr key={e.id} className="align-top">
                    <td className="py-3 pr-3 pl-5 whitespace-nowrap text-tinta/70">
                      {dateTime(e.createdAt)}
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-malam">{e.actorName ?? "Sistem"}</p>
                      {e.actorCode && (
                        <p className="font-mono text-xs text-tinta/65">{e.actorCode}</p>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-malam">{ACTION_LABEL[e.action] ?? e.action}</p>
                      <p className="font-mono text-xs text-tinta/65">{e.action}</p>
                    </td>
                    <td className="px-3 py-3 max-lg:hidden">
                      {e.entityType === "report" && e.entityId && /^FK-/.test(e.entityId) ? (
                        <Link
                          href={`/admin/reports/${e.entityId}`}
                          className="font-mono text-ondel hover:underline"
                        >
                          {e.entityId}
                        </Link>
                      ) : (
                        <span className="text-xs break-all text-tinta/70">
                          {e.entityType ? (ENTITY_LABEL[e.entityType] ?? e.entityType) : ""}
                          {e.entityId && e.entityId !== "list" && (
                            <span className="font-mono"> · {e.entityId.slice(0, 13)}</span>
                          )}
                        </span>
                      )}
                    </td>
                    <td className="max-w-md py-3 pr-5 pl-3 text-xs break-words text-tinta/70 max-xl:hidden">
                      {details(e.meta)}
                      {e.ip && <span className="block text-tinta/65">IP {e.ip}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PagerBar
            page={page}
            pageSize={size}
            total={list.data.total}
            noun="catatan"
            loading={list.isFetching}
            sizes={[25, 50, 100]}
            onPageChange={(p) => set({ page: String(p) })}
            onPageSizeChange={(s) => set({ size: s === 25 ? "" : String(s) })}
          />
        </>
      )}
    </>
  );
}
