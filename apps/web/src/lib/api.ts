import { createApiClient } from "@fkdm/api-client";

export const { client: api, orpc } = createApiClient(
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000",
);

/** The message to show for a failed API call: the first validation issue, else the error text. */
export function apiErrorMessage(error: unknown, fallback = "Gagal menyimpan. Coba lagi.") {
  const e = error as { message?: string; data?: { issues?: { message: string }[] } };
  return e.data?.issues?.[0]?.message ?? e.message ?? fallback;
}
