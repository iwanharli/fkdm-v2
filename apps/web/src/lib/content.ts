// Public content for server components, cached a few minutes so an edit by a superadmin shows
// up soon without each visitor hitting the API.
import { cacheLife } from "next/cache";
import { api } from "@/lib/api";

/** A published page, "missing" for an unknown slug, or "error" when the API is unreachable. */
export async function getPage(slug: string) {
  "use cache";
  cacheLife("minutes");
  try {
    return await api.content.page({ slug });
  } catch (error) {
    return (error as { code?: string }).code === "NOT_FOUND"
      ? ("missing" as const)
      : ("error" as const);
  }
}

export async function getHelp() {
  "use cache";
  cacheLife("minutes");
  return api.content.help().catch(() => null);
}
