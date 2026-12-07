import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** White content card used across the staff and volunteer pages. */
export function Card({
  title,
  subtitle,
  action,
  flush = false,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  /** No padding around the body, e.g. for a map that fills the card. */
  flush?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-3xl bg-white ring-1 ring-malam/[0.07] shadow-[0_20px_50px_-40px_rgba(11,23,54,0.5)]",
        className,
      )}
    >
      <div className={cn("flex flex-wrap items-start justify-between gap-3 px-6 pt-5", flush && "pb-5")}>
        <div>
          <h2 className="font-extrabold text-malam">{title}</h2>
          {subtitle && <p className="text-xs text-tinta/55">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className={flush ? "" : "p-6 pt-4"}>{children}</div>
    </section>
  );
}
