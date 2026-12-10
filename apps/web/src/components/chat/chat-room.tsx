"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowDown,
  Check,
  CheckCheck,
  Copy,
  Download,
  FileText,
  ImagePlus,
  Mic,
  Paperclip,
  Pencil,
  Plus,
  Reply,
  SendHorizontal,
  Smile,
  SmilePlus,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { Fragment, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { KawungPattern, KembangKelapa } from "@/components/landing/ornaments";
import { Skyline } from "@/components/landing/skyline";
import { Lightbox } from "@/components/report/lightbox";
import { Spinner } from "@/components/ui/form";
import { api, apiErrorMessage, orpc } from "@/lib/api";
import { cn } from "@/lib/utils";
import { splitRoomName } from "./chat-view";
import { EmojiPicker } from "./emoji-picker";
import {
  type ChatMessage,
  type ChatRoom,
  localpart,
  type MatrixChat,
  type Reactions,
  type SharedReport,
} from "./matrix-client";
import { ReportPicker, STATUS } from "./report-picker";
import { VoicePlayer, VoiceRecorder } from "./voice";

const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;

/** Message text with web links made clickable and "@Name" of known members highlighted. */
function RichText({ text, names, mine }: { text: string; names: string[]; mine: boolean }) {
  const mention = names.length
    ? new RegExp(
        `(@(?:${names
          .slice()
          .sort((a, b) => b.length - a.length)
          .map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
          .join("|")}))`,
        "g",
      )
    : null;
  const parts: ReactNode[] = [];
  for (const [i, chunk] of text.split(URL_RE).entries()) {
    if (i % 2 === 1) {
      parts.push(
        <a
          key={`u${i}`}
          href={chunk}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className={cn("break-all font-semibold underline", mine ? "text-emas" : "text-malam")}
        >
          {chunk}
        </a>,
      );
      continue;
    }
    if (!mention) {
      parts.push(<Fragment key={`t${i}`}>{chunk}</Fragment>);
      continue;
    }
    for (const [j, piece] of chunk.split(mention).entries())
      parts.push(
        j % 2 === 1 ? (
          <span
            key={`m${i}-${j}`}
            className={cn(
              "rounded px-0.5 font-bold",
              mine ? "bg-emas/25 text-emas" : "bg-emas/25 text-malam",
            )}
          >
            {piece}
          </span>
        ) : (
          <Fragment key={`t${i}-${j}`}>{piece}</Fragment>
        ),
      );
  }
  return <>{parts}</>;
}

const fileSize = (n?: number) =>
  !n
    ? ""
    : n < 1024 * 1024
      ? `${Math.max(1, Math.round(n / 1024))} KB`
      : `${(n / 1048576).toFixed(1)} MB`;

/**
 * A shared report, as the viewer may know it now: fetched from FKDM (the message only carries
 * the code), so status changes show and forged or hidden reports do not.
 */
function ReportCard({
  report,
  staff,
  mine,
}: {
  report: SharedReport;
  staff: boolean;
  mine: boolean;
}) {
  const card = useQuery({
    ...orpc.chat.reportCards.queryOptions({ input: { codes: [report.code] } }),
    staleTime: 60_000,
    select: (list) => list[0],
  });
  const box = cn(
    "flex w-64 max-w-full items-start gap-2.5 rounded-xl p-2.5 text-left",
    mine ? "bg-white text-tinta" : "bg-krem",
  );
  const icon = (
    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-emas/25 text-[#0b1736]">
      <FileText className="size-4" aria-hidden="true" />
    </span>
  );
  const c = card.data;
  if (c?.state !== "ok")
    return (
      <div className={box}>
        {icon}
        <span className="min-w-0 flex-1 text-xs text-tinta/65">
          {card.isPending ? (
            <Spinner className="size-4 text-malam/40" />
          ) : (
            <>
              <span className="block font-bold text-tinta/75">Laporan {report.code}</span>
              Laporan tidak tersedia.
            </>
          )}
        </span>
      </div>
    );
  const st = STATUS[c.status];
  const body = (
    <>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-tinta/60">{c.code}</span>
          {st && (
            <span className={cn("rounded-full px-1.5 py-px text-[10px] font-bold", st.className)}>
              {st.label}
            </span>
          )}
        </span>
        {c.category && (
          <span className="block truncate text-[11px] font-semibold text-tinta/70">
            {c.category}
          </span>
        )}
        <span className="line-clamp-2 text-sm font-bold text-malam">{c.title}</span>
        <span className="block truncate text-[11px] text-tinta/60">{c.region}</span>
        <span
          className={cn(
            "mt-1 block text-[11px] font-bold",
            c.canOpen
              ? "text-malam underline decoration-emas decoration-2 underline-offset-2"
              : "font-normal text-tinta/55",
          )}
        >
          {c.canOpen ? "Lihat detail laporan" : "Detail hanya untuk pelapor dan petugas"}
        </span>
      </span>
    </>
  );
  return c.canOpen ? (
    <Link
      href={staff ? `/admin/reports/${c.code}` : `/reports/${c.code}`}
      onClick={(e) => e.stopPropagation()}
      className={cn(box, "transition", mine ? "hover:bg-white/90" : "hover:bg-krem-2")}
    >
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

const QUICK = ["👍", "❤️", "🙏", "👏", "😂", "✅"];

const time = (ts: number) =>
  new Date(ts).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

function dayLabel(ts: number) {
  const d = new Date(ts);
  if (d.toDateString() === new Date().toDateString()) return "Hari ini";
  if (d.toDateString() === new Date(Date.now() - 86_400_000).toDateString()) return "Kemarin";
  return d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });
}

// Avatar tints, by person (the same person keeps the same tint everywhere).
const TINTS = ["bg-krem-2 text-malam"];
const NAME_INK = ["text-malam"];
export const tintOf = (id: string) =>
  [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length;
export const avatarClass = (id: string) => TINTS[tintOf(id)];
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

function ChatImage({
  chat,
  mxc,
  w,
  h,
  caption,
  name,
}: {
  chat: MatrixChat;
  mxc: string;
  w?: number;
  h?: number;
  /** Who sent it and when, shown under the full-size photo. */
  caption: string;
  name: string;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [full, setFull] = useState<string | null>(null);
  const [viewing, setViewing] = useState(false);
  useEffect(() => {
    let live = true;
    chat
      .mediaUrl(mxc)
      .then((u) => live && setSrc(u))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [chat, mxc]);
  const ratio = w && h ? Math.min(Math.max(h / w, 0.5), 1.4) : 0.66;

  function open() {
    setViewing(true);
    // The thumbnail shows at once; the full picture replaces it when it arrives.
    if (!full)
      chat
        .mediaUrl(mxc, false)
        .then(setFull)
        .catch(() => {});
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (src) open();
        }}
        className="block w-64 max-w-full cursor-zoom-in overflow-hidden rounded-xl bg-langit/60"
        style={{ aspectRatio: `1 / ${ratio}` }}
        aria-label="Lihat foto"
      >
        {src ? (
          // biome-ignore lint/performance/noImgElement: a blob URL from the homeserver, not a static asset
          <img src={src} alt="" className="size-full object-cover" />
        ) : failed ? (
          <span className="flex size-full items-center justify-center text-xs text-tinta/60">
            Foto tidak bisa dimuat
          </span>
        ) : (
          <span className="flex size-full items-center justify-center">
            <Spinner className="size-5 text-malam/40" />
          </span>
        )}
      </button>
      <Lightbox open={viewing} onClose={() => setViewing(false)} label="Foto di chat">
        {/* Clicks beside the photo fall through to the backdrop, which closes the viewer. */}
        <div className="pointer-events-none flex min-h-0 flex-1 items-center justify-center p-4 pt-16 sm:p-10 sm:pt-16">
          {/* biome-ignore lint/performance/noImgElement: a blob URL from the homeserver */}
          <img
            src={full ?? src ?? ""}
            alt={name}
            className="pointer-events-auto max-h-full max-w-full rounded-2xl object-contain shadow-2xl"
          />
        </div>
        <div className="flex items-center justify-between gap-3 px-5 pb-5 text-sm text-white/85 sm:px-10">
          <span className="truncate">{caption}</span>
          <button
            type="button"
            onClick={() => chat.download(mxc, name).catch(() => {})}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-emas px-4 py-2 text-sm font-bold text-[#0b1736] transition hover:bg-emas-2"
          >
            <Download className="size-4" aria-hidden="true" /> Unduh
          </button>
        </div>
      </Lightbox>
    </>
  );
}

function ReactionChips({
  reactions,
  userId,
  room,
  onToggle,
  mine,
}: {
  reactions: Reactions | undefined;
  userId: string;
  room: ChatRoom;
  onToggle: (key: string) => void;
  mine: boolean;
}) {
  const keys = Object.entries(reactions ?? {}).filter(([, list]) => list.length);
  if (!keys.length) return null;
  return (
    <div className={cn("mt-1 flex flex-wrap gap-1", mine ? "justify-end" : "pl-9")}>
      {keys.map(([key, list]) => {
        const me = list.some((r) => r.sender === userId);
        const names = list.map((r) => room.members[r.sender] ?? localpart(r.sender)).join(", ");
        return (
          <button
            key={key}
            type="button"
            onClick={() => onToggle(key)}
            title={names}
            aria-label={`${key} dari ${names}${me ? ". Klik untuk menarik reaksi Anda" : ""}`}
            aria-pressed={me}
            className={cn(
              "inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-bold ring-1 transition",
              me
                ? "bg-emas/20 text-malam ring-emas/60"
                : "bg-white text-tinta/80 ring-malam/10 hover:bg-krem",
            )}
          >
            <span aria-hidden="true">{key}</span>
            {list.length}
          </button>
        );
      })}
    </div>
  );
}

type Actions = {
  onReply: (m: ChatMessage) => void;
  onEdit: (m: ChatMessage) => void;
  onDelete: (m: ChatMessage) => void;
  onReact: (m: ChatMessage, key: string) => void;
  onRetry: (m: ChatMessage) => void;
};

function BarButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="flex size-8 items-center justify-center rounded-full text-tinta/70 transition hover:bg-krem hover:text-malam"
    >
      {children}
    </button>
  );
}

function Bubble({
  chat,
  room,
  msg,
  mine,
  first,
  userId,
  selected,
  onSelect,
  actions,
  staff,
  names,
}: {
  chat: MatrixChat;
  room: ChatRoom;
  msg: ChatMessage;
  mine: boolean;
  first: boolean;
  userId: string;
  selected: boolean;
  onSelect: (id: string | null) => void;
  actions: Actions;
  staff: boolean;
  names: string[];
}) {
  const [picking, setPicking] = useState(false);
  const [morePicker, setMorePicker] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const name = room.members[msg.sender] ?? localpart(msg.sender);
  const quoted = msg.replyTo ? room.messages.find((m) => m.id === msg.replyTo) : null;
  const tint = tintOf(msg.sender);
  const live = !msg.pending && !msg.failed && msg.kind !== "deleted";

  useEffect(() => {
    if (!selected) {
      setPicking(false);
      setConfirming(false);
    }
  }, [selected]);

  return (
    <div className="group relative">
      {live && (
        <div
          className={cn(
            "absolute -top-4 z-20 flex items-center gap-0.5 rounded-full bg-white p-0.5 shadow-[0_4px_14px_rgba(11,23,54,0.14)] ring-1 ring-malam/[0.08] transition",
            mine ? "right-1" : "left-10",
            selected
              ? "opacity-100"
              : "pointer-events-none opacity-0 focus-within:pointer-events-auto focus-within:opacity-100 sm:group-hover:pointer-events-auto sm:group-hover:opacity-100",
          )}
        >
          {confirming ? (
            <>
              <span className="px-2 text-xs font-semibold text-tinta/80">Hapus pesan?</span>
              <button
                type="button"
                onClick={() => {
                  actions.onDelete(msg);
                  onSelect(null);
                }}
                className="rounded-full bg-ondel px-2.5 py-1 text-xs font-bold text-white"
              >
                Hapus
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-full px-2 py-1 text-xs font-semibold text-tinta/70 hover:bg-krem"
              >
                Batal
              </button>
            </>
          ) : picking ? (
            <>
              {QUICK.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    actions.onReact(msg, key);
                    setPicking(false);
                    onSelect(null);
                  }}
                  className="flex size-8 items-center justify-center rounded-full text-base transition hover:scale-110 hover:bg-krem"
                  aria-label={`Beri reaksi ${key}`}
                >
                  {key}
                </button>
              ))}
              <BarButton label="Emoji lain" onClick={() => setMorePicker(true)}>
                <Plus className="size-4" aria-hidden="true" />
              </BarButton>
              {morePicker && (
                <EmojiPicker
                  className={cn("absolute top-10", mine ? "right-0" : "left-0")}
                  onClose={() => setMorePicker(false)}
                  onPick={(key) => {
                    actions.onReact(msg, key);
                    setMorePicker(false);
                    setPicking(false);
                    onSelect(null);
                  }}
                />
              )}
            </>
          ) : (
            <>
              <BarButton
                label="Beri reaksi"
                onClick={() => {
                  setPicking(true);
                  onSelect(msg.id);
                }}
              >
                <SmilePlus className="size-4" aria-hidden="true" />
              </BarButton>
              <BarButton
                label="Balas"
                onClick={() => {
                  actions.onReply(msg);
                  onSelect(null);
                }}
              >
                <Reply className="size-4" aria-hidden="true" />
              </BarButton>
              {msg.kind === "text" && (
                <BarButton
                  label="Salin teks"
                  onClick={() => {
                    navigator.clipboard?.writeText(msg.body).catch(() => {});
                    onSelect(null);
                  }}
                >
                  <Copy className="size-4" aria-hidden="true" />
                </BarButton>
              )}
              {mine && msg.kind === "text" && !msg.report && (
                <BarButton
                  label="Ubah"
                  onClick={() => {
                    actions.onEdit(msg);
                    onSelect(null);
                  }}
                >
                  <Pencil className="size-4" aria-hidden="true" />
                </BarButton>
              )}
              {mine && (
                <BarButton
                  label="Hapus"
                  onClick={() => {
                    setConfirming(true);
                    onSelect(msg.id);
                  }}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </BarButton>
              )}
            </>
          )}
        </div>
      )}
      <div className={cn("flex items-end gap-2", mine ? "justify-end" : "justify-start")}>
        {!mine && (
          <span
            aria-hidden="true"
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold",
              first ? TINTS[tint] : "invisible",
            )}
          >
            {initials(name)}
          </span>
        )}
        {/* Tapping a message (phones) shows its actions; hover does it with a mouse, Tab with a keyboard. */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: the actions have their own buttons */}
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: keyboard users reach the action buttons by Tab */}
        <div
          onClick={() => live && onSelect(selected ? null : msg.id)}
          className={cn(
            "max-w-[78%] px-3.5 py-2 text-sm leading-relaxed shadow-[0_1px_2px_rgba(11,23,54,0.06)]",
            mine
              ? "rounded-2xl rounded-br-md bg-malam text-white"
              : "rounded-2xl rounded-bl-md bg-white text-tinta",
            msg.kind === "image" && "p-1.5",
            selected && "ring-2 ring-emas/70",
          )}
        >
          {!mine && first && (
            <p
              className={cn(
                "text-xs font-extrabold",
                NAME_INK[tint],
                msg.kind === "image" && "px-1.5 pt-0.5 pb-1",
              )}
            >
              {name}
            </p>
          )}
          {msg.replyTo && (
            <div
              className={cn(
                "mb-1.5 rounded-lg border-l-[3px] px-2 py-1 text-xs",
                mine
                  ? "border-emas bg-white/10 text-white/80"
                  : "border-malam/30 bg-krem text-tinta/75",
                msg.kind === "image" && "mx-1",
              )}
            >
              <p className={cn("font-bold", mine ? "text-emas" : "text-malam")}>
                {quoted ? (room.members[quoted.sender] ?? localpart(quoted.sender)) : "Pesan"}
              </p>
              <p className="line-clamp-2 break-words">
                {quoted
                  ? quoted.kind === "image"
                    ? "Foto"
                    : quoted.kind === "audio"
                      ? "Pesan suara"
                      : quoted.kind === "deleted"
                        ? "Pesan dihapus"
                        : quoted.body
                  : "Pesan sebelumnya"}
              </p>
            </div>
          )}
          {msg.kind === "image" && msg.image ? (
            <ChatImage
              chat={chat}
              mxc={msg.image.mxc}
              w={msg.image.w}
              h={msg.image.h}
              name={msg.body || "foto"}
              caption={`${mine ? "Anda" : name} · ${dayLabel(msg.ts)}, ${time(msg.ts)}`}
            />
          ) : msg.kind === "audio" && msg.audio ? (
            <VoicePlayer
              chat={chat}
              mxc={msg.audio.mxc}
              duration={msg.audio.duration}
              waveform={msg.audio.waveform}
              mine={mine}
            />
          ) : msg.kind === "deleted" ? (
            <p className="italic opacity-70">Pesan dihapus</p>
          ) : msg.kind === "file" ? (
            msg.file ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  chat.download(msg.file?.mxc ?? "", msg.body).catch(() => {});
                }}
                className={cn(
                  "flex w-60 max-w-full items-center gap-2.5 rounded-xl p-2 text-left transition",
                  mine ? "bg-white/10 hover:bg-white/15" : "bg-krem hover:bg-krem-2",
                )}
              >
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-lg",
                    mine ? "bg-emas text-[#0b1736]" : "bg-white text-malam",
                  )}
                >
                  <FileText className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{msg.body}</span>
                  <span className={cn("text-[11px]", mine ? "text-white/65" : "text-tinta/60")}>
                    {[fileSize(msg.file.size), "Unduh"].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <Download className="size-4 shrink-0 opacity-70" aria-hidden="true" />
              </button>
            ) : (
              <p className="break-words">Lampiran: {msg.body}</p>
            )
          ) : msg.report ? (
            <ReportCard report={msg.report} staff={staff} mine={mine} />
          ) : (
            <p className="break-words whitespace-pre-wrap">
              <RichText text={msg.body} names={names} mine={mine} />
            </p>
          )}
          <p
            className={cn(
              "mt-0.5 flex items-center justify-end gap-1 text-[10px]",
              mine ? "text-white/65" : "text-tinta/55",
              msg.kind === "image" && "px-1.5",
            )}
          >
            {msg.edited && "diubah · "}
            {time(msg.ts)}
            {mine &&
              (msg.failed ? (
                <AlertCircle className="size-3 text-ondel" aria-label="Gagal terkirim" />
              ) : msg.pending ? (
                <Check className="size-3" aria-label="Mengirim" />
              ) : (
                <CheckCheck className="size-3" aria-label="Terkirim" />
              ))}
          </p>
        </div>
      </div>
      {msg.failed && (
        <p className="mt-1 text-right text-xs text-ondel">
          Gagal terkirim.{" "}
          {msg.kind === "text" && (
            <button
              type="button"
              onClick={() => actions.onRetry(msg)}
              className="font-bold underline"
            >
              Kirim ulang
            </button>
          )}
        </p>
      )}
      <ReactionChips
        reactions={room.reactions[msg.id]}
        userId={userId}
        room={room}
        mine={mine}
        onToggle={(key) => actions.onReact(msg, key)}
      />
    </div>
  );
}

