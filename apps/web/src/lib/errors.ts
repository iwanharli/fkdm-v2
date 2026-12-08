// What went wrong, in words people can act on. Used by every "could not load" state.

export type ErrorKind =
  | "offline"
  | "unreachable"
  | "unauthorized"
  | "forbidden"
  | "notFound"
  | "server";

export type ErrorInfo = { kind: ErrorKind; title: string; message: string; retry: boolean };

const TEXT: Record<ErrorKind, Omit<ErrorInfo, "kind">> = {
  offline: {
    title: "Anda sedang offline",
    message: "Periksa koneksi internet. Halaman dimuat ulang otomatis begitu tersambung kembali.",
    retry: true,
  },
  unreachable: {
    title: "Server tidak dapat dihubungi",
    message: "Server sedang sibuk atau dalam perbaikan. Coba lagi dalam beberapa saat.",
    retry: true,
  },
  unauthorized: {
    title: "Sesi Anda berakhir",
    message: "Silakan masuk kembali untuk melanjutkan.",
    retry: false,
  },
  forbidden: {
    title: "Anda tidak memiliki akses",
    message: "Halaman atau data ini tidak tersedia untuk peran atau wilayah tugas Anda.",
    retry: false,
  },
  notFound: {
    title: "Data tidak ditemukan",
    message: "Data ini tidak ada, sudah dihapus, atau berada di luar wilayah tugas Anda.",
    retry: false,
  },
  server: {
    title: "Terjadi kesalahan",
    message:
      "Permintaan tidak dapat diproses. Coba lagi; bila terus terjadi, hubungi admin sistem.",
    retry: true,
  },
};

/** oRPC errors carry `code`; a failed fetch is a TypeError; the browser knows when it is offline. */
export function errorKind(
  error: unknown,
  online = typeof navigator === "undefined" || navigator.onLine !== false,
): ErrorKind {
  if (!online) return "offline";
  const e = error as { code?: string; status?: number; message?: string } | null;
  const code = e?.code;
  if (code === "UNAUTHORIZED" || e?.status === 401) return "unauthorized";
  if (code === "FORBIDDEN" || e?.status === 403) return "forbidden";
  if (code === "NOT_FOUND" || e?.status === 404) return "notFound";
  if (
    error instanceof TypeError ||
    /failed to fetch|networkerror|load failed|network request failed/i.test(e?.message ?? "")
  )
    return "unreachable";
  return "server";
}

export const describeError = (error: unknown, online?: boolean): ErrorInfo => {
  const kind = errorKind(error, online);
  return { kind, ...TEXT[kind] };
};

/** Retrying cannot fix these; do not keep the person waiting on them. */
export const isFinalError = (error: unknown) =>
  ["unauthorized", "forbidden", "notFound"].includes(errorKind(error));
