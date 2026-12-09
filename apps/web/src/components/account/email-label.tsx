import { isPlaceholderEmail } from "@fkdm/shared";
import { cn } from "@/lib/utils";

/** An account email, or a "not set" badge for the placeholder given to accounts without one. */
export function EmailLabel({
  email,
  className,
  badgeClassName,
}: {
  email: string | null | undefined;
  className?: string;
  /** For dark backgrounds, e.g. the identity card. */
  badgeClassName?: string;
}) {
  if (email && !isPlaceholderEmail(email)) return <span className={className}>{email}</span>;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full bg-[#d97706]/12 px-2 py-0.5 text-xs font-bold text-[#b45309]",
        badgeClassName,
      )}
    >
      Email belum diatur
    </span>
  );
}