/** "Riyanto sedang mengetik", for the room header and the bottom of the messages. */
export function typingLine(room: ChatRoom) {
  const names = room.typing.map((id) => (room.members[id] ?? localpart(id)).split(" ")[0]);
  if (!names.length) return null;
  if (names.length === 1) return `${names[0]} sedang mengetik`;
  if (names.length === 2) return `${names[0]} dan ${names[1]} sedang mengetik`;
  return `${names.length} orang sedang mengetik`;
}

/** One room: messages (older ones on demand), actions on each, and the box to write. */
export function ChatRoomView({
  chat,
  room,
  userId,
  staff = false,
  canShareReports = true,
}: {
  chat: MatrixChat;
  room: ChatRoom;
  userId: string;
  staff?: boolean;
  /** Pemantau only read: no sharing reports. */
  canShareReports?: boolean;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const [showLatest, setShowLatest] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sendingImage, setSendingImage] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [everyone, setEveryone] = useState<{ id: string; name: string }[] | null>(null);
  const [mention, setMention] = useState<{ start: number; query: string } | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [recording, setRecording] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const names = Object.values(room.members);
  const roomCode = splitRoomName(room.name).code;

  const toBottom = (smooth = false) => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    atBottom.current = true;
    setShowLatest(false);
  };

  // New messages: follow them when at the bottom (and read them), else offer a jump down.
  // biome-ignore lint/correctness/useExhaustiveDependencies: follow the message count
  useLayoutEffect(() => {
    if (atBottom.current) {
      toBottom();
      if (document.visibilityState === "visible") chat.markRead(room.id);
    } else setShowLatest(true);
  }, [room.messages.length]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: start fresh in each room
  useEffect(() => {
    setReplyTo(null);
    setEditing(null);
    setSelected(null);
    setText("");
    setError(null);
    setEveryone(null);
    setMention(null);
    setReportOpen(false);
    toBottom();
    chat.markRead(room.id);
    // A quiet room shows little from the first sync: fetch a little history right away.
    void (async () => {
      for (let i = 0; i < 3; i++) {
        const r = chat.getState().rooms[room.id];
        if (!r?.prevBatch || r.messages.length >= 15) break;
        if (!(await chat.loadOlder(room.id).catch(() => false))) break;
      }
      toBottom();
    })();
    if (window.matchMedia("(pointer: fine)").matches) box.current?.focus({ preventScroll: true });
    return () => chat.setTyping(room.id, false);
  }, [room.id]);

  function resize(el: HTMLTextAreaElement | null) {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }

  async function older() {
    const el = scroller.current;
    if (!el || loadingOlder) return;
    const before = el.scrollHeight;
    setLoadingOlder(true);
    await chat.loadOlder(room.id).catch(() => {});
    setLoadingOlder(false);
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight - before;
    });
  }

  function send() {
    const body = text.trim();
    if (!body) return;
    if (editing) {
      if (body !== editing.body)
        chat.editText(room.id, editing.id, body).catch(() => setError("Pesan gagal diubah."));
      setEditing(null);
    } else {
      atBottom.current = true;
      const people = everyone ?? Object.entries(room.members).map(([id, name]) => ({ id, name }));
      const mentions = people.filter((p) => body.includes(`@${p.name}`)).map((p) => p.id);
      chat.sendText(room.id, body, replyTo?.id, { mentions });
      setReplyTo(null);
    }
    setMention(null);
    setText("");
    requestAnimationFrame(() => resize(box.current));
  }

  async function sendImage(file: File | undefined) {
    if (!file) return;
    setError(null);
    setSendingImage(true);
    atBottom.current = true;
    try {
      await chat.sendFile(room.id, file, replyTo?.id);
      setReplyTo(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSendingImage(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function insert(piece: string, from?: number, to?: number) {
    const el = box.current;
    const start = from ?? el?.selectionStart ?? text.length;
    const end = to ?? el?.selectionEnd ?? text.length;
    const next = text.slice(0, start) + piece + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.selectionStart = el.selectionEnd = start + piece.length;
      resize(el);
    });
  }

  // "@abc" right before the caret: suggest members whose name matches.
  function detectMention(value: string, caret: number) {
    const m = /(^|\s)@([^\s@]{0,30})$/.exec(value.slice(0, caret));
    if (!m) return setMention(null);
    setMention({ start: caret - (m[2]?.length ?? 0) - 1, query: m[2] ?? "" });
    setMentionIndex(0);
    if (!everyone)
      chat
        .joinedMembers(room.id)
        .then(setEveryone)
        .catch(() => {});
  }
  const pool = everyone ?? Object.entries(room.members).map(([id, name]) => ({ id, name }));
  const suggestions = mention
    ? pool
        .filter(
          (p) => p.id !== userId && p.name.toLowerCase().includes(mention.query.toLowerCase()),
        )
        .slice(0, 6)
    : [];
  function pickMention(p: { id: string; name: string }) {
    if (!mention) return;
    const caret = box.current?.selectionStart ?? text.length;
    insert(`@${p.name} `, mention.start, caret);
    setMention(null);
  }

  async function shareReport(code: string) {
    setReportOpen(false);
    setError(null);
    atBottom.current = true;
    try {
      await api.chat.shareReport({ code, roomId: room.id });
    } catch (e) {
      setError(apiErrorMessage(e, "Laporan gagal dibagikan."));
    }
  }

  const actions: Actions = {
    onReply: (m) => {
      setEditing(null);
      setReplyTo(m);
      box.current?.focus();
    },
    onEdit: (m) => {
      setReplyTo(null);
      setEditing(m);
      setText(m.body);
      requestAnimationFrame(() => {
        resize(box.current);
        box.current?.focus();
      });
    },
    onDelete: (m) => chat.remove(room.id, m.id).catch(() => setError("Pesan gagal dihapus.")),
    onReact: (m, key) => chat.react(room.id, m.id, key).catch(() => setError("Reaksi gagal.")),
    onRetry: (m) => chat.retry(room.id, m),
  };

  const items: ({ day: string } | { msg: ChatMessage; first: boolean })[] = [];
  let lastDay = "";
  let prev: ChatMessage | null = null;
  for (const msg of room.messages) {
    const day = dayLabel(msg.ts);
    if (day !== lastDay) {
      items.push({ day });
      lastDay = day;
      prev = null;
    }
    const first = !prev || prev.sender !== msg.sender || msg.ts - prev.ts > 5 * 60_000;
    items.push({ msg, first });
    prev = msg;
  }
  const typing = typingLine(room);
  const target = editing ?? replyTo;

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: dropping a photo anywhere on the room
    <div
      className="relative flex min-h-0 flex-1 flex-col"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        sendImage(e.dataTransfer.files[0]);
      }}
    >
      {reportOpen && (
        <ReportPicker
          staff={staff}
          regionCode={roomCode}
          onPick={(r) => shareReport(r.code)}
          onClose={() => setReportOpen(false)}
        />
      )}
      {dragging && (
        <div className="pointer-events-none absolute inset-2 z-20 flex items-center justify-center rounded-2xl border-2 border-dashed border-emas bg-white/85 text-sm font-bold text-malam">
          Lepaskan untuk mengirim
        </div>
      )}
      {/* Messages over a faint Jakarta backdrop (kawung, the skyline with Monas, kembang kelapa):
          it stays put while the messages scroll. */}
      <div className="relative isolate flex min-h-0 flex-1 flex-col bg-krem/70">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <KawungPattern id="chat-kawung" className="text-emas opacity-[0.09]" />
          <KembangKelapa className="absolute -top-20 -right-20 size-56 opacity-[0.07]" />
          <Skyline
            id="chat-city"
            day
            className="absolute inset-x-0 bottom-0 h-36 w-full opacity-[0.13]"
          />
        </div>
        <div
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
            if (atBottom.current) {
              setShowLatest(false);
              chat.markRead(room.id);
            }
          }}
          className="scroll-quiet flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain px-3 pt-5 pb-3 sm:px-6"
        >
          {room.prevBatch ? (
            <button
              type="button"
              onClick={older}
              disabled={loadingOlder}
              className="mx-auto mb-2 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-malam ring-1 ring-malam/10 hover:bg-krem-2"
            >
              {loadingOlder && <Spinner className="size-3.5" />}
              Muat pesan sebelumnya
            </button>
          ) : (
            room.messages.length > 0 && (
              <p className="mx-auto mb-2 text-center text-xs text-tinta/55">
                Awal percakapan ruang ini
              </p>
            )
          )}
          {room.messages.length === 0 && !room.prevBatch && (
            <p className="m-auto max-w-60 text-center text-sm text-tinta/60">
              Belum ada pesan. Sapa anggota wilayah Anda.
            </p>
          )}
          {items.map((it) =>
            "day" in it ? (
              <p
                key={`d-${it.day}`}
                className="mx-auto my-3 rounded-full bg-white/80 px-3 py-1 text-[11px] font-bold text-tinta/60 ring-1 ring-malam/[0.06]"
              >
                {it.day}
              </p>
            ) : (
              <div key={it.msg.txn ?? it.msg.id} className={cn(it.first && "mt-3")}>
                <Bubble
                  chat={chat}
                  room={room}
                  msg={it.msg}
                  mine={it.msg.sender === userId}
                  first={it.first}
                  userId={userId}
                  selected={selected === it.msg.id}
                  onSelect={setSelected}
                  actions={actions}
                  staff={staff}
                  names={names}
                />
              </div>
            ),
          )}
          {typing && (
            <div className="mt-2 flex items-center gap-2 text-xs text-tinta/60">
              <span className="flex gap-0.5 rounded-full bg-white px-2.5 py-2" aria-hidden="true">
                <span className="size-1.5 animate-bounce rounded-full bg-tinta/40" />
                <span className="size-1.5 animate-bounce rounded-full bg-tinta/40 [animation-delay:120ms]" />
                <span className="size-1.5 animate-bounce rounded-full bg-tinta/40 [animation-delay:240ms]" />
              </span>
              {typing}
            </div>
          )}
        </div>
      </div>
      {showLatest && (
        <button
          type="button"
          onClick={() => {
            toBottom(true);
            chat.markRead(room.id);
          }}
          className="absolute right-4 bottom-24 z-10 inline-flex items-center gap-1.5 rounded-full bg-emas px-3.5 py-2 text-xs font-bold text-[#0b1736] shadow-lg"
        >
          <ArrowDown className="size-3.5" aria-hidden="true" /> Pesan baru
        </button>
      )}

      <div className="border-t border-malam/[0.07] bg-white px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4">
        {target && (
          <div className="mb-2 flex items-start gap-2 rounded-xl bg-krem px-3 py-2 text-xs">
            {editing ? (
              <Pencil className="mt-0.5 size-3.5 shrink-0 text-malam" aria-hidden="true" />
            ) : (
              <Reply className="mt-0.5 size-3.5 shrink-0 text-malam" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-bold text-malam">
                {editing
                  ? "Mengubah pesan"
                  : `Membalas ${room.members[target.sender] ?? localpart(target.sender)}`}
              </p>
              <p className="truncate text-tinta/70">
                {target.kind === "image"
                  ? "Foto"
                  : target.kind === "audio"
                    ? "Pesan suara"
                    : target.body}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (editing) setText("");
                setEditing(null);
                setReplyTo(null);
              }}
              className="rounded-md p-0.5 text-tinta/60 hover:text-malam"
              aria-label={editing ? "Batal mengubah" : "Batal membalas"}
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="mb-2 text-xs font-semibold text-ondel">
            {error}
          </p>
        )}
        {recording ? (
          <div className="flex items-end gap-2">
            <VoiceRecorder
              onCancel={(problem) => {
                setRecording(false);
                if (problem) setError(problem);
              }}
              onSend={(blob, duration, waveform) => {
                setRecording(false);
                atBottom.current = true;
                chat
                  .sendVoice(room.id, blob, duration, waveform)
                  .catch((e) => setError((e as Error).message));
              }}
            />
          </div>
        ) : (
          <div className="flex items-end gap-2">
            <input
              ref={fileInput}
              type="file"
              className="hidden"
              onChange={(e) => sendImage(e.target.files?.[0])}
            />
            <div className="relative">
              <button
                type="button"
                onClick={() => setAttachOpen((o) => !o)}
                disabled={sendingImage || !!editing}
                aria-expanded={attachOpen}
                className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-krem text-malam hover:bg-krem-2 disabled:opacity-50"
                aria-label="Lampirkan"
                title="Lampirkan foto, berkas, atau laporan"
              >
                {sendingImage ? (
                  <Spinner className="size-4" />
                ) : (
                  <Paperclip className="size-5" aria-hidden="true" />
                )}
              </button>
              {attachOpen && (
                <div className="absolute bottom-13 left-0 z-40 w-56 rounded-2xl bg-white p-1.5 shadow-[0_16px_40px_-10px_rgba(11,23,54,0.35)] ring-1 ring-malam/[0.08]">
                  {[
                    {
                      label: "Foto",
                      hint: "JPG, PNG, sampai 10 MB",
                      icon: ImagePlus,
                      run: () => {
                        if (fileInput.current) fileInput.current.accept = "image/*";
                        fileInput.current?.click();
                      },
                    },
                    {
                      label: "Berkas",
                      hint: "PDF, dokumen, sampai 20 MB",
                      icon: Paperclip,
                      run: () => {
                        if (fileInput.current) fileInput.current.accept = "";
                        fileInput.current?.click();
                      },
                    },
                    ...(canShareReports && roomCode
                      ? [
                          {
                            label: "Laporan",
                            hint: "Laporan di wilayah ruang ini",
                            icon: FileText,
                            run: () => setReportOpen(true),
                          },
                        ]
                      : []),
                  ].map((o) => (
                    <button
                      key={o.label}
                      type="button"
                      onClick={() => {
                        setAttachOpen(false);
                        o.run();
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-krem"
                    >
                      <span className="flex size-9 items-center justify-center rounded-lg bg-krem text-malam">
                        <o.icon className="size-4" aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block text-sm font-bold text-malam">{o.label}</span>
                        <span className="block text-[11px] text-tinta/60">{o.hint}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <label htmlFor={`chat-box-${room.id}`} className="sr-only">
              Tulis pesan
            </label>
            <div className="relative flex min-w-0 flex-1 items-end">
              {suggestions.length > 0 && (
                <ul
                  aria-label="Sebut anggota"
                  className="absolute bottom-13 left-0 z-40 w-64 overflow-hidden rounded-2xl bg-white p-1 shadow-[0_16px_40px_-10px_rgba(11,23,54,0.35)] ring-1 ring-malam/[0.08]"
                >
                  {suggestions.map((p, i) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          pickMention(p);
                        }}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm",
                          i === mentionIndex ? "bg-krem" : "hover:bg-krem/60",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold",
                            avatarClass(p.id),
                          )}
                        >
                          {initials(p.name)}
                        </span>
                        <span className="truncate text-tinta">{p.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <textarea
                id={`chat-box-${room.id}`}
                ref={box}
                rows={1}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  resize(e.target);
                  if (e.target.value && !editing) chat.setTyping(room.id, true);
                  detectMention(e.target.value, e.target.selectionStart);
                }}
                onBlur={() => chat.setTyping(room.id, false)}
                onPaste={(e) => {
                  const file = e.clipboardData.files[0];
                  if (file && !editing) {
                    e.preventDefault();
                    sendImage(file);
                  }
                }}
                onKeyDown={(e) => {
                  if (suggestions.length) {
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault();
                      const step = e.key === "ArrowDown" ? 1 : -1;
                      setMentionIndex((i) => (i + step + suggestions.length) % suggestions.length);
                      return;
                    }
                    if (e.key === "Enter" || e.key === "Tab") {
                      e.preventDefault();
                      const p = suggestions[mentionIndex];
                      if (p) pickMention(p);
                      return;
                    }
                    if (e.key === "Escape") {
                      e.stopPropagation();
                      setMention(null);
                      return;
                    }
                  }
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                  if (e.key === "Escape" && target) {
                    e.stopPropagation();
                    if (editing) setText("");
                    setEditing(null);
                    setReplyTo(null);
                  }
                }}
                placeholder={editing ? "Ubah pesan" : "Tulis pesan, @ untuk menyebut anggota"}
                className="max-h-[140px] min-h-11 flex-1 resize-none rounded-xl bg-krem py-2.5 pr-11 pl-3.5 text-sm text-tinta outline-none placeholder:text-tinta/50 focus:ring-2 focus:ring-emas/60"
              />
              <button
                type="button"
                onClick={() => setEmojiOpen((o) => !o)}
                aria-expanded={emojiOpen}
                className="absolute right-1.5 bottom-1.5 flex size-8 items-center justify-center rounded-lg text-tinta/60 hover:bg-krem-2 hover:text-malam"
                aria-label="Pilih emoji"
                title="Emoji"
              >
                <Smile className="size-5" aria-hidden="true" />
              </button>
              {emojiOpen && (
                <EmojiPicker
                  className="absolute right-0 bottom-13"
                  onClose={() => setEmojiOpen(false)}
                  onPick={(e) => insert(e)}
                />
              )}
            </div>
            {!text.trim() && !editing ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setRecording(true);
                }}
                className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emas text-malam transition hover:bg-emas-2"
                aria-label="Rekam pesan suara"
                title="Rekam pesan suara (maks. 3 menit)"
              >
                <Mic className="size-5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={send}
                disabled={!text.trim()}
                className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emas text-malam transition hover:bg-emas-2 disabled:opacity-50"
                aria-label={editing ? "Simpan perubahan" : "Kirim pesan"}
              >
                {editing ? (
                  <Check className="size-5" aria-hidden="true" />
                ) : (
                  <SendHorizontal className="size-5" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        )}
        <p className="mt-1.5 hidden text-[11px] text-tinta/50 md:block">
          Enter untuk kirim, Shift+Enter untuk baris baru, @ untuk menyebut
        </p>
      </div>
    </div>
  );
}
