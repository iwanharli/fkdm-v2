"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ExternalLink,
  Hash,
  MessageSquareOff,
  MessagesSquare,
  Search,
  Settings,
  ShieldCheck,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { StatTile } from "@/components/admin/stat-tile";
import { splitRoomName } from "@/components/chat/chat-view";
import { RoomTile } from "@/components/chat/chat-widget";
import { ListSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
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
  const { name, code } = splitRoomName(room.name);
  return (
    <Card
      icon={UsersRound}
      title={name}
      subtitle={
        list.data ? `${nf.format(list.data.length)} anggota · ${code ?? ""}` : "Memuat anggota…"
      }
      busy={list.isFetching}
      flush
      action={
        <button
          type="button"
          onClick={onClose}
          className="flex size-8 items-center justify-center rounded-lg text-tinta/60 hover:bg-white hover:text-malam"
          aria-label="Tutup daftar anggota"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      }
      className="xl:sticky xl:top-[calc(var(--topbar-h,0px)+1.5rem)]"
    >
      <div className="p-3">
        <label htmlFor="member-search" className="sr-only">
          Cari anggota
        </label>
        <div className="flex h-10 items-center gap-2 rounded-xl bg-krem px-3">
          <Search className="size-4 text-tinta/55" aria-hidden="true" />
          <input
            id="member-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama atau wilayah"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-tinta/50"
          />
        </div>
      </div>
      <ul className="scroll-quiet max-h-[60vh] overflow-y-auto px-2 pb-3">
        {list.isPending ? (
          <li className="flex justify-center p-6">
            <Spinner className="size-5 text-malam/40" />
          </li>
        ) : list.isError ? (
          <li className="p-4 text-center text-sm text-tinta/60">Anggota tidak bisa dimuat.</li>
        ) : (
          shown.map((m) => (
            <li
              key={m.id}
              className="flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-krem/60"
            >
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-krem-2 text-xs font-extrabold text-malam"
              >
                {m.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("")
                  .toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-malam">
                  {m.name}
                  {m.admin && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emas/20 px-1.5 py-px text-[10px] font-bold text-[#8a5a00]">
                      <ShieldCheck className="size-3" aria-hidden="true" /> Admin
                    </span>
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
    </Card>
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
  const empty = data?.rooms.filter((r) => r.members <= 1).length;
  const most = Math.max(1, ...(data?.rooms ?? []).map((r) => r.members));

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
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              index={0}
              label="Ruang wilayah"
              icon={MessagesSquare}
              tone="blue"
              value={data?.rooms.length}
              note="Provinsi sampai kelurahan"
            />
            <StatTile
              index={1}
              label="Akun chat aktif"
              icon={Users}
              tone="green"
              value={data?.accounts ?? undefined}
              text={data && data.accounts === null ? "-" : undefined}
              note="Pelapor dan petugas yang pernah membuka chat"
            />
            <StatTile
              index={2}
              label="Ruang tanpa anggota"
              icon={MessageSquareOff}
              tone="amber"
              value={empty}
              note="Hanya berisi admin"
            />
            <StatTile
              index={3}
              label="Ruang lain"
              icon={Hash}
              tone="slate"
              value={data?.otherRooms}
              note="Bukan ruang wilayah"
            />
          </div>

          <div
            className={cn("grid items-start gap-6", open && "xl:grid-cols-[minmax(0,1fr)_24rem]")}
          >
            <Card
              icon={MessagesSquare}
              title="Ruang wilayah"
              subtitle={
                data
                  ? `${nf.format(shown.length)} dari ${nf.format(data.rooms.length)} ruang`
                  : "Memuat ruang…"
              }
              busy={rooms.isFetching}
              flush
            >
              <div className="flex flex-wrap items-center gap-2 border-b border-malam/[0.06] p-3">
                <div className="flex flex-wrap gap-1 rounded-xl bg-krem/70 p-1">
                  {[{ len: null, label: "Semua" }, ...LEVELS].map((l) => (
                    <button
                      key={l.label}
                      type="button"
                      onClick={() => setLevel(l.len)}
                      aria-pressed={level === l.len}
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-xs font-bold transition",
                        level === l.len
                          ? "bg-malam text-white shadow-sm"
                          : "text-tinta/70 hover:text-malam",
                      )}
                    >
                      {l.label}
                      {l.len !== null && data && (
                        <span className="ml-1 opacity-60">
                          {data.rooms.filter((r) => r.code.length === l.len).length}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                <label htmlFor="room-search" className="sr-only">
                  Cari ruang
                </label>
                <div className="ml-auto flex h-10 min-w-60 items-center gap-2 rounded-xl bg-krem px-3">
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
              {!data ? (
                <ListSkeleton label="ruang chat" count={8} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs font-bold text-tinta/65">
                      <tr className="border-b border-malam/[0.06]">
                        <th className="px-5 py-3">Ruang</th>
                        <th className="px-5 py-3">Tingkat</th>
                        <th className="px-5 py-3">Anggota</th>
                        <th className="px-5 py-3">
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
                              "border-b border-malam/[0.05] transition last:border-0",
                              active ? "bg-emas/[0.1]" : "hover:bg-krem/50",
                            )}
                          >
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-3">
                                <RoomTile code={r.code} className="size-10 text-[12px]" />
                                <div className="min-w-0">
                                  <p className="truncate font-bold text-malam">{name}</p>
                                  <p className="text-xs text-tinta/55 tabular-nums">{r.code}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-3 text-tinta/75">
                              {LEVELS.find((l) => l.len === r.code.length)?.label}
                            </td>
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-2.5">
                                <span className="w-10 text-right font-bold text-malam tabular-nums">
                                  {nf.format(r.members)}
                                </span>
                                <span className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-krem sm:block">
                                  <span
                                    className="block h-full rounded-full bg-emas"
                                    style={{ width: `${(r.members / most) * 100}%` }}
                                  />
                                </span>
                              </div>
                            </td>
                            <td className="px-5 py-3">
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setOpen(active ? null : r)}
                                  aria-pressed={active}
                                  className={cn(
                                    "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ring-1 transition",
                                    active
                                      ? "bg-malam text-white ring-malam"
                                      : "text-malam ring-malam/10 hover:bg-krem",
                                  )}
                                >
                                  <UsersRound className="size-3.5" aria-hidden="true" /> Anggota
                                </button>
                                <a
                                  href={`${data.clientUrl}/#/room/${encodeURIComponent(r.id)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center rounded-xl px-2.5 py-1.5 text-tinta/60 ring-1 ring-malam/10 transition hover:bg-krem hover:text-malam"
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
                          <td colSpan={4} className="px-5 py-12 text-center text-sm text-tinta/60">
                            Tidak ada ruang yang cocok.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
            {open && <Members key={open.id} room={open} onClose={() => setOpen(null)} />}
          </div>
        </div>
      )}
    </>
  );
}
