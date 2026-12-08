"use client";

import "./globals.css";

/**
 * Last resort when the root layout itself fails: its own document, no app components (they
 * may be what broke), FKDM colours inline.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;
  return (
    <html lang="id">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#0b1736",
          fontFamily: "system-ui, sans-serif",
          color: "#fff",
        }}
      >
        <title>Terjadi kendala | FKDM Jakarta</title>
        <main style={{ maxWidth: 460, padding: 32, textAlign: "center" }}>
          <p style={{ margin: 0, fontWeight: 800, fontSize: 18 }}>
            FKDM <span style={{ color: "#f5b82e" }}>Jakarta</span>
          </p>
          <h1 style={{ margin: "24px 0 8px", fontSize: 26 }}>Aplikasi mengalami kendala</h1>
          <p style={{ margin: 0, lineHeight: 1.6, color: "rgba(255,255,255,.75)" }}>
            Terjadi kesalahan yang tidak terduga. Data Anda tetap aman. Coba muat ulang; bila masih
            terjadi, hubungi admin sistem{digest ? " dengan kode di bawah" : ""}.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              marginTop: 24,
              padding: "12px 24px",
              borderRadius: 12,
              border: 0,
              background: "#f5b82e",
              color: "#0b1736",
              fontWeight: 700,
              fontSize: 15,
              cursor: "pointer",
            }}
          >
            Coba lagi
          </button>
          {digest && (
            <p
              style={{
                marginTop: 20,
                fontFamily: "monospace",
                fontSize: 12,
                color: "rgba(255,255,255,.5)",
              }}
            >
              Kode galat: {digest}
            </p>
          )}
        </main>
      </body>
    </html>
  );
}
