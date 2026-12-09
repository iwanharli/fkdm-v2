"use client";

import { avatarPresetOf } from "@fkdm/shared";
import { useState } from "react";
import { API_URL } from "@/lib/auth";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PresetArt } from "./avatar-presets";

/** Frame and badge color per role, so who is who shows at a glance. */
export const ROLE_COLOR: Record<string, { ring: string; badge: string }> = {
  superadmin: { ring: "#f5b82e", badge: "bg-[#f5b82e] text-malam" },
  admin: { ring: "#d62839", badge: "bg-[#d62839] text-white" },
  viewer: { ring: "#3b82f6", badge: "bg-[#3b82f6] text-white" },
  member: { ring: "#2fc28a", badge: "bg-[#2fc28a] text-malam" },
};

/**
 * Profile photo, a system avatar ("avatar:<id>"), or the initials on gold when there is none
 * (or the photo fails to load).
 */
export function Avatar({
  name,
  image,
  className,
  userRole: role,
  ring = 2,
}: {
  name: string;
  image: string | null | undefined;
  className?: string;
  /** Draws a frame in the role's color, `ring` px wide, with a white gap inside. */
  userRole?: string;
  ring?: number;
}) {
  const color = role ? ROLE_COLOR[role]?.ring : undefined;
  const [failed, setFailed] = useState<string | null>(null);
  const preset = avatarPresetOf(image);
  const src = image && !preset && failed !== image ? `${API_URL}${image}` : null;
  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-emas font-extrabold text-malam",
        className,
      )}
      style={color ? { boxShadow: `0 0 0 2px #fff, 0 0 0 ${2 + ring}px ${color}` } : undefined}
    >
      {preset ? (
        <PresetArt preset={preset} className="size-full" />
      ) : src ? (
        // biome-ignore lint/performance/noImgElement: private, cookie-authenticated file from the API
        <img
          src={src}
          alt=""
          className="size-full object-cover"
          onError={() => setFailed(image ?? null)}
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}
