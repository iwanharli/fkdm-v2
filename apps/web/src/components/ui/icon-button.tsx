import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Small square icon action for table rows; the label doubles as tooltip and accessible name. */
export function IconButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** Red on hover, for removing things. */
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={cn(
        "flex size-8 items-center justify-center rounded-lg text-tinta/65 transition disabled:pointer-events-none disabled:opacity-30",
        danger ? "hover:bg-ondel/10 hover:text-ondel" : "hover:bg-malam/5 hover:text-malam",
      )}
    >
      {children}
    </button>
  );
}
