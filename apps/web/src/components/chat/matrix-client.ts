// A small Matrix client for the chat panel: long-poll /sync, region rooms, text and image
// messages, replies, edits, deletions, reactions, typing and read receipts. The rooms are
// unencrypted (FKDM creates them so), which is why this needs no end-to-end crypto and no
// matrix-js-sdk.

export type ChatSession = { baseUrl: string; userId: string; accessToken: string };

export type ChatMessage = {
  id: string;
  sender: string;
  ts: number;
  kind: "text" | "image" | "file" | "audio" | "deleted";
  body: string;
  /** Event this one answers (a reply). */
  replyTo?: string;
  image?: { mxc: string; w?: number; h?: number };
  file?: { mxc: string; size?: number; mime?: string };
  /** A voice note: length in ms and a 0–1 waveform for the player. */
  audio?: { mxc: string; duration: number; waveform: number[]; mime?: string };
  /** A report shared into the chat, shown as a card. */
  report?: SharedReport;
  /** People this message mentions (they get notified). */
  mentions?: string[];
  edited?: boolean;
  /** Sent from here, not yet confirmed by the server (or failed). */
  pending?: boolean;
  failed?: boolean;
  txn?: string;
};

/**
 * A report shared into a room: only its code travels in the message (custom field; other chat
 * apps show the text). The card itself is fetched live from FKDM for each viewer.
 */
export type SharedReport = { code: string };
export const REPORT_FIELD = "id.fkdm.report";

/** Reactions on one message: emoji → who reacted, with the reaction events (to take one back). */
export type Reactions = Record<string, { sender: string; event: string }[]>;

export type ChatRoom = {
  id: string;
  name: string;
  messages: ChatMessage[];
  unread: number;
  /** Token to load older messages; null when the start of the room is reached. */
  prevBatch: string | null;
  /** Display names of the people seen so far (members load lazily). */
  members: Record<string, string>;
  memberCount: number;
  lastTs: number;
  /** People typing now (not including this user). */
  typing: string[];
  reactions: Record<string, Reactions>;
};

export type ChatState = {
  status: "connecting" | "live" | "offline" | "expired";
  rooms: Record<string, ChatRoom>;
};

type RawEvent = {
  event_id?: string;
  type: string;
  sender: string;
  origin_server_ts: number;
  state_key?: string;
  redacts?: string;
  content: Record<string, unknown>;
  unsigned?: { transaction_id?: string; redacted_because?: unknown };
};

const MESSAGE_TYPES = ["m.room.message", "m.room.redaction", "m.reaction"];
const FILTER = JSON.stringify({
  presence: { types: [] },
  account_data: { types: [] },
  room: {
    account_data: { types: [] },
    ephemeral: { types: ["m.typing"] },
    state: { types: ["m.room.name", "m.room.member"], lazy_load_members: true },
    timeline: { types: MESSAGE_TYPES, limit: 40 },
  },
});

/** Drops the quoted original ("> <@x> text" lines) that clients put in front of a reply. */
export function stripReplyFallback(body: string) {
  const lines = body.split("\n");
  let i = 0;
  while (i < lines.length && lines[i]?.startsWith("> ")) i++;
  if (i === 0) return body;
  return lines
    .slice(lines[i] === "" ? i + 1 : i)
    .join("\n")
    .trim();
}

