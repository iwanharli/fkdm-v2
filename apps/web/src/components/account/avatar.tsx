"use client";

import { avatarPresetOf } from "@fkdm/shared";
import { useState } from "react";
import { API_URL } from "@/lib/auth";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PresetArt } from "./avatar-presets";

/**
 * Profile photo, a system avatar ("avatar:<id>"), or the initials on gold when there is none
 * (or the photo fails to load).
 */
export function Avatar({
  name,
  image,
  className,
}: {
  name: string;
  image: string | null | undefined;
  className?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const preset = avatarPresetOf(image);
  const src = image && !preset && failed !== image ? `${API_URL}${image}` : null;
  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-emas font-extrabold text-malam",
        className,
      )}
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
