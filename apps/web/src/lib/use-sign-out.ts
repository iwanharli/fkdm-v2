"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "./auth";
import { clearStored } from "./stored-state";

/** Signs out and returns to the login page. */
export function useSignOut() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  async function signOut() {
    setPending(true);
    await authClient.signOut().catch(() => {});
    clearStored();
    router.replace("/login");
  }
  return { signOut, pending };
}
