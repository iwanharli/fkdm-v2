"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  MessageSquareText,
  Minus,
  RotateCw,
  Search,
  Settings2,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Spinner } from "@/components/ui/form";
import { api, apiErrorMessage, orpc } from "@/lib/api";
import { cn } from "@/lib/utils";
import { avatarClass, ChatRoomView, initials, typingLine } from "./chat-room";
import { splitRoomName, useChatStatus } from "./chat-view";
import type { ChatRoom, MatrixChat } from "./matrix-client";
import { useChat } from "./use-chat";

// Pages where the floating button would get in the way: the full chat page itself, and the
// report form (its own buttons sit at the bottom on phones).
const HIDDEN = [/^\/chat(\/|$)/, /^\/reports\/new(\/|$)/];

/**
 * Other parts of the app open the panel with this event: the phone tab bar, and a report page
 * ("Diskusikan di chat", with `detail: { shareCode }` to share that report into a room).
 */
export const OPEN_CHAT_EVENT = "fkdm:open-chat";
/** A room to open once the panel mounts (/buka-chat/[room] from a notification; "*" = /chat). */
export const OPEN_ROOM_KEY = "fkdm-chat-open-room";

export const openChat = (shareCode?: string) =>
  window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT, { detail: { shareCode } }));

/** Picks the room to share a report into: only rooms covering its region that the user is in. */
function ShareDialog({
  code,
  onDone,
  onClose,
}: {
  code: string;
  onDone: (roomId: string) => void;
  onClose: () => void;
}) {
  const targets = useQuery(orpc.chat.shareTargets.queryOptions({ input: { code } }));
  const [sending, setSending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function share(roomId: string) {
    setSending(roomId);
    setError(null);
    try {
      await api.chat.shareReport({ code, roomId });
      onDone(roomId);
    } catch (e) {
      setError(apiErrorMessage(e, "Laporan gagal dibagikan."));
      setSending(null);
    }
  }
  const data = targets.data;
  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-white motion-safe:animate-[chat-in_160ms_ease-out]">
      <div className="flex items-center gap-2 border-b border-malam/[0.07] px-4 py-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-extrabold text-malam">Diskusikan laporan {code}</h3>
          <p className="text-xs text-tinta/60">Pilih ruang wilayah untuk membagikannya</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex size-8 items-center justify-center rounded-lg text-tinta/60 hover:bg-krem hover:text-malam"
          aria-label="Batal"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {targets.isPending ? (
          <div className="flex justify-center p-6">
            <Spinner className="size-5 text-malam/40" />
          </div>
        ) : targets.isError ? (
          <p className="p-4 text-center text-sm text-tinta/65">Ruang tidak bisa dimuat.</p>
        ) : data?.refusal ? (
          <p className="m-4 rounded-xl bg-emas/15 px-4 py-3 text-sm text-malam">{data.refusal}</p>
        ) : !data?.rooms.length ? (
          <p className="p-4 text-center text-sm text-tinta/65">
            Anda belum tergabung di ruang wilayah laporan ini.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {data.rooms.map((r) => {
              const { name, code: roomCode } = splitRoomName(r.name);
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    disabled={!!sending}
                    onClick={() => share(r.id)}
                    className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left ring-1 ring-malam/[0.08] transition hover:bg-krem disabled:opacity-60"
                  >
                    <RoomTile code={roomCode} className="size-10 text-[12px]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-malam">{name}</span>
                      <span className="text-xs text-tinta/60">
                        {LEVEL[roomCode?.length ?? 0]} · {roomCode}
                      </span>
                    </span>
                    {sending === r.id && <Spinner className="size-4" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm font-semibold text-ondel">
            {error}
          </p>
        )}
        <p className="mt-4 text-xs leading-relaxed text-tinta/55">
          Anggota ruang melihat kode, kategori, judul, status, dan kelurahan laporan. Nama pelapor,
          uraian, foto, dan lokasi tidak ikut dibagikan.
        </p>
      </div>
    </div>
  );
}

// Region level from the code length: the tint of each room's tile.
// One look per region level, all in the navy-and-gold palette, readable in both themes:
// provinsi solid gold, kota navy with gold, kecamatan gold outline, kelurahan soft cream.
const TILE: Record<number, { style: string; label: string }> = {
  2: {
    style:
      "bg-[linear-gradient(135deg,#ffd77a,#f5b82e)] text-[#0b1736] shadow-[0_6px_14px_-8px_rgba(245,184,46,0.9)]",
    label: "PROV",
  },
  5: { style: "bg-malam text-emas", label: "KOTA" },
  8: { style: "bg-emas/15 text-malam ring-[1.5px] ring-inset ring-emas", label: "KEC" },
  13: { style: "bg-krem-2 text-malam ring-1 ring-inset ring-malam/10", label: "KEL" },
};
const LEVEL: Record<number, string> = {
  2: "Provinsi",
  5: "Kota/Kab.",
  8: "Kecamatan",
  13: "Kelurahan",
};

function lastLine(room: ChatRoom, userId: string | null) {
  const typing = typingLine(room);
  if (typing) return `${typing}…`;
  const m = room.messages.at(-1);
  if (!m) return "Belum ada pesan";
  const who = m.sender === userId ? "Anda" : (room.members[m.sender] ?? "").split(" ")[0];
  const what =
    m.kind === "image"
      ? "Foto"
      : m.kind === "audio"
        ? "Pesan suara"
        : m.kind === "deleted"
          ? "Pesan dihapus"
          : m.report
            ? `Laporan ${m.report.code}`
            : m.body;
  return who ? `${who}: ${what}` : what;
}

function when(ts: number) {
  if (!ts) return "";
  const d = new Date(ts);
  if (d.toDateString() === new Date().toDateString())
    return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  if (Date.now() - ts < 6 * 86_400_000) return d.toLocaleDateString("id-ID", { weekday: "short" });
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

export function RoomTile({ code, className }: { code: string | null; className?: string }) {
  const tile = TILE[code?.length ?? 0];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 flex-col items-center justify-center rounded-[14px] px-1 text-center leading-none font-extrabold",
        tile?.style ?? "bg-krem-2 text-malam",
        className,
      )}
    >
      {tile && (
        <span className="mb-0.5 text-[7.5px] tracking-[0.08em] opacity-70">{tile.label}</span>
      )}
      <span>{code ? (code.split(".").at(-1) ?? code) : "#"}</span>
    </span>
  );
}

function RoomList({
  rooms,
  activeId,
  userId,
  onPick,
}: {
  rooms: ChatRoom[];
  activeId: string | null;
  userId: string | null;
  onPick: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const shown = query
    ? rooms.filter((r) => r.name.toLowerCase().includes(query.toLowerCase()))
    : rooms;
  return (
    <>
      <div className="px-3 pt-3 pb-2">
        <label htmlFor="chat-room-search" className="sr-only">
          Cari ruang
        </label>
        <div className="flex h-10 items-center gap-2 rounded-xl bg-krem px-3 ring-1 ring-transparent transition focus-within:bg-white focus-within:ring-emas/60">
          <Search className="size-4 text-tinta/55" aria-hidden="true" />
          <input
            id="chat-room-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari ruang"
            className="min-w-0 flex-1 bg-transparent text-sm text-tinta outline-none placeholder:text-tinta/50"
          />
        </div>
      </div>
      <ul className="scroll-quiet min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
        {shown.map((r) => {
          const { name, code } = splitRoomName(r.name);
          const active = r.id === activeId;
          return (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => onPick(r.id)}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition",
                  active
                    ? "bg-emas/[0.12] shadow-[inset_3px_0_0_var(--color-emas)]"
                    : "hover:bg-krem/70",
                )}
              >
                <RoomTile code={code} className="size-11 text-[13px]" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-bold text-malam">{name}</span>
                    <span
                      className={cn(
                        "shrink-0 text-[11px]",
                        r.unread ? "font-bold text-[#8a5a00]" : "text-tinta/55",
                      )}
                    >
                      {when(r.lastTs)}
                    </span>
                  </span>
                  <span className="mt-0.5 flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "truncate text-[13px]",
                        r.typing.length
                          ? "font-semibold text-[#8a5a00]"
                          : r.unread
                            ? "font-semibold text-tinta"
                            : "text-tinta/65",
                      )}
                    >
                      {lastLine(r, userId)}
                    </span>
                    {r.unread > 0 && (
                      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-emas px-1.5 text-[11px] font-extrabold text-[#0b1736]">
                        {r.unread > 99 ? "99+" : r.unread}
                        <span className="sr-only"> pesan belum dibaca</span>
                      </span>
                    )}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        {shown.length === 0 && (
          <li className="p-6 text-center text-sm text-tinta/60">
            {query ? "Tidak ada ruang dengan nama itu." : "Anda belum tergabung di ruang wilayah."}
          </li>
        )}
      </ul>
    </>
  );
}

/** Everyone in the room, loaded when opened. */
function MembersPane({
  chat,
  room,
  onClose,
}: {
  chat: MatrixChat;
  room: ChatRoom;
  onClose: () => void;
}) {
  const [list, setList] = useState<{ id: string; name: string }[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  useEffect(() => {
    let live = true;
    setList(null);
    chat
      .joinedMembers(room.id)
      .then((l) => live && setList(l))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [chat, room.id]);
  const shown = list?.filter((m) => m.name.toLowerCase().includes(query.toLowerCase())) ?? [];
  return (
    <aside
      aria-label="Anggota ruang"
      className="absolute inset-y-0 right-0 z-30 flex w-full max-w-[300px] flex-col border-l border-malam/[0.07] bg-white shadow-[-12px_0_30px_-18px_rgba(11,23,54,0.4)] motion-safe:animate-[chat-in_160ms_ease-out]"
    >
      <div className="flex items-center gap-2 border-b border-malam/[0.07] px-4 py-3">
        <h3 className="flex-1 text-sm font-extrabold text-malam">
          Anggota{list ? ` (${list.length})` : ""}
        </h3>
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
        <label htmlFor="chat-member-search" className="sr-only">
          Cari anggota
        </label>
        <input
          id="chat-member-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari anggota"
          className="h-9 w-full rounded-lg bg-krem px-3 text-sm text-tinta outline-none placeholder:text-tinta/50"
        />
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {failed ? (
          <li className="p-4 text-center text-sm text-tinta/60">
            Daftar anggota tidak bisa dimuat.
          </li>
        ) : !list ? (
          <li className="flex justify-center p-6">
            <Spinner className="size-5 text-malam/40" />
          </li>
        ) : (
          shown.map((m) => (
            <li key={m.id} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold",
                  avatarClass(m.id),
                )}
              >
                {initials(m.name)}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm text-tinta">{m.name}</span>
            </li>
          ))
        )}
      </ul>
    </aside>
  );
}

/**
 * The floating chat: a round button at the bottom right. On a wide screen it opens a panel with
 * the region rooms on the left and the open room on the right; on a phone, one full screen at a
 * time (rooms, then the room).
 */
export function ChatWidget({ phoneButton = true }: { phoneButton?: boolean }) {
  const pathname = usePathname();
  const me = useQuery(orpc.me.queryOptions());
  const status = useChatStatus();
  const [open, setOpen] = useState(false);
  const [started, setStarted] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [showMembers, setShowMembers] = useState(false);
  const [shareCode, setShareCode] = useState<string | null>(null);
  const [wide, setWide] = useState(false);
  const { chat, state, error, retry, userId } = useChat(started);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const rooms = useMemo(
    () =>
      Object.values(state.rooms).sort(
        (a, b) => b.lastTs - a.lastTs || a.name.localeCompare(b.name),
      ),
    [state.rooms],
  );
  // Before the panel is first opened the badge comes from the API's count (when it has one).
  const unread = chat
    ? rooms.reduce((n, r) => n + r.unread, 0)
    : status.data?.counts
      ? status.data.unread
      : 0;
  const room = roomId ? state.rooms[roomId] : undefined;
  const staff = pathname.startsWith("/admin");

  // Two panes: a room is always open on the right (the most recent one to start with).
  useEffect(() => {
    if (wide && !room && rooms[0]) setRoomId(rooms[0].id);
  }, [wide, room, rooms]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: close the member list on a room change
  useEffect(() => setShowMembers(false), [roomId]);

  useEffect(() => {
    const openIt = (e: Event) => {
      setStarted(true);
      setOpen(true);
      const code = (e as CustomEvent<{ shareCode?: string } | null>).detail?.shareCode;
      if (code) setShareCode(code);
    };
    window.addEventListener(OPEN_CHAT_EVENT, openIt);
    const room = sessionStorage.getItem(OPEN_ROOM_KEY);
    if (room) {
      sessionStorage.removeItem(OPEN_ROOM_KEY);
      setStarted(true);
      setOpen(true);
      // "*": just open the panel (old /chat links); otherwise open that room.
      if (room !== "*") setRoomId(room);
    }
    return () => window.removeEventListener(OPEN_CHAT_EVENT, openIt);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // A full-screen photo on top closes by itself; the panel stays.
      if (document.querySelector('[aria-modal="true"]')) return;
      if (showMembers) setShowMembers(false);
      else setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, showMembers]);

  if (!status.data?.enabled || HIDDEN.some((r) => r.test(pathname))) return null;

  const windowButtons = (
    <>
      {me.data?.role === "superadmin" && (
        <Link
          href="/admin/chat"
          onClick={() => setOpen(false)}
          className="hidden size-9 items-center justify-center rounded-xl text-tinta/60 transition hover:bg-krem hover:text-malam md:flex"
          aria-label="Kelola chat"
          title="Kelola chat"
        >
          <Settings2 className="size-4" aria-hidden="true" />
        </Link>
      )}
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="flex size-9 items-center justify-center rounded-xl text-tinta/60 transition hover:bg-krem hover:text-malam"
        aria-label="Perkecil diskusi wilayah"
        title="Perkecil"
      >
        <Minus className="size-5" aria-hidden="true" />
      </button>
    </>
  );

  const listHeader = (
    <header className="flex h-[68px] shrink-0 items-center gap-2 border-b border-malam/[0.07] bg-white pr-2 pl-5">
      <div className="min-w-0 flex-1">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-malam">
          <span className="size-2 rounded-full bg-emas" aria-hidden="true" />
          Diskusi Wilayah
        </h2>
        <p className="truncate text-xs text-tinta/60">
          {chat
            ? `${rooms.length} ruang${unread ? `, ${unread} belum dibaca` : ""}`
            : "Ruang diskusi wilayah Anda"}
        </p>
      </div>
      {!wide && windowButtons}
    </header>
  );

  const roomHeader = room && (
    <header className="flex h-[68px] shrink-0 items-center gap-2.5 border-b border-malam/[0.07] bg-white pr-2 pl-2 md:pl-4">
      {!wide && (
        <button
          type="button"
          onClick={() => setRoomId(null)}
          className="flex size-10 items-center justify-center rounded-xl text-tinta/60 transition hover:bg-krem hover:text-malam"
          aria-label="Kembali ke daftar ruang"
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
      )}
      <RoomTile code={splitRoomName(room.name).code} className="size-10 text-[12px]" />
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-[15px] font-extrabold text-malam">
          {splitRoomName(room.name).name}
        </h2>
        <p className="truncate text-xs text-tinta/60">
          {typingLine(room) ? (
            <span className="font-semibold text-[#8a5a00]">{typingLine(room)}…</span>
          ) : (
            [
              LEVEL[splitRoomName(room.name).code?.length ?? 0],
              splitRoomName(room.name).code,
              room.memberCount ? `${room.memberCount} anggota` : null,
            ]
              .filter(Boolean)
              .join(" · ")
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setShowMembers((s) => !s)}
        aria-pressed={showMembers}
        className={cn(
          "flex size-9 items-center justify-center rounded-xl text-tinta/60 transition hover:bg-krem hover:text-malam",
          showMembers && "bg-emas/20 text-malam",
        )}
        aria-label="Anggota ruang"
        title="Anggota ruang"
      >
        <Users className="size-[18px]" aria-hidden="true" />
      </button>
      {wide && <span className="mx-1 h-6 w-px bg-malam/10" aria-hidden="true" />}
      {windowButtons}
    </header>
  );

  const body = error ? (
    <div className="m-auto max-w-64 p-6 text-center">
      <p className="text-sm text-tinta/75">{error}</p>
      <button
        type="button"
        onClick={retry}
        className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emas px-4 py-2 text-sm font-bold text-[#0b1736]"
      >
        <RotateCw className="size-4" aria-hidden="true" /> Coba lagi
      </button>
    </div>
  ) : !chat || state.status === "connecting" ? (
    <div className="flex-1 space-y-1 p-3" aria-busy="true">
      <p className="sr-only">Menyambungkan ke ruang wilayah…</p>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex items-center gap-3 rounded-2xl p-2.5">
          <span className="size-11 shrink-0 animate-pulse rounded-[13px] bg-krem-2" />
          <span className="flex-1 space-y-2">
            <span className="block h-3 w-2/3 animate-pulse rounded-full bg-krem-2" />
            <span className="block h-2.5 w-5/6 animate-pulse rounded-full bg-krem" />
          </span>
        </div>
      ))}
    </div>
  ) : null;

  return (
    <div className="print:hidden">
      {open && (
        <section
          aria-label="Diskusi wilayah"
          className="fixed inset-0 z-[60] flex overflow-hidden bg-white shadow-[0_28px_70px_-14px_rgba(11,23,54,0.4),0_4px_14px_rgba(11,23,54,0.08)] motion-safe:animate-[chat-in_180ms_ease-out] md:inset-auto md:right-6 md:bottom-24 md:h-[min(680px,calc(100dvh-8rem))] md:w-[min(960px,calc(100vw-3rem))] md:rounded-[26px] md:ring-1 md:ring-malam/[0.08]"
        >
          {shareCode && chat && state.status !== "connecting" && (
            <ShareDialog
              code={shareCode}
              onClose={() => setShareCode(null)}
              onDone={(id) => {
                setShareCode(null);
                setRoomId(id);
              }}
            />
          )}
          {/* Left: rooms (on a phone, shown until a room is picked). */}
          {(wide || !room) && (
            <div
              className={cn(
                "flex min-h-0 flex-col bg-white",
                wide ? "w-[320px] shrink-0 border-r border-malam/[0.07]" : "w-full",
              )}
            >
              {listHeader}
              {body ?? (
                <RoomList
                  rooms={rooms}
                  activeId={room?.id ?? null}
                  userId={userId}
                  onPick={setRoomId}
                />
              )}
            </div>
          )}

          {/* Right: the open room. */}
          {(wide || room) && (
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
              {state.status === "offline" && (
                <p className="flex items-center gap-2 bg-ondel/10 px-4 py-1.5 text-xs font-semibold text-ondel">
                  <WifiOff className="size-3.5" aria-hidden="true" /> Koneksi terputus, mencoba
                  lagi…
                </p>
              )}
              {room && chat && userId ? (
                <>
                  {roomHeader}
                  <ChatRoomView
                    chat={chat}
                    room={room}
                    userId={userId}
                    staff={staff}
                    canShareReports={me.data?.role !== "viewer"}
                  />
                  {showMembers && (
                    <MembersPane chat={chat} room={room} onClose={() => setShowMembers(false)} />
                  )}
                </>
              ) : (
                <>
                  <header className="flex h-[68px] shrink-0 items-center justify-end gap-1 border-b border-malam/[0.07] bg-white pr-2">
                    {windowButtons}
                  </header>
                  <div className="m-auto flex max-w-72 flex-col items-center gap-3 p-6 text-center">
                    <span className="flex size-16 items-center justify-center rounded-3xl bg-emas/20 text-[#0b1736]">
                      <MessageSquareText className="size-8" aria-hidden="true" />
                    </span>
                    <p className="text-sm font-semibold text-malam">
                      {body ? "Menyiapkan ruang diskusi…" : "Pilih ruang untuk mulai berdiskusi"}
                    </p>
                    <p className="text-xs text-tinta/60">
                      Ruang wilayah Anda: kelurahan, kecamatan, kota, dan provinsi.
                    </p>
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      )}

      <button
        type="button"
        onClick={() => {
          setStarted(true);
          setOpen((o) => !o);
        }}
        className={cn(
          "fixed right-4 bottom-4 z-[60] flex size-14 items-center justify-center rounded-[20px] bg-malam text-white shadow-[0_12px_28px_-6px_rgba(11,23,54,0.45)] transition hover:-translate-y-0.5 md:right-6 md:bottom-6 md:size-[60px]",
          (open || !phoneButton) && "max-md:hidden",
        )}
        aria-expanded={open}
        aria-label={
          open
            ? "Tutup diskusi wilayah"
            : `Buka diskusi wilayah${unread ? `, ${unread} pesan belum dibaca` : ""}`
        }
      >
        {open ? (
          <X className="size-6" aria-hidden="true" />
        ) : (
          <MessageSquareText className="size-[26px]" aria-hidden="true" />
        )}
        {unread > 0 && !open && (
          <span className="absolute -top-1.5 -right-1.5 flex h-[22px] min-w-[22px] items-center justify-center rounded-full border-2 border-white bg-emas px-1.5 text-[11px] font-extrabold text-[#0b1736]">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
    </div>
  );
}
