"use client";

import type { ChatSettingsView } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  CircleAlert,
  CircleCheck,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LayoutGrid,
  MessagesSquare,
  PlugZap,
  RefreshCw,
  Save,
  Server,
  UserCog,
} from "lucide-react";
import { useEffect, useState } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Field, inputClass, Spinner } from "@/components/ui/form";
import { Toast, useToast } from "@/components/ui/toast";
import { apiErrorMessage, orpc } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Switch } from "./ai-tab";

type Form = {
  enabled: boolean;
  serverUrl: string;
  serverName: string;
  clientUrl: string;
  adminToken: string;
  hashKey: string;
  dbUrl: string;
};

const toForm = (s: ChatSettingsView): Form => ({
  enabled: s.enabled,
  serverUrl: s.serverUrl,
  serverName: s.serverName,
  clientUrl: s.clientUrl,
  adminToken: "",
  hashKey: "",
  dbUrl: "",
});

/** 48 hex characters from the browser's random source. */
const randomKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");

/** Matrix chat: the homeserver connection, a full check, and room jobs with progress. */
export function ChatTab() {
  const toast = useToast();
  const qc = useQueryClient();
  const [polling, setPolling] = useState(false);
  const stored = useQuery({
    ...orpc.admin.settings.chat.queryOptions(),
    refetchInterval: polling ? 1500 : false,
  });
  const save = useMutation(orpc.admin.settings.saveChat.mutationOptions());
  const test = useMutation(orpc.admin.settings.testChat.mutationOptions());
  const reveal = useMutation(orpc.admin.settings.revealChatHashKey.mutationOptions());
  const rooms = useMutation(orpc.admin.settings.createChatRooms.mutationOptions());
  const handover = useMutation(orpc.admin.settings.chatHandover.mutationOptions());
  const [form, setForm] = useState<Form | null>(null);
  const [shownKey, setShownKey] = useState<string | null>(null);
  const [newAdmin, setNewAdmin] = useState("");

  useEffect(() => {
    if (stored.data && !form) setForm(toForm(stored.data));
  }, [stored.data, form]);
  const running = !!stored.data?.job?.running;
  useEffect(() => setPolling(running), [running]);

  const s = stored.data;
  if (!s || !form)
    return stored.isError ? (
      <ErrorState error={stored.error} onRetry={() => stored.refetch()} />
    ) : (
      <div className="rounded-2xl bg-white ring-1 ring-malam/[0.07]">
        <ListSkeleton label="pengaturan chat" count={3} />
      </div>
    );

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm({ ...form, [k]: v });
  const dirty =
    JSON.stringify({ ...form, adminToken: "", hashKey: "", dbUrl: "" }) !==
      JSON.stringify(toForm(s)) ||
    !!form.adminToken ||
    !!form.hashKey ||
    !!form.dbUrl;

  async function persist(extra: Partial<Record<"adminToken" | "hashKey" | "dbUrl", string>> = {}) {
    if (!form) return;
    try {
      const saved = await save.mutateAsync({
        enabled: form.enabled,
        serverUrl: form.serverUrl.trim(),
        serverName: form.serverName.trim(),
        clientUrl: form.clientUrl.trim(),
        adminToken: form.adminToken.trim() || undefined,
        hashKey: form.hashKey.trim() || undefined,
        dbUrl: form.dbUrl.trim() || undefined,
        ...extra,
      });
      qc.setQueryData(orpc.admin.settings.chat.queryKey(), saved);
      setForm(toForm(saved));
      setShownKey(null);
      test.reset();
      toast.show("Pengaturan chat disimpan.");
    } catch (e) {
      toast.show(apiErrorMessage(e));
    }
  }

  async function toggleKey() {
    if (shownKey) return setShownKey(null);
    setShownKey((await reveal.mutateAsync({})).hashKey);
  }

  async function startJob(run: () => Promise<ChatSettingsView>) {
    try {
      qc.setQueryData(orpc.admin.settings.chat.queryKey(), await run());
      setPolling(true);
    } catch (e) {
      toast.show(apiErrorMessage(e));
    }
  }

  const t = test.data;
  const job = s.job;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
      <div className="space-y-6">
        <Card
          icon={Server}
          title="Homeserver Matrix"
          subtitle="Server chat dan akun admin pengelola"
        >
          <Switch
            checked={form.enabled}
            onChange={(v) => set("enabled", v)}
            label="Pakai pengaturan di bawah"
            hint="Bila dimatikan, chat memakai MATRIX_* dari pengaturan server; bila keduanya kosong, menu Chat tidak aktif."
          />
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field
              label="Alamat homeserver"
              htmlFor="mx-url"
              hint="URL Synapse, mis. https://matrix.fkdmjakarta.id"
            >
              <input
                id="mx-url"
                value={form.serverUrl}
                onChange={(e) => set("serverUrl", e.target.value)}
                placeholder="https://matrix.fkdmjakarta.id"
                className={inputClass}
              />
            </Field>
            <Field
              label="Nama server"
              htmlFor="mx-name"
              hint="Bagian setelah titik dua di ID, mis. @kode:fkdmjakarta.id"
            >
              <input
                id="mx-name"
                value={form.serverName}
                onChange={(e) => set("serverName", e.target.value)}
                placeholder="fkdmjakarta.id"
                className={inputClass}
              />
            </Field>
          </div>
          <Field
            label="Token admin"
            htmlFor="mx-token"
            className="mt-4"
            hint={
              s.hasAdminToken
                ? "Tersimpan terenkripsi. Kosongkan untuk tetap memakai yang lama."
                : "Access token akun admin server Synapse."
            }
          >
            <input
              id="mx-token"
              type="password"
              value={form.adminToken}
              onChange={(e) => set("adminToken", e.target.value)}
              placeholder={s.hasAdminToken ? "••••••••••••" : "syt_..."}
              autoComplete="off"
              className={cn(inputClass, "font-mono text-sm")}
            />
          </Field>
          <Field
            label="Database homeserver"
            htmlFor="mx-db"
            optional
            className="mt-4"
            hint={
              s.hasDbUrl
                ? "Tersimpan terenkripsi. Dipakai untuk jumlah pesan belum dibaca."
                : "Akses baca ke database Synapse untuk badge pesan belum dibaca. Kosong: tanpa angka."
            }
          >
            <input
              id="mx-db"
              type="password"
              value={form.dbUrl}
              onChange={(e) => set("dbUrl", e.target.value)}
              placeholder={
                s.hasDbUrl ? "••••••••••••" : "postgres://pembaca:sandi@host:5432/synapse"
              }
              autoComplete="off"
              className={cn(inputClass, "font-mono text-sm")}
            />
          </Field>
        </Card>

        <Card
          icon={MessagesSquare}
          title="Klien chat"
          subtitle="FKDM Web Chat (Element) dan kunci login"
        >
          <Field
            label="Alamat klien chat"
            htmlFor="mx-client"
            hint="Element yang punya halaman /silent-login, mis. https://chat.fkdmjakarta.id"
          >
            <input
              id="mx-client"
              value={form.clientUrl}
              onChange={(e) => set("clientUrl", e.target.value)}
              placeholder="https://chat.fkdmjakarta.id"
              className={inputClass}
            />
          </Field>
          <div className="mt-4">
            <p className="text-sm font-bold text-malam">Kunci login (hash)</p>
            <p className="mt-0.5 text-xs text-tinta/60">
              Harus sama persis dengan kunci di konfigurasi klien chat, agar klien menerima tautan
              masuk dari FKDM.
            </p>
            {s.hasHashKey && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-xl bg-krem/60 px-4 py-2.5 font-mono text-sm text-malam ring-1 ring-malam/10">
                  {shownKey ?? "••••••••••••••••••••••••"}
                </code>
                <button type="button" onClick={toggleKey} className={buttonClass.secondary}>
                  {reveal.isPending ? (
                    <Spinner className="size-4" />
                  ) : shownKey ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                  {shownKey ? "Sembunyikan" : "Tampilkan"}
                </button>
                {shownKey && (
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard?.writeText(shownKey).catch(() => {});
                      toast.show("Kunci disalin.");
                    }}
                    className={buttonClass.secondary}
                  >
                    <Copy className="size-4" aria-hidden="true" /> Salin
                  </button>
                )}
              </div>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                type="password"
                value={form.hashKey}
                onChange={(e) => set("hashKey", e.target.value)}
                placeholder={
                  s.hasHashKey ? "Isi untuk mengganti kunci" : "Tempel kunci dari klien chat"
                }
                autoComplete="off"
                className={cn(inputClass, "min-w-56 flex-1 py-2.5 font-mono text-sm")}
              />
              <button
                type="button"
                onClick={() => {
                  const k = randomKey();
                  set("hashKey", k);
                  setShownKey(k);
                }}
                className={buttonClass.secondary}
              >
                <KeyRound className="size-4" aria-hidden="true" /> Buat kunci baru
              </button>
            </div>
            {form.hashKey && (
              <p className="mt-2 flex items-start gap-2 rounded-xl bg-emas/15 px-3 py-2 text-xs text-malam">
                <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                Kunci baru juga harus dipasang di konfigurasi klien chat. Sebelum itu, membuka chat
                dari FKDM akan gagal.
              </p>
            )}
          </div>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={!dirty || save.isPending}
              onClick={() => persist()}
              className={buttonClass.primary}
            >
              {save.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              Simpan pengaturan
            </button>
          </div>
        </Card>

        <Card
          icon={LayoutGrid}
          title="Ruang wilayah"
          subtitle="Satu ruang per provinsi, kota, kecamatan, kelurahan"
        >
          <p className="text-sm text-tinta/75">
            Membuat ruang untuk wilayah yang belum punya. Ruang yang sudah ada tidak diubah. Anggota
            dimasukkan otomatis saat membuka chat pertama kali.
          </p>
          <button
            type="button"
            disabled={running || rooms.isPending || s.source === "none"}
            onClick={() => startJob(() => rooms.mutateAsync({}))}
            className={cn(buttonClass.secondary, "mt-3")}
          >
            {rooms.isPending ? (
              <Spinner className="size-4" />
            ) : (
              <RefreshCw className="size-4" aria-hidden="true" />
            )}
            Buat ruang yang belum ada
          </button>
        </Card>

        <Card
          icon={UserCog}
          title="Ganti akun admin"
          subtitle="Serah terima tanpa kehilangan kendali ruang"
        >
          <ol className="list-decimal space-y-1 pl-5 text-sm text-tinta/75">
            <li>Buat akun admin baru di homeserver dan ambil access token-nya.</li>
            <li>
              Selagi token admin lama masih tersimpan, isi ID admin baru lalu jalankan serah terima.
            </li>
            <li>Setelah selesai, simpan token admin baru di atas lalu klik Uji koneksi.</li>
            <li>Terakhir, nonaktifkan akun admin lama di homeserver.</li>
          </ol>
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              value={newAdmin}
              onChange={(e) => setNewAdmin(e.target.value)}
              placeholder={`@admin-baru:${s.serverName || "server"}`}
              className={cn(inputClass, "min-w-56 flex-1 py-2.5 font-mono text-sm")}
            />
            <button
              type="button"
              disabled={
                !newAdmin.startsWith("@") || running || handover.isPending || s.source === "none"
              }
              onClick={() => startJob(() => handover.mutateAsync({ userId: newAdmin.trim() }))}
              className={buttonClass.secondary}
            >
              {handover.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <UserCog className="size-4" aria-hidden="true" />
              )}
              Jalankan serah terima
            </button>
          </div>
        </Card>
      </div>

      <div className="space-y-4">
        <div
          className={cn(
            "flex items-start gap-3 rounded-2xl px-4 py-3.5 text-sm ring-1",
            s.source === "none"
              ? "bg-emas/15 text-malam ring-emas/40"
              : "bg-kelapa/10 text-[#1d6b4c] ring-kelapa/25",
          )}
        >
          <MessagesSquare className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            {s.source === "settings"
              ? "Chat aktif memakai pengaturan di halaman ini."
              : s.source === "env"
                ? "Chat aktif memakai MATRIX_* dari pengaturan server."
                : "Chat belum aktif. Isi pengaturan, simpan, lalu uji."}
          </span>
        </div>

        <div className="rounded-2xl bg-white p-4 ring-1 ring-malam/[0.07]">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold text-malam">Pemeriksaan</p>
            <button
              type="button"
              disabled={test.isPending || s.source === "none" || dirty}
              onClick={() => test.mutate({})}
              className={buttonClass.secondary}
            >
              {test.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <PlugZap className="size-4" aria-hidden="true" />
              )}
              Uji koneksi
            </button>
          </div>
          {dirty && (
            <p className="mt-2 text-xs text-tinta/60">Simpan perubahan dulu sebelum menguji.</p>
          )}
          {t && (
            <>
              <p
                className={cn(
                  "mt-3 flex items-start gap-2 rounded-xl px-3 py-2 text-sm",
                  t.ok ? "bg-kelapa/10 text-[#1d6b4c]" : "bg-ondel/[0.07] text-ondel-2",
                )}
              >
                {t.ok ? (
                  <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                ) : (
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                )}
                {t.message}
              </p>
              <dl className="mt-3 divide-y divide-malam/[0.06] text-xs">
                {(
                  [
                    [
                      "Admin",
                      t.admin ? `${t.admin.userId}${t.admin.isAdmin ? "" : " (bukan admin)"}` : "-",
                      t.admin?.isAdmin,
                    ],
                    ["Synapse", t.version ?? "-", !!t.version],
                    [
                      "Ruang wilayah",
                      t.rooms ? `${t.rooms.existing} dari ${t.rooms.regions}` : "-",
                      t.rooms ? t.rooms.existing >= t.rooms.regions : undefined,
                    ],
                    [
                      "Database",
                      t.db === null ? "tidak diatur" : t.db ? "terbaca" : "gagal",
                      t.db ?? undefined,
                    ],
                    [
                      "Klien chat",
                      t.client === null ? "-" : t.client ? "menjawab" : "tidak menjawab",
                      t.client ?? undefined,
                    ],
                  ] as [string, string, boolean | undefined][]
                ).map(([k, v, good]) => (
                  <div key={k} className="flex items-center justify-between gap-3 py-2">
                    <dt className="text-tinta/60">{k}</dt>
                    <dd
                      className={cn(
                        "truncate font-semibold",
                        good === true
                          ? "text-[#1d6b4c]"
                          : good === false
                            ? "text-ondel-2"
                            : "text-malam",
                      )}
                    >
                      {v}
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </div>

        {job && (
          <div className="rounded-2xl bg-white p-4 ring-1 ring-malam/[0.07]">
            <p className="font-bold text-malam">
              {job.kind === "rooms" ? "Membuat ruang wilayah" : "Serah terima admin"}
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-malam/10">
              <div
                className="h-full rounded-full bg-emas transition-all"
                style={{ width: `${job.total ? Math.round((job.done / job.total) * 100) : 100}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-tinta/70 tabular-nums">
              {job.done} dari {job.total}
              {job.running ? "" : " · selesai"}
            </p>
            <p className="mt-1 text-sm text-malam">{job.message}</p>
          </div>
        )}

        <details className="group rounded-2xl bg-white p-4 ring-1 ring-malam/[0.07]">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-bold text-malam">
            <BookOpen className="size-4" aria-hidden="true" /> Panduan menyiapkan chat
          </summary>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-tinta/75">
            <li>
              Pasang Synapse di server (mis. <code>matrix.fkdmjakarta.id</code>). Matikan
              pendaftaran publik dan federasi; arahkan penyedia sandi REST ke{" "}
              <code className="break-all">{"{API}"}/matrix/check-password</code>.
            </li>
            <li>
              Buat akun admin (<code>register_new_matrix_user -a</code>), masuk sekali, salin access
              token-nya ke Token admin.
            </li>
            <li>
              Pasang FKDM Web Chat (Element dengan halaman <code>/silent-login</code>) di mis.{" "}
              <code>chat.fkdmjakarta.id</code>. Klik Buat kunci baru, simpan, lalu tampilkan dan
              salin kuncinya ke konfigurasi klien.
            </li>
            <li>
              Opsional: buat pengguna database baca-saja untuk Synapse dan isi Database homeserver.
            </li>
            <li>Aktifkan, simpan, Uji koneksi, lalu Buat ruang yang belum ada.</li>
            <li>Buka menu Chat dari akun petugas dan pelapor untuk memastikan.</li>
          </ol>
        </details>
      </div>
      <Toast message={toast.message} />
    </div>
  );
}
