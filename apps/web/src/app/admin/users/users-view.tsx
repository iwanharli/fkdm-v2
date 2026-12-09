"use client";

import {
  isPlaceholderEmail,
  type UserRow,
  type UsersListInput,
  userRoles,
  userSortFields,
} from "@fkdm/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createColumnHelper,
  rowSortingFeature,
  type SortingState,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import {
  Ban,
  FileSpreadsheet,
  KeyRound,
  Pencil,
  Power,
  Search,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EmailLabel } from "@/components/account/email-label";
import { useStaff } from "@/components/admin/admin-shell";
import { ExportLink } from "@/components/admin/export-link";
import { PageHeader } from "@/components/admin/page-header";
import { TableSkeleton } from "@/components/skeletons";
import { DataTable } from "@/components/ui/data-table";
import { buttonClass, ConfirmDialog } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { inputClass } from "@/components/ui/form";
import { IconButton } from "@/components/ui/icon-button";
import { PagerBar } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { Toast, useToast } from "@/components/ui/toast";
import { orpc } from "@/lib/api";
import { ago, dateTime, initials, nf, ROLE_LABEL, shortRegion } from "@/lib/format";
import { useStoredFilters } from "@/lib/stored-state";
import { cn } from "@/lib/utils";
import { ImportUsersDialog } from "./import-dialog";
import { ResetPasswordDialog, UserFormDialog } from "./user-dialogs";

type SortField = (typeof userSortFields)[number];

const ROLE_TONE: Record<UserRow["role"], string> = {
  member: "bg-kelapa/15 text-[#1d6b4c]",
  admin: "bg-[#257de0]/12 text-[#1a5aa3]",
  superadmin: "bg-malam text-emas",
  viewer: "bg-malam/[0.06] text-tinta/70",
};

const features = tableFeatures({ rowSortingFeature });
const helper = createColumnHelper<typeof features, UserRow>();
const NO_ROWS: UserRow[] = [];

type Actions = {
  meId: string;
  edit: (u: UserRow) => void;
  reset: (u: UserRow) => void;
  toggle: (u: UserRow) => void;
  remove: (u: UserRow) => void;
  resetTwoFactor: (u: UserRow) => void;
};

