import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * White content card with a title bar set apart from the body. `tone="navy"`: the staff panel's
 * navy bar; default: a cool blue-grey bar (set apart from the cream page) with the icon in a navy
 * tile (pelapor pages, account).
 */
export function Card({
  title,
  subtitle,
  icon: Icon,
  action,
  tone = "plain",
  busy = false,
  flush = false,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  tone?: "plain" | "navy";
  /** New data is loading: the card stays, a thin bar sweeps under its title. */
  busy?: boolean;
  /** No padding around the body, e.g. for a map or table that fills the card. */
  flush?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const navy = tone === "navy";
  return (
    <section
      className={cn(
        "appear flex flex-col overflow-hidden bg-white ring-1 ring-malam/[0.07]",
        navy
          ? "rounded-2xl shadow-[0_2px_8px_rgba(11,31,69,0.08)]"
          : "rounded-3xl shadow-[0_20px_50px_-40px_rgba(11,23,54,0.5)]",
        className,
      )}
    >
      <div
        className={cn(
          "relative flex flex-wrap items-center justify-between gap-3",
          navy
            ? "min-h-14 bg-malam px-5 py-2.5 text-white"
            : "min-h-16 border-b border-malam/[0.08] bg-[#eef1f7] px-6 py-3.5 dark:border-white/10 dark:from-night dark:to-night-2",
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {Icon &&
            (navy ? (
              <Icon className="size-5 shrink-0 text-emas" aria-hidden="true" />
            ) : (
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-malam text-emas shadow-sm">
                <Icon className="size-[18px]" aria-hidden="true" />
              </span>
            ))}
          <div className="min-w-0">
            <h2
              className={cn(
                "truncate",
                navy ? "font-bold" : "font-extrabold tracking-tight text-malam dark:text-white",
              )}
            >
              {title}
            </h2>
            {subtitle && (
              <p className={cn("text-xs", navy ? "text-white/60" : "text-tinta/55")}>{subtitle}</p>
            )}
          </div>
        </div>
        {action}
        {busy && (
          <span
            className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden"
            role="progressbar"
            aria-label="Memuat data"
          >
            <span className="block h-full w-1/4 animate-card-busy rounded-full bg-emas" />
          </span>
        )}
      </div>
      <div className={cn("flex-1", flush ? "" : navy ? "p-5" : "p-6")}>{children}</div>
    </section>
  );
}
