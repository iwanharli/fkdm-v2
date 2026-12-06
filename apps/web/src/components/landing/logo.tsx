import Image from "next/image";
import { cn } from "@/lib/utils";

/** Official FKDM DKI badge (from the v1 portal, public/logo-fkdm-dki.png, 284x335). */
export function FkdmLogo({
  className,
  preload = false,
}: {
  className?: string;
  preload?: boolean;
}) {
  return (
    <Image
      src="/logo-fkdm-dki.png"
      alt="Logo FKDM DKI"
      width={284}
      height={335}
      preload={preload}
      className={cn("h-11 w-auto drop-shadow-[0_4px_10px_rgba(0,0,0,0.35)]", className)}
    />
  );
}
