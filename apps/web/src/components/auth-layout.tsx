import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { DaySky, SelamatDatang } from "@/components/landing/daylight";
import { FkdmLogo } from "@/components/landing/logo";
import { GigiBalang, KawungPattern, KembangKelapa, Sparkle } from "@/components/landing/ornaments";
import { Monas, Skyline } from "@/components/landing/skyline";
import { ThemeToggle } from "@/components/theme-toggle";

/**
 * Sign-in style page: city panel on the left (desktop; Selamat Datang by day, Monas at night),
 * the form on a kawung pattern on the right. Used by login, forgot password and reset password.
 */
export function AuthLayout({
  eyebrow,
  heading,
  points,
  children,
}: {
  eyebrow: string;
  heading: ReactNode;
  points: string[];
  children: ReactNode;
}) {
  return (
    <div className="theme-scope grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* City panel: morning by day, night with Monas in the dark theme */}
      <aside className="relative isolate hidden overflow-hidden bg-langit text-malam lg:flex lg:flex-col dark:bg-malam dark:text-white">
        <div className="dark:hidden">
          <DaySky />
        </div>
        <div className="absolute inset-0 -z-20 hidden bg-[radial-gradient(ellipse_at_50%_120%,#3a2a6b_0%,#1c2f63_35%,#0b1736_72%)] dark:block" />
        <KembangKelapa className="absolute -top-28 -left-28 -z-10 size-96 animate-spin-slow opacity-15 dark:opacity-25" />
        <Sparkle className="absolute top-40 right-[22%] hidden size-4 animate-float text-emas dark:block" />
        <Sparkle className="absolute top-72 left-[18%] hidden size-3 animate-float text-emas-2 [animation-delay:2s] dark:block" />

        <div className="relative px-14 pt-12">
          <Link href="/" className="inline-flex items-center gap-3">
            <FkdmLogo preload className="h-12" />
            <span className="text-xl font-extrabold">
              FKDM <span className="text-ondel dark:text-emas">Jakarta</span>
            </span>
          </Link>
        </div>

        <div className="relative px-14 pt-14 short:pt-8">
          <p className="text-xs font-bold tracking-[0.3em] text-ondel uppercase dark:text-emas">
            {eyebrow}
          </p>
          <h2 className="mt-4 max-w-md text-4xl leading-tight font-extrabold text-balance xl:text-5xl">
            {heading}
          </h2>
          <ul className="mt-8 space-y-3 font-medium text-malam/75 short:hidden dark:font-normal dark:text-white/75">
            {points.map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span className="size-2 rotate-45 bg-emas" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        {/* Monas stands on the skyline and fills the rest of the panel; its rings are not clipped. */}
        <div className="relative -z-[5] flex min-h-52 flex-1 flex-col justify-end">
          <div className="hidden dark:block">
            <Skyline id="login-city" className="h-44 w-full xl:h-52" monasClassName="hidden" />
            <Monas
              id="login-monas"
              rings={115}
              className="pointer-events-none absolute bottom-0 left-[68%] h-[calc(100%-2.5rem)] max-h-[620px] -translate-x-1/2"
            />
          </div>
          <div className="dark:hidden">
            <Skyline
              id="login-city-day"
              day
              className="h-44 w-full xl:h-52"
              monasClassName="hidden"
            />
            <SelamatDatang
              id="login-sd"
              rings={115}
              className="pointer-events-none absolute bottom-0 left-[68%] h-[calc(100%-2.5rem)] max-h-[640px] -translate-x-1/2"
            />
          </div>
        </div>
        <div className="relative bg-ondel">
          <GigiBalang
            id="gb-login"
            className="absolute -top-px left-0 h-5 text-[#6f8fae] dark:text-malam"
          />
          <div className="h-8" />
        </div>
      </aside>

      {/* Form */}
      <main className="relative isolate flex items-center justify-center overflow-hidden bg-krem px-5 py-12 sm:px-10 dark:bg-night">
        <KawungPattern
          id="kawung-login"
          className="-z-10 text-malam/[0.04] dark:text-white/[0.03]"
        />
        <ThemeToggle className="absolute top-5 right-5" />
        <div className="w-full max-w-md">
          <Link href="/" className="mb-10 flex items-center justify-center gap-3 lg:hidden">
            <FkdmLogo preload className="h-14" />
            <span className="text-xl font-extrabold text-malam dark:text-white">
              FKDM <span className="text-ondel dark:text-emas">Jakarta</span>
            </span>
          </Link>
          <Suspense>{children}</Suspense>
          <p className="mt-8 text-center text-sm text-tinta/55 dark:text-white/55">
            <Link
              href="/"
              className="font-semibold text-malam underline-offset-4 hover:underline dark:text-white/80"
            >
              ← Kembali ke beranda
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
