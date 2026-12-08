import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Reveal } from "./motion";

export function SectionHeading({
  eyebrow,
  title,
  children,
  dark = false,
  className,
}: {
  eyebrow: string;
  title: ReactNode;
  children?: ReactNode;
  dark?: boolean;
  className?: string;
}) {
  return (
    <Reveal className={cn("mx-auto max-w-3xl text-center", className)}>
      <p
        className={cn(
          "inline-flex items-center gap-3 text-xs font-bold tracking-[0.25em] uppercase",
          dark ? "text-emas" : "text-ondel dark:text-emas",
        )}
      >
        <span className={cn("h-px w-8", dark ? "bg-emas/60" : "bg-ondel/50 dark:bg-emas/60")} />
        {eyebrow}
        <span className={cn("h-px w-8", dark ? "bg-emas/60" : "bg-ondel/50 dark:bg-emas/60")} />
      </p>
      <h2
        className={cn(
          "mt-4 text-3xl leading-tight font-extrabold tracking-tight text-balance sm:text-5xl",
          dark ? "text-white" : "text-malam dark:text-white",
        )}
      >
        {title}
      </h2>
      {children && (
        <p
          className={cn(
            "mt-5 text-base leading-relaxed text-pretty sm:text-lg",
            dark ? "text-white/70" : "text-tinta/70 dark:text-white/65",
          )}
        >
          {children}
        </p>
      )}
    </Reveal>
  );
}

/** Italic serif accent used inside headings. */
export function Accent({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("font-serif font-normal italic", className)}>{children}</span>;
}
