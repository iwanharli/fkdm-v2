"use client";

import type { Category, ReportDetail } from "@fkdm/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CopyPlus } from "lucide-react";
import { useState } from "react";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { ago } from "@/lib/format";

export type Template = {
  /** Category ids from the report type down to the chosen category. */
  path: string[];
  title: string;
  description: string;
  urgency: ReportDetail["urgency"];
  sensitive: boolean;
};

/**
 * Start from one of the reporter's last reports (routine ones such as area monitoring): category,
 * title, description, urgency and the sensitive flag are copied; time, place and photos are not,
 * since they must be new.
 */
export function FromPrevious({
  categories,
  onUse,
}: {
  categories: Category[];
  onUse: (template: Template) => void;
}) {
  const queryClient = useQueryClient();
  const recent = useQuery(
    orpc.reports.mine.queryOptions({
      input: { page: 1, pageSize: 5, sort: "createdAt", desc: true },
    }),
  );
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  // The list asks for at least 5; three are enough to choose from.
  const items = recent.data?.items.slice(0, 3) ?? [];
  if (!items.length) return null;

  async function use(code: string) {
    setLoading(code);
    setError(undefined);
    try {
      const r = await queryClient.fetchQuery(orpc.reports.get.queryOptions({ input: { code } }));
      const byCode = new Map(categories.map((c) => [c.code, c.id]));
      const path = r.categoryPath.map((c) => byCode.get(c.code));
      if (!path.length || path.some((id) => !id)) {
        setError("Kategori laporan itu sudah tidak dipakai; pilih kategori di bawah.");
        return;
      }
      onUse({
        path: path as string[],
        title: r.title,
        description: r.description,
        urgency: r.urgency,
        sensitive: r.sensitive,
      });
    } catch {
      setError("Laporan itu tidak dapat dibuka. Coba lagi.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="mb-6 rounded-2xl bg-malam/[0.03] p-4 ring-1 ring-malam/[0.07]">
      <p className="flex items-center gap-2 text-sm font-bold text-malam">
        <CopyPlus className="size-4 text-ondel" aria-hidden="true" /> Mulai dari laporan sebelumnya
      </p>
      <p className="mt-0.5 text-xs text-tinta/70">
        Kategori, judul, dan uraian disalin; waktu, lokasi, dan foto tetap diisi baru.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {items.map((r) => (
          <button
            key={r.code}
            type="button"
            onClick={() => use(r.code)}
            disabled={!!loading}
            className="inline-flex max-w-full items-center gap-2 rounded-xl bg-white px-3 py-2 text-left text-sm ring-1 ring-malam/10 transition hover:ring-malam/30 disabled:opacity-60"
          >
            {loading === r.code && <Spinner className="size-3.5" />}
            <span className="min-w-0">
              <span className="block max-w-64 truncate font-semibold text-malam">{r.title}</span>
              <span className="block text-xs text-tinta/65">
                {r.categoryName ?? "Tanpa kategori"} · {ago(r.createdAt)}
              </span>
            </span>
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-ondel">
          {error}
        </p>
      )}
    </div>
  );
}
