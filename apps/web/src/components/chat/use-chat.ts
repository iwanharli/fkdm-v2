"use client";

import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { api, orpc } from "@/lib/api";
import { type ChatState, MatrixChat } from "./matrix-client";

const STORE_KEY = "fkdm-chat-session";
type Stored = {
  owner: string;
  baseUrl: string;
  userId: string;
  accessToken: string;
  expiresAt: string;
};

// One client for the whole app (the panel lives in the layout; pages come and go).
let client: MatrixChat | null = null;
let clientOwner: string | null = null;

const readStored = (owner: string): Stored | null => {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) ?? "null") as Stored | null;
    // Reused until an hour before it ends, and only by the FKDM account it was made for.
    return s && s.owner === owner && Date.parse(s.expiresAt) - Date.now() > 3_600_000 ? s : null;
  } catch {
    return null;
  }
};

/** Signing out: the next person on this device must not get this chat. */
export function forgetChatSession() {
  client?.stop();
  client = null;
  clientOwner = null;
  try {
    localStorage.removeItem(STORE_KEY);
  } catch {}
}

async function startClient(owner: string) {
  if (client && clientOwner === owner && client.state.status !== "expired") return client;
  client?.stop();
  let s = readStored(owner);
  if (!s) {
    const fresh = await api.chat.session();
    if (!fresh) return null;
    s = { owner, ...fresh };
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  }
  client = new MatrixChat({ baseUrl: s.baseUrl, userId: s.userId, accessToken: s.accessToken });
  clientOwner = owner;
  client.start();
  return client;
}

const EMPTY: ChatState = { status: "connecting", rooms: {} };
const noop = () => () => {};

/**
 * The chat for the signed-in account, started once `active` turns true (the panel was opened)
 * and kept running after. An expired session is replaced with a new one.
 */
export function useChat(active: boolean) {
  const me = useQuery(orpc.me.queryOptions());
  const owner = me.data?.id ?? null;
  const [chat, setChat] = useState<MatrixChat | null>(() =>
    owner && clientOwner === owner ? client : null,
  );
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(() => {
    if (!owner) return;
    setError(null);
    startClient(owner)
      .then((c) => (c ? setChat(c) : setError("Chat belum diaktifkan di server ini.")))
      .catch(() => setError("Server chat tidak bisa dihubungi."));
  }, [owner]);

  useEffect(() => {
    if (active && owner && !chat) connect();
  }, [active, owner, chat, connect]);

  const state = useSyncExternalStore(
    chat?.subscribe ?? noop,
    chat?.getState ?? (() => EMPTY),
    () => EMPTY,
  );

  // The homeserver no longer takes the token (expired or revoked): get a new session.
  useEffect(() => {
    if (state.status === "expired" && owner) {
      localStorage.removeItem(STORE_KEY);
      setChat(null);
    }
  }, [state.status, owner]);

  return { chat, state, error, retry: connect, userId: chat?.session.userId ?? null };
}
