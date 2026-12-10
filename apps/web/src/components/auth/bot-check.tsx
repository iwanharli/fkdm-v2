"use client";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { type Ref, useImperativeHandle, useRef } from "react";
import { useSignInOptions } from "@/lib/use-google";

export type BotCheckHandle = { reset: () => void };

/**
 * Cloudflare Turnstile under a sign-in form, when the superadmin turned it on. Usually it
 * passes by itself; the token goes with the form. Without a site key it renders nothing and
 * `onToken` is never needed (the server does not ask for one either).
 */
export function BotCheck({
  onToken,
  ref,
}: {
  onToken: (token: string | null) => void;
  ref?: Ref<BotCheckHandle>;
}) {
  const siteKey = useSignInOptions().data?.turnstileSiteKey;
  const widget = useRef<TurnstileInstance>(null);
  useImperativeHandle(ref, () => ({
    reset: () => {
      onToken(null);
      widget.current?.reset();
    },
  }));
  if (!siteKey) return null;
  return (
    <Turnstile
      ref={widget}
      siteKey={siteKey}
      onSuccess={onToken}
      onExpire={() => onToken(null)}
      onError={() => onToken(null)}
      options={{ theme: "auto", language: "id", size: "flexible" }}
      className="min-h-[65px]"
    />
  );
}

/** Whether the form must wait for a bot-check token before it can be sent. */
export function useNeedsBotCheck() {
  return !!useSignInOptions().data?.turnstileSiteKey;
}
