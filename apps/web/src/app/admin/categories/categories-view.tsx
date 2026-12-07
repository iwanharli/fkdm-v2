"use client";

import type { CategoryRow } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  type SortingState,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { CornerDownRight, ListTree, Pencil, Plus, Power, Search, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { DataTable } from "@/components/ui/data-table";
import { buttonClass, ConfirmDialog } from "@/components/ui/dialog";
import { inputClass, Spinner } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { Toast, useToast } from "@/components/ui/toast";
import { orpc } from "@/lib/api";
import { nf } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CategoryDialog } from "./category-dialog";

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text, basic: sortFn_basic },
});
const helper = createColumnHelper<typeof features, CategoryRow>();
const NO_ROWS: CategoryRow[] = [];
const LEVEL_LABEL: Record<number, string> = { 1: "Jenis", 2: "Bidang", 3: "Sub" };

type Actions = {
  /** Indent by level only while the list is in tree order. */
  tree: boolean;
  addChild: (c: CategoryRow) => void;
  edit: (c: CategoryRow) => void;
  toggle: (c: CategoryRow) => void;
  remove: (c: CategoryRow) => void;
};

function IconButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={cn(
        "flex size-8 items-center justify-center rounded-lg text-tinta/55 transition disabled:pointer-events-none disabled:opacity-30",
        danger ? "hover:bg-ondel/10 hover:text-ondel" : "hover:bg-malam/5 hover:text-malam",
      )}
    >
      {children}
    </button>
  );
}

function buildColumns(a: Actions) {
  return helper.columns([
    helper.accessor("name", {
      header: "Kategori",
      sortFn: "text",
      cell: ({ row: { original: c } }) => (
        <div
          className="flex items-center gap-2.5"
          style={a.tree ? { paddingLeft: `${(c.level - 1) * 1.5}rem` } : undefined}
        >
          {a.tree && c.level > 1 && (
            <CornerDownRight className="size-3.5 shrink-0 text-tinta/30" aria-hidden="true" />
          )}
          <span
            className="size-3 shrink-0 rounded-full ring-1 ring-malam/10"
            style={{ background: c.color ?? "transparent" }}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p
              className={cn(
                "truncate text-malam",
                c.level === 1 ? "font-extrabold" : c.level === 2 ? "font-bold" : "font-medium",
              )}
            >
              {c.name}
            </p>
            {!a.tree && c.level > 1 && (
              <p className="truncate text-xs text-tinta/45">{c.path.slice(0, -1).join(" › ")}</p>
            )}
          </div>
        </div>
      ),
    }),
    helper.accessor("code", {
      header: "Kode",
      sortFn: "alphanumeric",
      cell: ({ getValue }) => (
        <span className="font-mono text-xs whitespace-nowrap text-tinta/70">{getValue()}</span>
      ),
    }),
    helper.accessor("level", {
      header: "Tingkat",
      sortFn: "basic",
      cell: ({ getValue }) => (
        <span className="rounded-full bg-malam/[0.05] px-2.5 py-1 text-xs font-bold text-tinta/65">
          {LEVEL_LABEL[getValue()]}
        </span>
      ),
    }),
    helper.accessor("children", {
      header: "Sub",
      sortFn: "basic",
      sortDescFirst: true,
      meta: { align: "end" },
      cell: ({ getValue }) => (
        <span className="text-tinta/70 tabular-nums">{getValue() || "—"}</span>
      ),
    }),
    helper.accessor("reports", {
      header: "Laporan",
      sortFn: "basic",
      sortDescFirst: true,
      meta: { align: "end" },
      cell: ({ getValue }) => (
        <span className="font-semibold text-malam tabular-nums">{nf.format(getValue())}</span>
      ),
    }),
    helper.accessor("sortOrder", {
      header: "Urutan",
      sortFn: "basic",
      meta: { align: "end" },
      cell: ({ getValue }) => <span className="text-tinta/60 tabular-nums">{getValue()}</span>,
    }),
    helper.accessor("isActive", {
      header: "Status",
      enableSorting: false,
      cell: ({ getValue }) =>
        getValue() ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1d6b4c]">
            <span className="size-2 rounded-full bg-kelapa" aria-hidden="true" /> Aktif
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-tinta/50">
            <span className="size-2 rounded-full bg-tinta/30" aria-hidden="true" /> Nonaktif
          </span>
        ),
    }),
    helper.display({
      id: "actions",
      header: () => <span className="sr-only">Aksi</span>,
      meta: { align: "end" },
      cell: ({ row: { original: c } }) => {
        const used = c.children > 0 || c.reports > 0;
        return (
          <div className="flex justify-end gap-0.5">
            <IconButton
              label="Tambah sub-kategori"
              onClick={() => a.addChild(c)}
              disabled={c.level >= 3}
            >
              <Plus className="size-4" />
            </IconButton>
            <IconButton label="Ubah" onClick={() => a.edit(c)}>
              <Pencil className="size-4" />
            </IconButton>
            <IconButton label={c.isActive ? "Nonaktifkan" : "Aktifkan"} onClick={() => a.toggle(c)}>
              <Power className="size-4" />
            </IconButton>
            <IconButton
              label={used ? "Tidak bisa dihapus: masih punya sub-kategori atau laporan" : "Hapus"}
              onClick={() => a.remove(c)}
              disabled={used}
              danger
            >
              <Trash2 className="size-4" />
            </IconButton>
          </div>
        );
      },
    }),
  ]);
}