/** A message from a timeline event; null for anything the panel does not show as a message. */
export function toMessage(e: RawEvent): ChatMessage | null {
  if (e.type !== "m.room.message" || !e.event_id) return null;
  const base = { id: e.event_id, sender: e.sender, ts: e.origin_server_ts };
  if (e.unsigned?.redacted_because || !e.content.msgtype)
    return { ...base, kind: "deleted", body: "" };
  const c = e.content as {
    msgtype: string;
    body?: string;
    url?: string;
    info?: { w?: number; h?: number; size?: number; mimetype?: string; duration?: number };
    "org.matrix.msc1767.audio"?: { duration?: number; waveform?: number[] };
    "m.relates_to"?: { "m.in_reply_to"?: { event_id?: string }; rel_type?: string };
    "m.mentions"?: { user_ids?: string[] };
    [REPORT_FIELD]?: SharedReport;
  };
  if (c["m.relates_to"]?.rel_type === "m.replace") return null;
  const replyTo = c["m.relates_to"]?.["m.in_reply_to"]?.event_id;
  const body = replyTo ? stripReplyFallback(c.body ?? "") : (c.body ?? "");
  if (c.msgtype === "m.image" && c.url)
    return {
      ...base,
      kind: "image",
      body,
      replyTo,
      image: { mxc: c.url, w: c.info?.w, h: c.info?.h },
    };
  if (c.msgtype === "m.audio" && c.url) {
    const extra = c["org.matrix.msc1767.audio"];
    return {
      ...base,
      kind: "audio",
      body,
      replyTo,
      audio: {
        mxc: c.url,
        duration: extra?.duration ?? c.info?.duration ?? 0,
        // Element stores 0–1024; the player wants 0–1.
        waveform: (extra?.waveform ?? []).map((v) => Math.min(1, Math.max(0, v / 1024))),
        mime: c.info?.mimetype,
      },
    };
  }
  if (c.msgtype === "m.file" || c.msgtype === "m.video" || c.msgtype === "m.audio")
    return {
      ...base,
      kind: "file",
      body,
      replyTo,
      file: c.url ? { mxc: c.url, size: c.info?.size, mime: c.info?.mimetype } : undefined,
    };
  const report = c[REPORT_FIELD];
  return {
    ...base,
    kind: "text",
    body,
    replyTo,
    mentions: c["m.mentions"]?.user_ids,
    report: typeof report?.code === "string" ? { code: report.code } : undefined,
  };
}

/** "@kode:server" → "kode", for people whose display name is not known (yet). */
export const localpart = (id: string) => id.replace(/^@/, "").replace(/:.*$/, "");

type Draft = Pick<ChatRoom, "messages" | "reactions">;

/** Applies a non-message event (edit, deletion, reaction) to a room's messages and reactions. */
export function applyChange(room: Draft, e: RawEvent): Draft {
  if (e.type === "m.reaction") {
    const rel = e.content["m.relates_to"] as
      | { rel_type?: string; event_id?: string; key?: string }
      | undefined;
    if (rel?.rel_type !== "m.annotation" || !rel.event_id || !rel.key || !e.event_id) return room;
    if (e.unsigned?.redacted_because) return room;
    const on = room.reactions[rel.event_id] ?? {};
    const list = on[rel.key] ?? [];
    if (list.some((r) => r.sender === e.sender)) return room;
    return {
      ...room,
      reactions: {
        ...room.reactions,
        [rel.event_id]: { ...on, [rel.key]: [...list, { sender: e.sender, event: e.event_id }] },
      },
    };
  }
  if (e.type === "m.room.redaction") {
    const target = e.redacts ?? (e.content.redacts as string | undefined);
    if (!target) return room;
    // A taken-back reaction, or a deleted message.
    const reactions: Record<string, Reactions> = {};
    let changed = false;
    for (const [msg, keys] of Object.entries(room.reactions)) {
      const next: Reactions = {};
      for (const [key, list] of Object.entries(keys)) {
        const kept = list.filter((r) => r.event !== target);
        if (kept.length !== list.length) changed = true;
        if (kept.length) next[key] = kept;
      }
      reactions[msg] = next;
    }
    if (changed) return { ...room, reactions };
    return {
      ...room,
      messages: room.messages.map((m) =>
        m.id === target ? { ...m, kind: "deleted", body: "", image: undefined } : m,
      ),
    };
  }
  const rel = e.content["m.relates_to"] as { rel_type?: string; event_id?: string } | undefined;
  const next = e.content["m.new_content"] as { body?: string } | undefined;
  if (rel?.rel_type !== "m.replace" || !rel.event_id || next?.body === undefined) return room;
  return {
    ...room,
    messages: room.messages.map((m) =>
      m.id === rel.event_id && m.sender === e.sender && m.kind === "text"
        ? { ...m, body: next.body ?? "", edited: true }
        : m,
    ),
  };
}

/** Longest side of a photo sent to the chat; bigger ones are scaled down before upload. */
const MAX_SIDE = 1600;

/**
 * Phone photos are often 3–8 MB; scaled to 1600 px as JPEG (80%) they are a few hundred KB and
 * still sharp on any screen. GIFs (animation) and small pictures are sent as they are.
 */
