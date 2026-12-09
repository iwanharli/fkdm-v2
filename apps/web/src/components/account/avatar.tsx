"use client";

import { useState } from "react";
import { API_URL } from "@/lib/auth";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Profile photo, or the initials on gold when there is none (or it fails to load). */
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
  const src = image && failed !== image ? `${API_URL}${image}` : null;
  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-emas font-extrabold text-malam",
        className,
      )}
    >
      {src ? (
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