type Confirm = { kind: "toggle" | "remove"; category: CategoryRow } | null;

export function CategoriesView() {
  const qc = useQueryClient();
  const toast = useToast();
  const list = useQuery(orpc.admin.categories.list.queryOptions());
  const all = list.data ?? NO_ROWS;

  const [q, setQ] = useState("");
  const [root, setRoot] = useState("");
  const [level, setLevel] = useState("");
  const [status, setStatus] = useState("active");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [dialog, setDialog] = useState<{
    category: CategoryRow | null;
    parent: CategoryRow | null;
  } | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);

  const roots = useMemo(() => all.filter((c) => c.level === 1), [all]);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter(
      (c) =>
        (!needle ||
          c.name.toLowerCase().includes(needle) ||
          c.code.toLowerCase().includes(needle)) &&
        (!root || c.path[0] === root) &&
        (!level || c.level === Number(level)) &&
        (!status || c.isActive === (status === "active")),
    );
  }, [all, q, root, level, status]);

  // Tree order with indentation only makes sense while whole branches are listed.
  const tree = sorting.length === 0 && !q.trim() && !level;
  const columns = useMemo(
    () =>
      buildColumns({
        tree,
        addChild: (parent) => setDialog({ category: null, parent }),
        edit: (category) => setDialog({ category, parent: null }),
        toggle: (category) => setConfirm({ kind: "toggle", category }),
        remove: (category) => setConfirm({ kind: "remove", category }),
      }),
    [tree],
  );

  const table = useTable({
    features,
    columns,
    data: rows,
    state: { sorting },
    onSortingChange: setSorting,
    getRowId: (row) => row.id,
  });

  const update = useMutation(orpc.admin.categories.update.mutationOptions());
  const remove = useMutation(orpc.admin.categories.remove.mutationOptions());
  const refresh = (message: string) => {
    toast.show(message);
    qc.invalidateQueries({ queryKey: orpc.admin.categories.key() });
    qc.invalidateQueries({ queryKey: orpc.categories.key() });
  };

  async function runConfirm() {
    if (!confirm) return;
    const c = confirm.category;
    if (confirm.kind === "remove") {
      await remove.mutateAsync({ id: c.id });
      refresh(`Kategori ${c.name} dihapus.`);
    } else {
      await update.mutateAsync({
        id: c.id,
        code: c.code,
        parentId: c.parentId,
        name: c.name,
        description: c.description ?? "",
        color: c.color ?? "",
        sortOrder: c.sortOrder,
        isActive: !c.isActive,
      });
      refresh(c.isActive ? `${c.name} dinonaktifkan.` : `${c.name} diaktifkan.`);
    }
    setConfirm(null);
  }

  const active = !!(q || root || level || status !== "active");
  const activeCount = all.filter((c) => c.isActive).length;

  return (
    <>
      <PageHeader
        eyebrow="Kelola"
        title="Kategori laporan"
        actions={
          <button
            type="button"
            className={buttonClass.primary}
            onClick={() => setDialog({ category: null, parent: null })}
          >
            <Plus className="size-4" aria-hidden="true" /> Tambah kategori
          </button>
        }
      />

      {list.data && (
        <p className="-mt-4 mb-5 text-sm text-tinta/60">
          <b className="text-malam">{nf.format(activeCount)}</b> kategori aktif dari{" "}
          <b className="text-malam">{nf.format(all.length)}</b>. Kategori yang sudah dipakai laporan
          tidak bisa dihapus, cukup dinonaktifkan.
        </p>
      )}

      {/* Filters */}
      <div className="mb-5 flex flex-wrap gap-3 rounded-3xl bg-white p-4 ring-1 ring-malam/[0.07] *:min-w-0">
        <label className="relative block flex-[2_1_18rem]">
          <span className="sr-only">Cari kategori</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-tinta/40"
            aria-hidden="true"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama atau kode kategori"
            className={cn(inputClass, "py-2.5 pl-10 text-sm")}
          />
        </label>
        <div className="flex-[1_1_11rem]">
          <Select aria-label="Jenis laporan" value={root} onChange={(e) => setRoot(e.target.value)}>
            <option value="">Semua jenis</option>
            {roots.map((r) => (
              <option key={r.id} value={r.code}>
                {r.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex-[1_1_9rem]">
          <Select aria-label="Tingkat" value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="">Semua tingkat</option>
            <option value="1">Jenis</option>
            <option value="2">Bidang</option>
            <option value="3">Sub-kategori</option>
          </Select>
        </div>
        <div className="flex-[1_1_9rem]">
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Semua status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </Select>
        </div>
        {!tree && (
          <button
            type="button"
            onClick={() => setSorting([])}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-malam hover:bg-malam/5"
          >
            <ListTree className="size-4" aria-hidden="true" /> Urutan pohon
          </button>
        )}
        {active && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              setRoot("");
              setLevel("");
              setStatus("active");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-ondel hover:bg-ondel/5"
          >
            <X className="size-4" aria-hidden="true" /> Reset filter
          </button>
        )}
      </div>

      {!list.data ? (
        <div className="flex h-60 items-center justify-center text-malam/60">
          {list.isError ? "Data gagal dimuat. Muat ulang halaman." : <Spinner className="size-7" />}
        </div>
      ) : (
        <>
          <DataTable
            table={table}
            empty={active ? "Tidak ada kategori yang cocok dengan filter." : "Belum ada kategori."}
            rowClassName={(c) =>
              cn(!c.isActive && "[&_td]:text-tinta/50", tree && c.level === 1 && "bg-krem/30")
            }
          />
          <p className="mt-4 text-sm text-tinta/60">
            <b className="text-malam tabular-nums">{nf.format(rows.length)}</b> kategori ditampilkan
          </p>
        </>
      )}

      {dialog && (
        <CategoryDialog
          key={dialog.category?.id ?? `new-${dialog.parent?.id ?? "root"}`}
          category={dialog.category}
          parent={dialog.parent}
          all={all}
          onClose={() => setDialog(null)}
          onSaved={(m) => {
            setDialog(null);
            refresh(m);
          }}
        />
      )}
      <ConfirmDialog
        open={!!confirm}
        onClose={() => {
          setConfirm(null);
          remove.reset();
          update.reset();
        }}
        onConfirm={() => runConfirm().catch(() => {})}
        pending={remove.isPending || update.isPending}
        error={(remove.error ?? update.error)?.message}
        danger={confirm?.kind === "remove" || !!confirm?.category.isActive}
        title={
          confirm?.kind === "remove"
            ? "Hapus kategori?"
            : confirm?.category.isActive
              ? "Nonaktifkan kategori?"
              : "Aktifkan kategori?"
        }
        description={
          confirm?.kind === "remove"
            ? `${confirm.category.name} (${confirm.category.code}) dihapus permanen.`
            : confirm?.category.isActive
              ? `${confirm.category.name} tidak lagi muncul di formulir laporan. Laporan lama tetap memakai kategori ini.`
              : `${confirm?.category.name} muncul lagi di formulir laporan.`
        }
        confirmLabel={
          confirm?.kind === "remove"
            ? "Hapus"
            : confirm?.category.isActive
              ? "Nonaktifkan"
              : "Aktifkan"
        }
      />
      <Toast message={toast.message} />
    </>
  );
}