function buildColumns(a: Actions) {
  return helper.columns([
    helper.accessor("name", {
      header: "Pengguna",
      sortDescFirst: false,
      cell: ({ row: { original: u } }) => (
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold",
              u.status === "active" ? "bg-emas/25 text-malam" : "bg-malam/[0.06] text-tinta/70",
            )}
            aria-hidden="true"
          >
            {initials(u.name)}
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-bold text-malam">
              <span className="truncate">{u.name}</span>
              {u.twoFactorEnabled && (
                <ShieldCheck
                  className="size-4 shrink-0 text-[#1d6b4c]"
                  aria-label="Verifikasi dua langkah aktif"
                />
              )}
              {u.id === a.meId && (
                <span className="rounded-full bg-ondel/10 px-2 py-0.5 text-xs font-bold text-ondel uppercase">
                  Anda
                </span>
              )}
            </p>
            <p
              className="max-w-60 truncate text-xs text-tinta/70"
              title={[isPlaceholderEmail(u.email) ? "Email belum diatur" : u.email, u.phone]
                .filter(Boolean)
                .join(" · ")}
            >
              <span className="font-mono">{u.code}</span> · <EmailLabel email={u.email} />
            </p>
          </div>
        </div>
      ),
    }),
    helper.accessor("role", {
      header: "Peran",
      enableSorting: false,
      cell: ({ row: { original: u } }) => (
        <div className="flex flex-col items-start gap-1">
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap",
              ROLE_TONE[u.role],
            )}
          >
            {ROLE_LABEL[u.role]}
          </span>
          {u.status === "suspended" && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ondel">
              <Ban className="size-3" aria-hidden="true" /> Nonaktif
            </span>
          )}
        </div>
      ),
    }),
    helper.accessor("regionName", {
      header: "Wilayah",
      enableSorting: false,
      cell: ({ row: { original: u } }) =>
        u.regionName ? (
          <span
            className="block max-w-36 truncate text-tinta/80"
            title={`${u.regionName} (${u.regionCode})`}
          >
            {shortRegion(u.regionName)}
          </span>
        ) : (
          <span className="whitespace-nowrap text-tinta/70">
            {u.role === "member" ? "-" : "Seluruh Jakarta"}
          </span>
        ),
    }),
    helper.accessor("reports", {
      header: "Laporan",
      meta: { align: "end" },
      cell: ({ getValue }) => (
        <span className="font-semibold text-malam tabular-nums">{nf.format(getValue())}</span>
      ),
    }),
    helper.accessor("lastActiveAt", {
      header: "Aktif terakhir",
      cell: ({ getValue }) => {
        const v = getValue();
        return v ? (
          <span className="whitespace-nowrap text-tinta/70" title={dateTime(v)}>
            {ago(v)}
          </span>
        ) : (
          <span className="text-tinta/70">Belum pernah</span>
        );
      },
    }),
    helper.accessor("createdAt", {
      header: "Terdaftar",
      // Only on wide screens; the column stays sortable from the URL either way.
      meta: { className: "hidden 2xl:table-cell", headerClassName: "hidden 2xl:table-cell" },
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap text-tinta/70">
          {getValue().toLocaleDateString("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </span>
      ),
    }),
    helper.display({
      id: "actions",
      header: () => <span className="sr-only">Aksi</span>,
      meta: { align: "end" },
      cell: ({ row: { original: u } }) => {
        const self = u.id === a.meId;
        return (
          <div className="flex justify-end gap-0.5">
            <IconButton label="Ubah" onClick={() => a.edit(u)}>
              <Pencil className="size-4" />
            </IconButton>
            <IconButton label="Reset kata sandi" onClick={() => a.reset(u)}>
              <KeyRound className="size-4" />
            </IconButton>
            {u.twoFactorEnabled && (
              <IconButton
                label="Matikan verifikasi dua langkah"
                onClick={() => a.resetTwoFactor(u)}
              >
                <ShieldOff className="size-4" />
              </IconButton>
            )}
            <IconButton
              label={u.status === "active" ? "Nonaktifkan" : "Aktifkan"}
              onClick={() => a.toggle(u)}
              disabled={self}
            >
              <Power className="size-4" />
            </IconButton>
            <IconButton label="Hapus" onClick={() => a.remove(u)} disabled={self} danger>
              <Trash2 className="size-4" />
            </IconButton>
          </div>
        );
      },
    }),
  ]);
}

type Confirm = { kind: "toggle" | "remove" | "twoFactor"; user: UserRow } | null;

