import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { inputClass } from "./form";

const CHEVRON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230b1736' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")";

/** Native select styled like the other inputs, with a chevron. */
export function Select({ className, style, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        inputClass,
        "appearance-none bg-[length:14px] bg-[right_0.75rem_center] bg-no-repeat py-2.5 pr-9 text-sm",
        className,
      )}
      style={{ backgroundImage: CHEVRON, ...style }}
      {...props}
    />
  );
}
