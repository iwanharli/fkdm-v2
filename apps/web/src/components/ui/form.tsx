import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const inputClass =
  "w-full rounded-xl border border-malam/15 bg-white px-4 py-3 text-[15px] text-tinta shadow-[0_1px_0_rgba(11,23,54,0.04)] transition outline-none placeholder:text-tinta/35 hover:border-malam/30 focus:border-emas focus:ring-4 focus:ring-emas/25 aria-invalid:border-ondel aria-invalid:ring-ondel/15 disabled:opacity-60 dark:border-white/15 dark:bg-night-2 dark:text-white/90 dark:placeholder:text-white/35 dark:hover:border-white/30";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  optional,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <label htmlFor={htmlFor} className="flex items-baseline gap-2 text-sm font-bold text-malam dark:text-white">
        {label}
        {optional && <span className="text-xs font-medium text-tinta/70 dark:text-white/70">opsional</span>}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-sm font-medium text-ondel">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs leading-relaxed text-tinta/65 dark:text-white/70">{hint}</p>
      )}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(inputClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(inputClass, "min-h-28 resize-y leading-relaxed", className)} {...props} />;
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5 animate-spin", className)} aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