export function UsersView() {
  const me = useStaff();
  const qc = useQueryClient();
  const toast = useToast();
  const { get, set } = useStoredFilters("admin.users");
  const [q, setQ] = useState(get("q"));
  const [form, setForm] = useState<{ user: UserRow | null } | null>(null);
  const [resetting, setResetting] = useState<UserRow | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [importing, setImporting] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: only the typed text should restart the timer
  useEffect(() => {
    const t = setTimeout(() => {
      if (q !== get("q")) set({ q });
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  const sort = (userSortFields as readonly string[]).includes(get("sort"))
    ? (get("sort") as SortField)
    : "createdAt";
  const desc = get("dir") !== "asc";
  const input: UsersListInput = {
    q: get("q") || undefined,
    role: (get("role") || undefined) as UsersListInput["role"],
    status: (get("status") || undefined) as UsersListInput["status"],
    regionCode: get("city") || undefined,
    sort,
    desc,
    page: Math.max(1, Number(get("page")) || 1),
    pageSize: Number(get("size")) || 10,
  };

  const list = useQuery({
    ...orpc.admin.users.list.queryOptions({ input }),
    placeholderData: keepPreviousData,
  });
  const cities = useQuery({
    ...orpc.regions.children.queryOptions({ input: { parentCode: "31" } }),
    staleTime: Infinity,
  });

  const refresh = (message: string) => {
    toast.show(message);
    qc.invalidateQueries({ queryKey: orpc.admin.users.key() });
  };

  const update = useMutation(orpc.admin.users.update.mutationOptions());
  const remove = useMutation(orpc.admin.users.remove.mutationOptions());
  const resetTwoFactor = useMutation(orpc.admin.users.resetTwoFactor.mutationOptions());

  const columns = useMemo(
    () =>
      buildColumns({
        meId: me.id,
        edit: (user) => setForm({ user }),
        reset: setResetting,
        toggle: (user) => setConfirm({ kind: "toggle", user }),
        remove: (user) => setConfirm({ kind: "remove", user }),
        resetTwoFactor: (user) => setConfirm({ kind: "twoFactor", user }),
      }),
    [me.id],
  );

  const sorting: SortingState = [{ id: sort, desc }];
  const table = useTable({
    features,
    columns,
    data: list.data?.items ?? NO_ROWS,
    state: { sorting },
    manualSorting: true,
    enableSortingRemoval: false,
    // Text columns start A→Z, numbers and dates start with the largest/newest.
    sortDescFirst: true,
    onSortingChange: (updater) => {
      const next = typeof updater === "function" ? updater(sorting) : updater;
      const s = next[0];
      if (s) set({ sort: s.id, dir: s.desc ? "" : "asc" });
    },
    getRowId: (row) => row.id,
  });

  const data = list.data;
  const counts = data?.roleCounts;
  const allCount = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : null;
  const active = !!(get("q") || get("status") || get("city") || get("role"));

  async function runConfirm() {
    if (!confirm) return;
    const u = confirm.user;
    if (confirm.kind === "remove") {
      await remove.mutateAsync({ id: u.id });
      refresh(`${u.name} dihapus.`);
    } else if (confirm.kind === "twoFactor") {
      await resetTwoFactor.mutateAsync({ id: u.id });
      refresh(`Verifikasi dua langkah ${u.name} dimatikan.`);
    } else {
      const status = u.status === "active" ? "suspended" : "active";
      await update.mutateAsync({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone ?? "",
        role: u.role,
        regionCode: u.regionCode ?? "",
        status,
      });
      refresh(status === "active" ? `${u.name} diaktifkan.` : `${u.name} dinonaktifkan.`);
    }
    setConfirm(null);
  }
  const confirmError = (remove.error ?? update.error ?? resetTwoFactor.error)?.message;

  return (
    <>
      <PageHeader
        title="Pengguna & akses"
        subtitle="Akun pelapor dan petugas beserta peran dan wilayahnya"
        actions={
          <div className="flex flex-wrap gap-2">
            <ExportLink dataset="users" />
            <button
              type="button"
              className={buttonClass.secondary}
              onClick={() => setImporting(true)}
            >
              <FileSpreadsheet className="size-4" aria-hidden="true" /> Impor Excel
            </button>
            <button
              type="button"
              className={buttonClass.primary}
              onClick={() => setForm({ user: null })}
            >
              <UserPlus className="size-4" aria-hidden="true" /> Tambah pengguna
            </button>
          </div>
        }
      />

      {/* One filter bar: role (segmented with counts), search, status and region. */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5 rounded-2xl bg-white p-3 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07] *:min-w-0">
        <fieldset className="flex max-w-full min-w-0 gap-1 overflow-x-auto rounded-xl bg-krem/70 p-1 [scrollbar-width:none]">
          <legend className="sr-only">Peran</legend>
          {[
            { value: "", label: "Semua" },
            ...userRoles.map((r) => ({ value: r, label: ROLE_LABEL[r] ?? r })),
          ].map((t) => {
            const selected = get("role") === t.value;
            const n = t.value ? counts?.[t.value as UserRow["role"]] : allCount;
            return (
              <button
                key={t.value || "all"}
                type="button"
                onClick={() => set({ role: t.value })}
                aria-pressed={selected}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold whitespace-nowrap transition",
                  selected ? "bg-malam text-white shadow-sm" : "text-malam/75 hover:text-malam",
                )}
              >
                {t.label}
                {n != null && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-xs leading-none tabular-nums",
                      selected ? "bg-white/15" : "bg-malam/[0.07]",
                    )}
                  >
                    {nf.format(n)}
                  </span>
                )}
              </button>
            );
          })}
        </fieldset>
        <label className="relative block min-w-56 flex-1">
          <span className="sr-only">Cari pengguna</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-tinta/70"
            aria-hidden="true"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, email, ID Anggota, atau nomor HP"
            className={cn(inputClass, "py-2.5 pl-10 text-sm")}
          />
        </label>
        <div className="w-40">
          <Select
            aria-label="Status"
            value={get("status")}
            onChange={(e) => set({ status: e.target.value })}
          >
            <option value="">Semua status</option>
            <option value="active">Aktif</option>
            <option value="suspended">Nonaktif</option>
          </Select>
        </div>
        <div className="w-48">
          <Select
            aria-label="Wilayah"
            value={get("city")}
            onChange={(e) => set({ city: e.target.value })}
          >
            <option value="">Semua wilayah</option>
            {cities.data?.map((c) => (
              <option key={c.code} value={c.code}>
                {shortRegion(c.name)}
              </option>
            ))}
          </Select>
        </div>
        {active && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              set({ q: "", status: "", city: "", role: "" });
            }}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ondel hover:bg-ondel/5"
          >
            <X className="size-4" aria-hidden="true" /> Hapus filter
          </button>
        )}
      </div>

      {list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : !list.data ? (
        <TableSkeleton label="pengguna" cols={7} />
      ) : (
        <>
          <DataTable
            table={table}
            loading={list.isFetching}
            empty={active ? "Tidak ada pengguna yang cocok dengan filter." : "Belum ada pengguna."}
            rowClassName={(u) =>
              u.status === "suspended" ? "bg-malam/[0.015] [&_td]:text-tinta/65" : undefined
            }
          />
          {data && (
            <PagerBar
              page={data.page}
              loading={list.isFetching}
              pageSize={data.pageSize}
              total={data.total}
              noun="pengguna"
              onPageChange={(p) => set({ page: String(p) })}
              onPageSizeChange={(s) => set({ size: s === 10 ? "" : String(s) })}
            />
          )}
        </>
      )}

      {form && (
        <UserFormDialog
          key={form.user?.id ?? "new"}
          open
          user={form.user}
          isSelf={form.user?.id === me.id}
          onClose={() => setForm(null)}
          onSaved={(m) => {
            setForm(null);
            refresh(m);
          }}
        />
      )}
      {resetting && (
        <ResetPasswordDialog
          key={resetting.id}
          user={resetting}
          onClose={() => setResetting(null)}
          onSaved={(m) => {
            setResetting(null);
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
          resetTwoFactor.reset();
        }}
        onConfirm={() => runConfirm().catch(() => {})}
        pending={remove.isPending || update.isPending || resetTwoFactor.isPending}
        error={confirmError}
        danger={confirm?.kind === "remove" || confirm?.user.status === "active"}
        title={
          confirm?.kind === "twoFactor"
            ? "Matikan verifikasi dua langkah?"
            : confirm?.kind === "remove"
              ? "Hapus pengguna?"
              : confirm?.user.status === "active"
                ? "Nonaktifkan pengguna?"
                : "Aktifkan pengguna?"
        }
        description={
          confirm?.kind === "twoFactor"
            ? `Lakukan hanya bila ${confirm.user.name} kehilangan aplikasi autentikator dan kode cadangan, setelah identitasnya dipastikan. Ia bisa masuk dengan kata sandi saja lalu mengaktifkannya lagi.`
            : confirm?.kind === "remove"
              ? `${confirm.user.name} tidak bisa masuk lagi dan hilang dari daftar. Laporannya tetap tersimpan.`
              : confirm?.user.status === "active"
                ? `${confirm.user.name} langsung dikeluarkan dan tidak bisa masuk sampai diaktifkan kembali.`
                : `${confirm?.user.name} bisa masuk kembali.`
        }
        confirmLabel={
          confirm?.kind === "twoFactor"
            ? "Matikan"
            : confirm?.kind === "remove"
              ? "Hapus"
              : confirm?.user.status === "active"
                ? "Nonaktifkan"
                : "Aktifkan"
        }
      />
      {importing && <ImportUsersDialog onClose={() => setImporting(false)} onDone={refresh} />}
      <Toast message={toast.message} />
    </>
  );
}