export async function shrinkImage(file: File): Promise<{ file: File; w?: number; h?: number }> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return { file };
  const { width, height } = bitmap;
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  if (file.type === "image/gif" || (scale === 1 && file.size < 1_000_000)) {
    bitmap.close();
    return { file, w: width, h: height };
  }
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { file, w: width, h: height };
  ctx.fillStyle = "#ffffff"; // transparent PNG areas become white, not black, as JPEG
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.8));
  if (!blob || blob.size >= file.size) return { file, w: width, h: height };
  const name = `${file.name.replace(/\.[^.]+$/, "") || "foto"}.jpg`;
  return { file: new File([blob], name, { type: "image/jpeg" }), w, h };
}

export class MatrixChat {
  state: ChatState = { status: "connecting", rooms: {} };
  private listeners = new Set<() => void>();
  private since: string | null = null;
  private stopped = false;
  private abort: AbortController | null = null;
  private txnSeq = 0;
  private media = new Map<string, Promise<string>>();
  private typingSent = new Map<string, number>();

  constructor(readonly session: ChatSession) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getState = () => this.state;

  private set(next: Partial<ChatState>) {
    this.state = { ...this.state, ...next };
    for (const fn of this.listeners) fn();
  }

  private updateRoom(id: string, fn: (room: ChatRoom) => ChatRoom) {
    const room = this.state.rooms[id];
    if (room) this.set({ rooms: { ...this.state.rooms, [id]: fn(room) } });
  }

