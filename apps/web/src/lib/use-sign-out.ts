"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "./auth";

/** Signs out and returns to the login page. */
export function useSignOut() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  async function signOut() {
    setPending(true);
    await authClient.signOut().catch(() => {});
    router.replace("/login");
  }
  return { signOut, pending };
}
