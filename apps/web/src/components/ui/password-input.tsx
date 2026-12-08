"use client";

import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { type ComponentProps, useState } from "react";
import { passwordStrength } from "@/lib/password-strength";
import { cn } from "@/lib/utils";
import { Input } from "./form";

/** Password field with a lock icon and a show/hide toggle. */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<typeof Input>, "type">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <LockKeyhole
        className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-tinta/35 dark:text-white/35"
        aria-hidden="true"
      />
      <Input {...props} type={show ? "text" : "password"} className={cn("px-12", className)} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1.5 text-tinta/45 transition hover:bg-malam/5 hover:text-malam dark:text-white/45 dark:hover:bg-white/10 dark:hover:text-white"
        aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
      >
        {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </div>
  );
}

const TONES = ["bg-ondel", "bg-ondel", "bg-emas", "bg-kelapa", "bg-kelapa"];

/** Four-segment meter under a new-password field. */
export function StrengthMeter({ password }: { password: string }) {
  if (!password) return null;
  const { score, label } = passwordStrength(password);
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors",
              score >= i ? TONES[score] : "bg-malam/10",
            )}
          />
        ))}
      </div>
      <p className="mt-1 text-xs text-tinta/60 dark:text-white/60">
        Kekuatan: <b className="text-malam dark:text-white">{label}</b>
      </p>
    </div>
  );
}
