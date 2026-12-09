"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Modal built on the native <dialog>: the browser handles focus trapping, Esc and the backdrop layer.
 * Clicking the backdrop closes it too.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby="dialog-title"
      className={cn(
        "m-auto w-[calc(100%-2rem)] rounded-3xl bg-white p-0 text-tinta shadow-2xl backdrop:bg-malam/60 backdrop:backdrop-blur-sm",
        size === "sm" ? "max-w-md" : size === "lg" ? "max-w-3xl" : "max-w-xl",
      )}
    >
      {open && (
        <div className="flex max-h-[85dvh] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-malam/[0.07] px-6 py-5">
            <div>
              <h2 id="dialog-title" className="text-lg font-extrabold text-malam">
                {title}
              </h2>
              {description && <p className="mt-1 text-sm text-tinta/70">{description}</p>}
            </div>
            <button type="button" onClick={onClose} className="rounded-full p-2 text-tinta/70 hover:bg-malam/5 hover:text-malam" aria-label="Tutup">
              <X className="size-4" />
            </button>
          </div>
          <div className="scroll-quiet overflow-y-auto px-6 py-5">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-malam/[0.07] px-6 py-4">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

export const buttonClass = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-xl bg-malam px-5 py-2.5 text-sm font-bold text-white transition hover:bg-malam-2 disabled:opacity-60",
  secondary:
    "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-malam ring-1 ring-malam/15 transition hover:bg-malam/5 disabled:opacity-60",
  danger:
    "inline-flex items-center justify-center gap-2 rounded-xl bg-ondel px-5 py-2.5 text-sm font-bold text-white transition hover:bg-ondel-2 disabled:opacity-60",
};

/** Yes/no question before an action that is hard to undo. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  danger = false,
  pending = false,
  error,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  pending?: boolean;
  error?: string;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button type="button" className={buttonClass.secondary} onClick={onClose}>
            Batal
          </button>
          <button type="button" className={danger ? buttonClass.danger : buttonClass.primary} onClick={onConfirm} disabled={pending}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="text-sm leading-relaxed text-tinta/75">{description}</div>
      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-ondel">
          {error}
        </p>
      )}
    </Dialog>
  );
}
