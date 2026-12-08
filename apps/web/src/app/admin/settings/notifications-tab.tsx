"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Save, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { inputClass, Spinner } from "@/components/ui/form";
import { Toast, useToast } from "@/components/ui/toast";
import { apiErrorMessage, orpc } from "@/lib/api";
import { cn } from "@/lib/utils";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Extra inboxes (e.g. a duty desk) that get an email for every urgent report. */
export function NotificationsTab() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const settings = useQuery(orpc.admin.settings.get.queryOptions());
  const save = useMutation(orpc.admin.settings.saveUrgentEmails.mutationOptions());
  const [emails, setEmails] = useState<string[] | null>(null);
  const [draft, setDraft] = useState("");
  useEffect(() => {
    if (settings.data && !emails) setEmails(settings.data.urgentEmails);
  }, [settings.data, emails]);

  if (!emails)
    return (
      <>
        {settings.isError ? (
          <ErrorState error={settings.error} onRetry={() => settings.refetch()} />
        ) : (
          <div className="rounded-2xl bg-white ring-1 ring-malam/[0.07]">
            <ListSkeleton label="penerima email" count={2} />
          </div>
        )}
      </>
    );

  const value = draft.trim().toLowerCase();
  const invalid = value !== "" && !EMAIL.test(value);
  const add = () => {
    if (!value || invalid || emails.includes(value)) return;
    setEmails([...emails, value]);
    setDraft("");
  };

  return (
    <section className="max-w-3xl rounded-2xl bg-white shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
      <header className="border-b border-malam/[0.07] px-5 py-4">
        <h2 className="font-extrabold text-malam">Email laporan mendesak</h2>
        <p className="text-sm text-tinta/55">
          Admin dan superadmin di wilayah laporan selalu mendapat email untuk laporan mendesak.
          Alamat di bawah ini (mis. piket atau pimpinan) ikut menerima email itu untuk seluruh
          Jakarta.
        </p>
      </header>
      <div className="space-y-4 p-5">
        <ul className="flex flex-wrap gap-2">
          {emails.length === 0 && (
            <li className="text-sm text-tinta/50">Belum ada alamat tambahan.</li>
          )}
          {emails.map((e) => (
            <li
              key={e}
              className="inline-flex items-center gap-1.5 rounded-full bg-malam/[0.06] py-1 pr-1.5 pl-3 text-sm font-semibold text-malam"
            >
              {e}
              <button
                type="button"
                onClick={() => setEmails(emails.filter((x) => x !== e))}
                className="rounded-full p-0.5 text-tinta/50 hover:bg-ondel/10 hover:text-ondel"
                aria-label={`Hapus ${e}`}
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <label className="min-w-0 flex-1">
            <span className="sr-only">Tambah email</span>
            <input
              type="email"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Contoh: nama@jakarta.go.id"
              className={cn(inputClass, invalid && "ring-ondel/50")}
            />
          </label>
          <button
            type="submit"
            className={buttonClass.secondary}
            disabled={!value || invalid || emails.length >= 20}
          >
            <Plus className="size-4" aria-hidden="true" /> Tambah
          </button>
        </form>
        {invalid && <p className="text-xs font-semibold text-ondel">Format email belum benar.</p>}
      </div>
      <footer className="flex items-center justify-end gap-3 border-t border-malam/[0.07] px-5 py-4">
        {save.error && (
          <p role="alert" className="mr-auto text-sm font-semibold text-ondel">
            {apiErrorMessage(save.error)}
          </p>
        )}
        <button
          type="button"
          className={buttonClass.primary}
          disabled={save.isPending}
          onClick={async () => {
            await save.mutateAsync({ emails });
            await queryClient.invalidateQueries({ queryKey: orpc.admin.settings.key() });
            toast.show("Penerima email disimpan.");
          }}
        >
          {save.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <Save className="size-4" aria-hidden="true" />
          )}{" "}
          Simpan
        </button>
      </footer>
      <Toast message={toast.message} />
    </section>
  );
}
