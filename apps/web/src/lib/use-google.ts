import { useQuery } from "@tanstack/react-query";
import { orpc } from "./api";

/** Public sign-in options set by the superadmin (Google, Turnstile, Sentry), from the server. */
export function useSignInOptions() {
  return useQuery({ ...orpc.signInOptions.queryOptions(), staleTime: 5 * 60_000 });
}

/**
 * Whether Google sign-in and linking are on: the superadmin sets it up under Pengaturan sistem ›
 * Login Google, so it is asked from the server instead of being fixed at build time.
 */
export function useGoogleEnabled() {
  return useSignInOptions().data?.google ?? false;
}
