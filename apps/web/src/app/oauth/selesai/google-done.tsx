"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { googleErrorMessage } from "@/lib/auth";

/**
 * Where Google sends people back. In the linking popup it tells the opener the result and
 * closes; after a full-page sign-in that failed it shows why. The ?error the auth server adds
 * is read once and removed from the address bar (routes stay clean).
 */
export function GoogleDone() {
  const [message, setMessage] = useState<string | null>(null);
  // Read once: the effect runs twice in dev, and the second run would see the cleaned URL
  // (no ?error) and bounce to /login before the message could be read.
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    const error = new URLSearchParams(window.location.search).get("error");
    window.history.replaceState(null, "", window.location.pathname);
    if (window.opener && window.opener !== window) {
      window.opener.postMessage({ type: "fkdm-google", error }, window.location.origin);
      window.close();
      return;
    }
    if (!error) {
      window.location.replace("/login");
      return;
    }
    setMessage(googleErrorMessage(error));
  }, []);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-krem p-6">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center ring-1 ring-malam/10">
        <h1 className="text-xl font-extrabold text-malam">
          {message ? "Login Google gagal" : "Menghubungkan akun Google…"}
        </h1>
        {message && (
          <>
            <p className="mt-3 text-tinta/70">{message}</p>
            <Link
              href="/login"
              className="mt-6 inline-flex rounded-xl bg-malam px-5 py-3 font-bold text-white"
            >
              Kembali ke halaman masuk
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