  private async api<T>(method: string, path: string, body?: unknown, signal?: AbortSignal) {
    const res = await fetch(`${this.session.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.session.accessToken}`,
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
    if (res.status === 401) {
      this.set({ status: "expired" });
      throw new Error("Sesi chat berakhir");
    }
    if (!res.ok) throw new Error(`Matrix ${res.status}`);
    return (await res.json()) as T;
  }

  private roomPath(roomId: string, tail: string) {
    return `/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/${tail}`;
  }

  start() {
    void this.loop();
  }

  stop() {
    this.stopped = true;
    this.abort?.abort();
    for (const url of this.media.values()) url.then((u) => URL.revokeObjectURL(u)).catch(() => {});
    this.media.clear();
  }

  private async loop() {
    let wait = 1000;
    while (!this.stopped) {
      this.abort = new AbortController();
      try {
        const q = new URLSearchParams({ filter: FILTER, timeout: this.since ? "30000" : "0" });
        if (this.since) q.set("since", this.since);
        const data = await this.api<SyncResponse>(
          "GET",
          `/_matrix/client/v3/sync?${q}`,
          undefined,
          this.abort.signal,
        );
        this.applySync(data);
        this.since = data.next_batch;
        wait = 1000;
      } catch {
        if (this.stopped || this.state.status === "expired") return;
        this.set({ status: "offline" });
        await new Promise((r) => setTimeout(r, wait));
        wait = Math.min(wait * 2, 30_000);
      }
    }
  }

  private applySync(data: SyncResponse) {
    const rooms = { ...this.state.rooms };
    for (const id of Object.keys(data.rooms?.leave ?? {})) delete rooms[id];
    for (const [id, r] of Object.entries(data.rooms?.join ?? {})) {
      const prev = rooms[id];
      const room: ChatRoom = prev
        ? { ...prev, members: { ...prev.members } }
        : {
            id,
            name: id,
            messages: [],
            unread: 0,
            prevBatch: null,
            members: {},
            memberCount: 0,
            lastTs: 0,
            typing: [],
            reactions: {},
          };
      for (const e of [...(r.state?.events ?? []), ...(r.timeline?.events ?? [])]) {
        if (e.type === "m.room.name") room.name = (e.content.name as string) || room.name;
        if (e.type === "m.room.member" && e.state_key)
          room.members[e.state_key] = (e.content.displayname as string) || localpart(e.state_key);
      }
      const joined = r.summary?.["m.joined_member_count"];
      if (typeof joined === "number") room.memberCount = joined;
      // A gap (limited) after the first sync: start this room's history over from here.
      let draft: Draft =
        r.timeline?.limited && prev
          ? { messages: [], reactions: {} }
          : { messages: room.messages, reactions: room.reactions };
      if (!prev || r.timeline?.limited) room.prevBatch = r.timeline?.prev_batch ?? null;
      for (const e of r.timeline?.events ?? []) {
        const msg = toMessage(e);
        if (!msg) {
          draft = applyChange(draft, e);
          continue;
        }
        const txn = e.unsigned?.transaction_id;
        const echo = txn ? draft.messages.findIndex((m) => m.txn === txn) : -1;
        if (echo >= 0)
          draft = { ...draft, messages: draft.messages.map((m, i) => (i === echo ? msg : m)) };
        else if (!draft.messages.some((m) => m.id === msg.id))
          draft = { ...draft, messages: [...draft.messages, msg] };
      }
      room.messages = draft.messages;
      room.reactions = draft.reactions;
      room.lastTs = room.messages.at(-1)?.ts ?? room.lastTs;
      if (r.unread_notifications) room.unread = r.unread_notifications.notification_count ?? 0;
      for (const e of r.ephemeral?.events ?? [])
        if (e.type === "m.typing")
          room.typing = ((e.content.user_ids as string[]) ?? []).filter(
            (u) => u !== this.session.userId,
          );
      rooms[id] = room;
    }
    this.set({ rooms, status: "live" });
  }

  /** Older messages of one room; false when the start of the room was already reached. */
  async loadOlder(roomId: string) {
    const room = this.state.rooms[roomId];
    if (!room?.prevBatch) return false;
    const q = new URLSearchParams({
      dir: "b",
      from: room.prevBatch,
      limit: "40",
      filter: JSON.stringify({ types: MESSAGE_TYPES, lazy_load_members: true }),
    });
    const data = await this.api<{ chunk: RawEvent[]; state?: RawEvent[]; end?: string }>(
      "GET",
      this.roomPath(roomId, `messages?${q}`),
    );
    this.updateRoom(roomId, (r) => {
      const members = { ...r.members };
      for (const e of data.state ?? [])
        if (e.type === "m.room.member" && e.state_key)
          members[e.state_key] = (e.content.displayname as string) || localpart(e.state_key);
      const chronological = data.chunk.slice().reverse();
      const older = chronological
        .map(toMessage)
        .filter((m): m is ChatMessage => !!m && !r.messages.some((x) => x.id === m.id));
      let draft: Draft = { messages: [...older, ...r.messages], reactions: r.reactions };
      for (const e of chronological) if (!toMessage(e)) draft = applyChange(draft, e);
      return {
        ...r,
        members,
        ...draft,
        prevBatch: data.chunk.length && data.end ? data.end : null,
      };
    });
    return true;
  }

  /** Everyone in the room (the sync only knows the people who wrote recently). */
  async joinedMembers(roomId: string) {
    const data = await this.api<{
      joined: Record<string, { display_name?: string | null }>;
    }>("GET", this.roomPath(roomId, "joined_members"));
    const list = Object.entries(data.joined).map(([id, m]) => ({
      id,
      name: m.display_name || localpart(id),
    }));
    this.updateRoom(roomId, (r) => ({
      ...r,
      memberCount: list.length,
      members: { ...r.members, ...Object.fromEntries(list.map((m) => [m.id, m.name])) },
    }));
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }

  private nextTxn() {
    return `fkdm-${Date.now()}-${this.txnSeq++}`;
  }

  private async send(roomId: string, content: Record<string, unknown>, local: ChatMessage) {
    this.updateRoom(roomId, (r) => ({ ...r, messages: [...r.messages, local], lastTs: local.ts }));
    try {
      const { event_id } = await this.api<{ event_id: string }>(
        "PUT",
        this.roomPath(roomId, `send/m.room.message/${local.txn}`),
        content,
      );
      // The sync may already have replaced the local copy; otherwise mark it sent.
      this.updateRoom(roomId, (r) => ({
        ...r,
        messages: r.messages.map((m) =>
          m.txn === local.txn ? { ...m, id: event_id, pending: false } : m,
        ),
      }));
    } catch {
      this.updateRoom(roomId, (r) => ({
        ...r,
        messages: r.messages.map((m) =>
          m.txn === local.txn ? { ...m, pending: false, failed: true } : m,
        ),
      }));
    }
  }

  sendText(
    roomId: string,
    text: string,
    replyTo?: string,
    extra: { mentions?: string[]; report?: SharedReport } = {},
  ) {
    this.setTyping(roomId, false);
    const txn = this.nextTxn();
    const content: Record<string, unknown> = { msgtype: "m.text", body: text };
    if (replyTo) content["m.relates_to"] = { "m.in_reply_to": { event_id: replyTo } };
    if (extra.mentions?.length) content["m.mentions"] = { user_ids: extra.mentions };
    if (extra.report) content[REPORT_FIELD] = extra.report;
    return this.send(roomId, content, {
      id: txn,
      txn,
      sender: this.session.userId,
      ts: Date.now(),
      kind: "text",
      body: text,
      replyTo,
      mentions: extra.mentions,
      report: extra.report,
      pending: true,
    });
  }

  /** A failed message, sent again. */
  retry(roomId: string, msg: ChatMessage) {
    this.updateRoom(roomId, (r) => ({ ...r, messages: r.messages.filter((m) => m !== msg) }));
    if (msg.kind === "text")
      void this.sendText(roomId, msg.body, msg.replyTo, {
        mentions: msg.mentions,
        report: msg.report,
      });
  }

  /** Changes the text of one's own message (others see it marked as edited). */
  async editText(roomId: string, eventId: string, text: string) {
    this.updateRoom(roomId, (r) => ({
      ...r,
      messages: r.messages.map((m) => (m.id === eventId ? { ...m, body: text, edited: true } : m)),
    }));
    await this.api("PUT", this.roomPath(roomId, `send/m.room.message/${this.nextTxn()}`), {
      msgtype: "m.text",
      body: `* ${text}`,
      "m.new_content": { msgtype: "m.text", body: text },
      "m.relates_to": { rel_type: "m.replace", event_id: eventId },
    });
  }

  /** Deletes a message (one's own; room admins may delete any). */
  async remove(roomId: string, eventId: string) {
    this.updateRoom(roomId, (r) => ({
      ...r,
      messages: r.messages.map((m) =>
        m.id === eventId ? { ...m, kind: "deleted", body: "", image: undefined } : m,
      ),
    }));
    await this.api(
      "PUT",
      this.roomPath(roomId, `redact/${encodeURIComponent(eventId)}/${this.nextTxn()}`),
      {},
    );
  }

  /** Adds this reaction, or takes it back when already given. */
  async react(roomId: string, eventId: string, key: string) {
    const mine = this.state.rooms[roomId]?.reactions[eventId]?.[key]?.find(
      (r) => r.sender === this.session.userId,
    );
    if (mine) {
      await this.api(
        "PUT",
        this.roomPath(roomId, `redact/${encodeURIComponent(mine.event)}/${this.nextTxn()}`),
        {},
      );
      return;
    }
    await this.api("PUT", this.roomPath(roomId, `send/m.reaction/${this.nextTxn()}`), {
      "m.relates_to": { rel_type: "m.annotation", event_id: eventId, key },
    });
  }

  /** Tells the room this user is typing (at most every 4 s), or stopped. */
  setTyping(roomId: string, typing: boolean) {
    const last = this.typingSent.get(roomId) ?? 0;
    if (typing && Date.now() - last < 4000) return;
    if (!typing && !last) return;
    this.typingSent.set(roomId, typing ? Date.now() : 0);
    this.api(
      "PUT",
      this.roomPath(roomId, `typing/${encodeURIComponent(this.session.userId)}`),
      typing ? { typing: true, timeout: 6000 } : { typing: false },
    ).catch(() => {});
  }

  private async upload(file: File) {
    const res = await fetch(
      `${this.session.baseUrl}/_matrix/media/v3/upload?filename=${encodeURIComponent(file.name || "berkas")}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.session.accessToken}`,
          "content-type": file.type || "application/octet-stream",
        },
        body: file,
      },
    );
    if (res.status === 413) throw new Error("Berkas terlalu besar untuk server chat.");
    if (!res.ok) throw new Error("Berkas gagal diunggah.");
    return ((await res.json()) as { content_uri: string }).content_uri;
  }

  /** Posts a picture (shown inline) or any other file (shown as a download); 20 MB at most. */
  async sendFile(roomId: string, file: File, replyTo?: string) {
    if (file.type.startsWith("image/") && file.type !== "image/svg+xml")
      return this.sendImage(roomId, file, replyTo);
    if (file.size > 20 * 1024 * 1024) throw new Error("Berkas lebih dari 20 MB.");
    const content_uri = await this.upload(file);
    const txn = this.nextTxn();
    const name = file.name || "berkas";
    const content: Record<string, unknown> = {
      msgtype: "m.file",
      body: name,
      url: content_uri,
      info: { mimetype: file.type, size: file.size },
    };
    if (replyTo) content["m.relates_to"] = { "m.in_reply_to": { event_id: replyTo } };
    await this.send(roomId, content, {
      id: txn,
      txn,
      sender: this.session.userId,
      ts: Date.now(),
      kind: "file",
      body: name,
      file: { mxc: content_uri, size: file.size, mime: file.type },
      replyTo,
      pending: true,
    });
  }

  /** Posts a voice note (as Element does, so it plays there too). */
  async sendVoice(roomId: string, blob: Blob, duration: number, waveform: number[]) {
    const mime = blob.type || "audio/webm";
    const ext = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
    const file = new File([blob], `pesan-suara.${ext}`, { type: mime });
    const content_uri = await this.upload(file);
    const levels = waveform.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 1024));
    const txn = this.nextTxn();
    const content = {
      msgtype: "m.audio",
      body: "Pesan suara",
      url: content_uri,
      info: { mimetype: mime, size: blob.size, duration },
      "org.matrix.msc1767.audio": { duration, waveform: levels },
      "org.matrix.msc3245.voice": {},
    };
    await this.send(roomId, content, {
      id: txn,
      txn,
      sender: this.session.userId,
      ts: Date.now(),
      kind: "audio",
      body: "Pesan suara",
      audio: { mxc: content_uri, duration, waveform, mime },
      pending: true,
    });
  }

  /** Saves a file from the chat on this device. */
  async download(mxc: string, name: string) {
    const url = await this.mediaUrl(mxc, false);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
  }

  /** Uploads a picture and posts it; rejects pictures over 10 MB. */
  async sendImage(roomId: string, original: File, replyTo?: string) {
    if (!original.type.startsWith("image/")) throw new Error("Hanya foto yang bisa dikirim.");
    const { file, w, h } = await shrinkImage(original);
    if (file.size > 10 * 1024 * 1024) throw new Error("Foto lebih dari 10 MB.");
    const size = { w, h };
    const content_uri = await this.upload(file);
    const txn = this.nextTxn();
    const content: Record<string, unknown> = {
      msgtype: "m.image",
      body: file.name || "foto",
      url: content_uri,
      info: { mimetype: file.type, size: file.size, ...size },
    };
    if (replyTo) content["m.relates_to"] = { "m.in_reply_to": { event_id: replyTo } };
    await this.send(roomId, content, {
      id: txn,
      txn,
      sender: this.session.userId,
      ts: Date.now(),
      kind: "image",
      body: file.name,
      image: { mxc: content_uri, ...size },
      replyTo,
      pending: true,
    });
  }

  /** Marks the room read up to its newest message (the server then clears its unread count). */
  markRead(roomId: string) {
    const room = this.state.rooms[roomId];
    const last = room?.messages.findLast((m) => !m.pending && !m.failed);
    if (!room || !last || room.unread === 0) return;
    this.updateRoom(roomId, (r) => ({ ...r, unread: 0 }));
    this.api(
      "POST",
      this.roomPath(roomId, `receipt/m.read/${encodeURIComponent(last.id)}`),
      {},
    ).catch(() => {});
  }

  /** A blob URL for a picture (media needs the access token, so no plain <img src>). */
  mediaUrl(mxc: string, thumbnail = true): Promise<string> {
    const key = `${mxc}|${thumbnail}`;
    let url = this.media.get(key);
    if (!url) {
      url = this.fetchMedia(mxc, thumbnail);
      this.media.set(key, url);
      url.catch(() => this.media.delete(key));
    }
    return url;
  }

  private async fetchMedia(mxc: string, thumbnail: boolean) {
    const [server, id] = mxc.replace("mxc://", "").split("/");
    const tail = thumbnail
      ? `thumbnail/${server}/${id}?width=640&height=640&method=scale`
      : `download/${server}/${id}`;
    const headers = { Authorization: `Bearer ${this.session.accessToken}` };
    let res = await fetch(`${this.session.baseUrl}/_matrix/client/v1/media/${tail}`, { headers });
    // Older homeservers only serve the unauthenticated media API.
    if (res.status === 404 || res.status === 400)
      res = await fetch(`${this.session.baseUrl}/_matrix/media/v3/${tail}`);
    if (!res.ok) throw new Error(`media ${res.status}`);
    return URL.createObjectURL(await res.blob());
  }
}

type SyncResponse = {
  next_batch: string;
  rooms?: {
    join?: Record<
      string,
      {
        summary?: { "m.joined_member_count"?: number };
        state?: { events?: RawEvent[] };
        timeline?: { events?: RawEvent[]; prev_batch?: string; limited?: boolean };
        ephemeral?: { events?: RawEvent[] };
        unread_notifications?: { notification_count?: number };
      }
    >;
    leave?: Record<string, unknown>;
  };
};
