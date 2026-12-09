import type { Notification } from "@fkdm/shared";
import {
  AlarmClock,
  Bell,
  CircleCheck,
  CircleX,
  FilePlus2,
  Megaphone,
  MessageSquare,
  Send,
  TrendingUp,
  UserRoundCheck,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** Icon and colour per notification kind (types are written in apps/api/src/report-notify.ts). */
function look(n: Notification) {
  switch (n.type) {
    case "spike":
      return { Icon: TrendingUp, tone: "bg-emas text-malam" };
    case "report_escalated":
      return { Icon: AlarmClock, tone: "bg-ondel text-white" };
    case "area_alert":
      return { Icon: Megaphone, tone: "bg-emas text-malam" };
    case "report_urgent":
      return { Icon: Zap, tone: "bg-ondel text-white" };
    case "report_new":
      return { Icon: FilePlus2, tone: "bg-malam text-emas" };
    case "report_comment":
      return { Icon: MessageSquare, tone: "bg-emas/20 text-malam" };
    case "report_assigned":
      return { Icon: UserRoundCheck, tone: "bg-malam text-emas" };
    case "report_submitted":
      return { Icon: Send, tone: "bg-malam/[0.07] text-malam" };
    case "report_reviewed":
      return n.title.endsWith("ditolak")
        ? { Icon: CircleX, tone: "bg-ondel/10 text-ondel-2" }
        : { Icon: CircleCheck, tone: "bg-kelapa/12 text-[#1d6b4c]" };
    default:
      return { Icon: Bell, tone: "bg-malam text-emas" };
  }
}

export function NotificationIcon({ n, size = "md" }: { n: Notification; size?: "sm" | "md" }) {
  const { Icon, tone } = look(n);
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full",
        size === "sm" ? "size-8" : "size-10",
        tone,
      )}
    >
      <Icon className={size === "sm" ? "size-4" : "size-5"} aria-hidden="true" />
    </span>
  );
}
