import { API_URL } from "@/lib/auth";

/**
 * Downloads a file the API generates (PDF, Excel, CSV) with the session cookie, so the page can
 * show progress and the API's error message instead of a blank tab.
 */
export async function downloadFromApi(path: string, init?: { body: unknown }): Promise<string> {
  const res = await fetch(API_URL + path, {
    credentials: "include",
    ...(init
      ? {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(init.body),
        }
      : {}),
  });
  if (!res.ok) {
    const error = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(error?.message ?? "Berkas gagal dibuat. Coba lagi.");
  }
  const name =
    /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "unduhan";
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return name;
}

/** POSTs JSON to a REST route of the API (not oRPC) and returns its JSON answer. */
export async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(API_URL + path, {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!res.ok || !data) throw new Error(data?.message ?? "Data gagal dimuat. Coba lagi.");
  return data;
}
