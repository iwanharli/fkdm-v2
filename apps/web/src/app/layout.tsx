import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Instrument_Serif, Plus_Jakarta_Sans } from "next/font/google";
import { PANEL_SCRIPT, THEME_SCRIPT } from "@/lib/theme-script";
import { cn } from "@/lib/utils";
import { Providers } from "./providers";

// Plus Jakarta Sans was designed for Jakarta's city identity.
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans" });
const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-serif",
});

export const metadata: Metadata = {
  title: "FKDM Jakarta | Portal Laporan Kewaspadaan Dini",
  description:
    "Platform resmi Forum Kewaspadaan Dini Masyarakat (FKDM) Provinsi Jakarta. Laporkan potensi ancaman, kerawanan sosial, dan gangguan ketertiban.",
};

export const viewport: Viewport = {
  themeColor: "#0b1736",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      className={cn("font-sans antialiased", sans.variable, serif.variable)}
      // The theme script sets data-theme before React hydrates.
      suppressHydrationWarning
    >
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: fixed inline script, no user input */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      {/* The panel script adds a class before React hydrates. */}
      <body className="bg-krem" suppressHydrationWarning>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: fixed inline script, no user input */}
        <script dangerouslySetInnerHTML={{ __html: PANEL_SCRIPT }} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
