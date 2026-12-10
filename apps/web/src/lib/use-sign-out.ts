"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { forgetChatSession } from "@/components/chat/use-chat";
import { authClient } from "./auth";
import { clearStored } from "./stored-state";

/** Signs out and returns to the login page. */
export function useSignOut() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  async function signOut() {
    setPending(true);
    await authClient.signOut().catch(() => {});
    clearStored();
    forgetChatSession();
    router.replace("/login");
    // Forget this account's data, so the next account never sees it and the shells do not
    // start from a stale "signed out" answer after the next sign-in.
    queryClient.clear();
  }
  return { signOut, pending };
}
