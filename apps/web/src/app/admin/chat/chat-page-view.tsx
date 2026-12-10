"use client";

import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Search, Settings, ShieldCheck, Users, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { splitRoomName } from "@/components/chat/chat-view";
import { ListSkeleton } from "@/components/skeletons";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { nf } from "@/lib/format";
import { cn } from "@/lib/utils";

const LEVELS = [
  { len: 2, label: "Provinsi" },
  { len: 5, label: "Kota/Kab." },
  { len: 8, label: "Kecamatan" },
  { len: 13, label: "Kelurahan" },
];
const ROLE: Record<string, string> = {
  member: "Pelapor",
  viewer: "Pemantau",
  admin: "Admin",
  superadmin: "Superadmin",
};

function Members({ room, onClose }: { room: { id: string; name: string }; onClose: () => void }) {
  const list = useQuery(orpc.admin.chat.members.queryOptions({ input: { roomId: room.id } }));
  const [q, setQ] = useState("");
  const shown = (list.data ?? []).filter((m) =>
    `${m.name} ${m.region ?? ""}`.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <aside
      aria-label={`Anggota ${room.name}`}
      className="flex max-h-[70vh] flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-malam/[0.07] xl:sticky xl:top-[calc(var(--topbar-h,0px)+1.5rem)]"
    >
      <div className="flex items-start gap-2 border-b border-malam/[0.07] px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-extrabold text-malam">{splitRoomName(room.name).name}</h2>
          <p className="text-xs text-tinta/60">
            {list.data ? `${nf.format(list.data.length)} anggota` : "Memuat anggota…"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex size-8 items-center justify-center rounded-lg text-tinta/60 hover:bg-krem hover:text-malam"
          aria-label="Tutup daftar anggota"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="px-3 py-2">
        <label htmlFor="member-search" className="sr-only">
          Cari anggota
        </label>
        <input
          id="member-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari nama atau wilayah"
          className="h-9 w-full rounded-lg bg-krem px-3 text-sm outline-none placeholder:text-tinta/50"
        />
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {list.isPending ? (
          <li className="flex justify-center p-6">
            <Spinner className="size-5 text-malam/40" />
          </li>
        ) : list.isError ? (
          <li className="p-4 text-center text-sm text-tinta/60">Anggota tidak bisa dimuat.</li>
        ) : (
          shown.map((m) => (
            <li key={m.id} className="flex items-center gap-3 rounded-xl px-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-malam">
                  {m.name}
                  {m.admin && (
                    <ShieldCheck
                      className="size-3.5 shrink-0 text-[#1d6b4c]"
                      aria-label="Admin ruang"
                    />
                  )}
                </p>
                <p className="truncate text-xs text-tinta/60">
                  {[m.role ? ROLE[m.role] : "Bukan akun FKDM", m.region]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </li>
          ))
        )}
      </ul>
    </aside>
  );
}

/** Kelola Chat: the region rooms on the homeserver, their members, and where to configure it. */
export function ChatPageView() {
  const rooms = useQuery(orpc.admin.chat.rooms.queryOptions());
  const [level, setLevel] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<{ id: string; name: string } | null>(null);

  const data = rooms.data;
  const shown = (data?.rooms ?? []).filter(
    (r) =>
      (level === null || r.code.length === level) &&
      `${r.name} ${r.code}`.toLowerCase().includes(q.toLowerCase()),
  );
  const empty = data?.rooms.filter((r) => r.members <= 1).length ?? 0;

  return (
    <>
      <PageHeader
        title="Kelola Chat"
        subtitle="Ruang diskusi wilayah di server chat dan anggotanya"
        actions={
          <Link
            href="/admin/settings/chat"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-bold text-malam ring-1 ring-malam/10 hover:bg-krem"
          >
            <Settings className="size-4" aria-hidden="true" /> Pengaturan Chat Matrix
          </Link>
        }
      />
      {rooms.isError ? (
        <ErrorState error={rooms.error} onRetry={() => rooms.refetch()} />
      ) : !data ? (
        <div className="rounded-2xl bg-white ring-1 ring-malam/[0.07]">
          <ListSkeleton label="ruang chat" count={6} />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Ruang wilayah", value: nf.format(data.rooms.length) },
              {
                label: "Akun chat aktif",
                value: data.accounts === null ? "–" : nf.format(data.accounts),
              },
              {
                label: "Ruang tanpa anggota",
                value: nf.format(empty),
                hint: "Hanya berisi admin",
              },
              {
                label: "Ruang lain",
                value: nf.format(data.otherRooms),
                hint: "Bukan ruang wilayah",
              },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-2xl bg-white px-4 py-3.5 ring-1 ring-malam/[0.07]"
              >
                <p className="text-xs font-semibold text-tinta/65">{s.label}</p>
                <p className="mt-1 text-2xl font-extrabold text-malam tabular-nums">{s.value}</p>
                {s.hint && <p className="text-[11px] text-tinta/55">{s.hint}</p>}
              </div>
            ))}
          </div>

          <div
            className={cn("grid items-start gap-5", open && "xl:grid-cols-[minmax(0,1fr)_22rem]")}
          >
            <section className="overflow-hidden rounded-2xl bg-white ring-1 ring-malam/[0.07]">
              <div className="flex flex-wrap items-center gap-2 border-b border-malam/[0.07] p-3">
                <div className="flex flex-wrap gap-1.5">
                  {[{ len: null, label: "Semua" }, ...LEVELS].map((l) => (
                    <button
                      key={l.label}
                      type="button"
                      onClick={() => setLevel(l.len)}
                      aria-pressed={level === l.len}
                      className={cn(
                        "rounded-full px-3 py-1.5 text-xs font-bold transition",
                        level === l.len
                          ? "bg-malam text-white"
                          : "bg-krem text-tinta/75 hover:bg-krem-2",
                      )}
                    >
                      {l.label}
                      {l.len !== null && (
                        <span className="ml-1 opacity-70">
                          {data.rooms.filter((r) => r.code.length === l.len).length}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                <label htmlFor="room-search" className="sr-only">
                  Cari ruang
                </label>
                <div className="ml-auto flex h-9 min-w-56 items-center gap-2 rounded-xl bg-krem px-3">
                  <Search className="size-4 text-tinta/55" aria-hidden="true" />
                  <input
                    id="room-search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Cari nama atau kode wilayah"
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-tinta/50"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#eef1f7] text-left text-xs font-bold text-tinta/70">
                    <tr>
                      <th className="px-4 py-2.5">Ruang</th>
                      <th className="px-4 py-2.5">Tingkat</th>
                      <th className="px-4 py-2.5 text-right">Anggota</th>
                      <th className="px-4 py-2.5">
                        <span className="sr-only">Aksi</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => {
                      const { name } = splitRoomName(r.name);
                      const active = open?.id === r.id;
                      return (
                        <tr
                          key={r.id}
                          className={cn(
                            "border-t border-malam/[0.06]",
                            active ? "bg-emas/10" : "hover:bg-krem/50",
                          )}
                        >
                          <td className="px-4 py-2.5">
                            <p className="font-semibold text-malam">{name}</p>
                            <p className="text-xs text-tinta/55 tabular-nums">{r.code}</p>
                          </td>
                          <td className="px-4 py-2.5 text-tinta/75">
                            {LEVELS.find((l) => l.len === r.code.length)?.label}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                            {nf.format(r.members)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setOpen(active ? null : r)}
                                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-malam ring-1 ring-malam/10 hover:bg-krem"
                              >
                                <Users className="size-3.5" aria-hidden="true" /> Anggota
                              </button>
                              <a
                                href={`${data.clientUrl}/#/room/${encodeURIComponent(r.id)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-tinta/70 hover:bg-krem hover:text-malam"
                                title="Buka di aplikasi chat lengkap (moderasi lanjutan)"
                              >
                                <ExternalLink className="size-3.5" aria-hidden="true" />
                                <span className="sr-only">Buka {name} di aplikasi chat</span>
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {shown.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-4 py-10 text-center text-sm text-tinta/60">
                          Tidak ada ruang yang cocok.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
            {open && <Members key={open.id} room={open} onClose={() => setOpen(null)} />}
          </div>
        </div>
      )}
    </>
  );
}
