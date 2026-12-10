"use client";

import { Pause, Play, SendHorizontal, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Spinner } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import type { MatrixChat } from "./matrix-client";

/** A voice note is at most this long; recording stops and sends itself then. */
export const MAX_VOICE_MS = 3 * 60_000;
const BARS = 48;

const clock = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** The format this browser records in: Opus where it can, AAC (Safari) otherwise. */
function recordingType() {
  for (const t of ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"])
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)) return t;
  return "";
}

/** Squeezes the sampled loudness into BARS values, scaled so the loudest is 1. */
function toBars(levels: number[]) {
  if (!levels.length) return Array(BARS).fill(0.1);
  const out: number[] = [];
  for (let i = 0; i < BARS; i++) {
    const from = Math.floor((i * levels.length) / BARS);
    const to = Math.max(from + 1, Math.floor(((i + 1) * levels.length) / BARS));
    const slice = levels.slice(from, to);
    out.push(slice.reduce((a, b) => a + b, 0) / slice.length);
  }
  const peak = Math.max(...out, 0.01);
  return out.map((v) => Math.max(0.08, v / peak));
}

/**
 * Records a voice note: shows the time and a live level meter, with cancel and send. Opened
 * from the microphone button; asks for the microphone first.
 */
export function VoiceRecorder({
  onSend,
  onCancel,
}: {
  onSend: (blob: Blob, duration: number, waveform: number[]) => void;
  onCancel: (error?: string) => void;
}) {
  const [elapsed, setElapsed] = useState(0);
  const [live, setLive] = useState<number[]>([]);
  const rec = useRef<{
    recorder: MediaRecorder;
    stream: MediaStream;
    audio: AudioContext;
    levels: number[];
    started: number;
    send: boolean;
  } | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: start once when shown
  useEffect(() => {
    let stopped = false;
    let tick = 0;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (stopped) {
          for (const t of stream.getTracks()) t.stop();
          return;
        }
        const type = recordingType();
        const recorder = new MediaRecorder(stream, {
          ...(type ? { mimeType: type } : {}),
          audioBitsPerSecond: 24_000,
        });
        const audio = new AudioContext();
        const analyser = audio.createAnalyser();
        analyser.fftSize = 512;
        audio.createMediaStreamSource(stream).connect(analyser);
        const samples = new Uint8Array(analyser.fftSize);
        const chunks: Blob[] = [];
        const state = {
          recorder,
          stream,
          audio,
          levels: [] as number[],
          started: Date.now(),
          send: false,
        };
        rec.current = state;
        recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        recorder.onstop = () => {
          for (const t of stream.getTracks()) t.stop();
          audio.close().catch(() => {});
          window.clearInterval(tick);
          const duration = Date.now() - state.started;
          if (state.send && duration > 700)
            onSend(
              new Blob(chunks, { type: recorder.mimeType || type }),
              duration,
              toBars(state.levels),
            );
          else onCancel();
        };
        recorder.start(250);
        tick = window.setInterval(() => {
          analyser.getByteTimeDomainData(samples);
          let sum = 0;
          for (const v of samples) sum += ((v - 128) / 128) ** 2;
          const level = Math.min(1, Math.sqrt(sum / samples.length) * 3);
          state.levels.push(level);
          setLive((l) => [...l.slice(-31), level]);
          const ms = Date.now() - state.started;
          setElapsed(ms);
          if (ms >= MAX_VOICE_MS) {
            state.send = true;
            recorder.stop();
          }
        }, 100);
      } catch {
        onCancel("Mikrofon tidak bisa dipakai. Izinkan akses mikrofon di browser.");
      }
    })();
    return () => {
      stopped = true;
      window.clearInterval(tick);
      const r = rec.current;
      if (r && r.recorder.state !== "inactive") r.recorder.stop();
    };
  }, []);

  const finish = (send: boolean) => {
    const r = rec.current;
    if (!r) return onCancel();
    r.send = send;
    if (r.recorder.state !== "inactive") r.recorder.stop();
  };

  return (
    <div className="flex min-h-11 flex-1 items-center gap-2 rounded-xl bg-krem py-1 pr-1 pl-2">
      <button
        type="button"
        onClick={() => finish(false)}
        className="flex size-9 shrink-0 items-center justify-center rounded-lg text-ondel hover:bg-ondel/10"
        aria-label="Batalkan pesan suara"
        title="Batal"
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>
      <span className="size-2.5 shrink-0 animate-pulse rounded-full bg-ondel" aria-hidden="true" />
      <span className="w-10 shrink-0 text-sm font-bold text-malam tabular-nums" aria-live="off">
        {clock(elapsed)}
      </span>
      <span
        className="flex h-7 min-w-0 flex-1 items-center gap-[3px] overflow-hidden"
        aria-hidden="true"
      >
        {live.map((v, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: a rolling meter, position is the identity
            key={i}
            className="w-[3px] shrink-0 rounded-full bg-malam/60"
            style={{ height: `${Math.max(12, v * 100)}%` }}
          />
        ))}
      </span>
      <span className="sr-only">Merekam pesan suara, maksimal 3 menit</span>
      <button
        type="button"
        onClick={() => finish(true)}
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emas text-malam hover:bg-emas-2"
        aria-label="Kirim pesan suara"
        title="Kirim"
      >
        <SendHorizontal className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/** Plays a voice note: a play button and the waveform filling up as it plays. */
export function VoicePlayer({
  chat,
  mxc,
  duration,
  waveform,
  mine,
}: {
  chat: MatrixChat;
  mxc: string;
  duration: number;
  waveform: number[];
  mine: boolean;
}) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "playing" | "paused" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const bars = waveform.length ? toBars(waveform) : Array(BARS).fill(0.3);

  useEffect(() => () => audio.current?.pause(), []);

  async function toggle() {
    if (state === "playing") {
      audio.current?.pause();
      return;
    }
    if (!audio.current) {
      setState("loading");
      try {
        const a = new Audio(await chat.mediaUrl(mxc, false));
        a.ontimeupdate = () =>
          setProgress(a.duration && Number.isFinite(a.duration) ? a.currentTime / a.duration : 0);
        a.onplay = () => setState("playing");
        a.onpause = () => setState("paused");
        a.onended = () => {
          setState("paused");
          setProgress(0);
        };
        audio.current = a;
      } catch {
        setState("error");
        return;
      }
    }
    audio.current.play().catch(() => setState("error"));
  }

  const shown = state === "playing" || progress > 0 ? progress * duration : duration;
  return (
    <div className="flex w-60 max-w-full items-center gap-2.5 py-0.5">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full",
          mine ? "bg-[#0b1736] text-emas" : "bg-emas text-[#0b1736]",
        )}
        aria-label={state === "playing" ? "Jeda pesan suara" : "Putar pesan suara"}
      >
        {state === "loading" ? (
          <Spinner className="size-4" />
        ) : state === "playing" ? (
          <Pause className="size-4" aria-hidden="true" />
        ) : (
          <Play className="ml-0.5 size-4" aria-hidden="true" />
        )}
      </button>
      <span className="flex h-8 min-w-0 flex-1 items-center gap-[2px]" aria-hidden="true">
        {bars.map((v, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed bars of one recording
            key={i}
            className={cn(
              "w-[3px] flex-1 rounded-full",
              i / bars.length < progress
                ? mine
                  ? "bg-[#0b1736]"
                  : "bg-emas"
                : mine
                  ? "bg-[#0b1736]/25"
                  : "bg-malam/20",
            )}
            style={{ height: `${Math.max(14, v * 100)}%` }}
          />
        ))}
      </span>
      <span
        className={cn(
          "w-9 shrink-0 text-right text-[11px] tabular-nums",
          mine ? "text-[#0b1736]/60" : "text-tinta/60",
        )}
      >
        {state === "error" ? "Gagal" : clock(shown)}
      </span>
    </div>
  );
}
