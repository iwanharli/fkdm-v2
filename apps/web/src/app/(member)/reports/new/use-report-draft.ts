"use client";

import { useEffect, useState } from "react";
import { type UseFormReturn, useWatch } from "react-hook-form";
import { clearDraftFiles, loadDraftFiles, saveDraftFiles } from "@/lib/draft-files";
import { readStored, writeStored } from "@/lib/stored-state";
import { emptyForm, type ReportForm } from "./form-schema";

/** An unsent report kept on this device, so a closed tab or lost connection costs nothing. */
type Draft = {
  values: ReportForm;
  categoryPath: string[];
  step: number;
  key: string;
  savedAt: number;
};

/** The wizard state outside the form that a draft also keeps. */
export type DraftExtras = { categoryPath: string[]; step: number; files: File[] };

/**
 * Saves the report being written (text in localStorage, photos in IndexedDB) and restores it on
 * the next visit. The GPS position is never restored: it must be fresh, so a restored draft
 * reopens at the location step at the latest. Also owns the submission key: the same key goes
 * with every resend of this draft, so the server never stores it twice.
 */
export function useReportDraft({
  userId,
  form,
  extras,
  onRestore,
  paused,
}: {
  userId: string;
  form: UseFormReturn<ReportForm>;
  extras: DraftExtras;
  onRestore: (extras: DraftExtras) => void;
  /** The report was sent: stop saving. */
  paused: boolean;
}) {
  const name = `report-draft:${userId}`;
  const [submissionKey, setSubmissionKey] = useState(() => crypto.randomUUID());
  const [ready, setReady] = useState(false);
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const values = useWatch({ control: form.control });
  const { categoryPath, step, files } = extras;

  // biome-ignore lint/correctness/useExhaustiveDependencies: restore once on mount
  useEffect(() => {
    const draft = readStored<Draft | null>(name, null);
    if (!draft) {
      setReady(true);
      return;
    }
    form.reset({ ...emptyForm(), ...draft.values, reporterLocation: null });
    setSubmissionKey(draft.key);
    setRestoredAt(draft.savedAt);
    loadDraftFiles(name).then((saved) => {
      onRestore({ categoryPath: draft.categoryPath, step: Math.min(draft.step, 2), files: saved });
      setReady(true);
    });
  }, []);

  const hasContent =
    categoryPath.length > 0 ||
    !!values.title ||
    !!values.description ||
    !!values.locationText ||
    files.length > 0;
  // `values` only triggers the save; the draft itself is read in full from the form.
  // biome-ignore lint/correctness/useExhaustiveDependencies: save after every change
  useEffect(() => {
    if (!ready || paused || !hasContent) return;
    const t = setTimeout(() => {
      const now = Date.now();
      writeStored(name, {
        values: { ...form.getValues(), reporterLocation: null },
        categoryPath,
        step,
        key: submissionKey,
        savedAt: now,
      } satisfies Draft);
      setSavedAt(now);
    }, 600);
    return () => clearTimeout(t);
  }, [ready, paused, hasContent, values, categoryPath, step, submissionKey, name]);

  useEffect(() => {
    if (ready && !paused) saveDraftFiles(name, files);
  }, [ready, paused, files, name]);

  /** Forget the draft (sent, or started over); the next report gets a new key. */
  function discard() {
    writeStored(name, null);
    clearDraftFiles(name);
    setSubmissionKey(crypto.randomUUID());
    setRestoredAt(null);
    setSavedAt(null);
  }

  return { submissionKey, restoredAt, savedAt, discard };
}
