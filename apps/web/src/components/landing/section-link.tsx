"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { handOver, takeOnce } from "@/lib/stored-state";

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  // Keyboard and screen-reader users continue from the section they asked for.
  if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
}

/**
 * A link to a section of the home page that keeps the URL clean (no #hash): it scrolls there,
 * or opens the home page first and scrolls once it has loaded.
 */
export function SectionLink({
  id,
  className,
  children,
  onNavigate,
}: {
  id: string;
  className?: string;
  children: ReactNode;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  return (
    <a
      href="/"
      className={className}
      onClick={(e) => {
        e.preventDefault();
        onNavigate?.();
        // Read on click, not render: keeps pages that use this link statically renderable.
        if (window.location.pathname === "/") scrollToSection(id);
        else {
          handOver("scrollTo", id);
          router.push("/");
        }
      }}
    >
      {children}
    </a>
  );
}

/** On the home page: finish a SectionLink clicked on another page. */
export function ScrollOnArrive() {
  useEffect(() => {
    const id = takeOnce("scrollTo");
    if (id) requestAnimationFrame(() => scrollToSection(id));
  }, []);
  return null;
}
