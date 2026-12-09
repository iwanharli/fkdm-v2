import { existsSync } from "node:fs";
import type { NextConfig } from "next";

// The monorepo keeps one .env at the root; Next only reads apps/web/.env*. Load the root file
// (variables already set, e.g. by deploy.sh, win) so NEXT_PUBLIC_* values reach the web build.
const rootEnv = new URL("../../.env", import.meta.url);
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const nextConfig: NextConfig = {
  transpilePackages: ["@fkdm/api-client", "@fkdm/shared"],
  // v1 (Indonesian) URLs keep working.
  async redirects() {
    return [
      { source: "/area-relawan", destination: "/login", permanent: true },
      // The distribution map became the command center.
      { source: "/admin/map", destination: "/admin/command-center", permanent: true },
      { source: "/laporkan", destination: "/reports/new", permanent: true },
      // v1's public report list; reports are only visible after signing in now.
      { source: "/laporan", destination: "/reports", permanent: true },
      // v1 member area (/profile/...), e.g. links in old emails and bookmarks.
      { source: "/profile/index", destination: "/reports", permanent: true },
      { source: "/profile/laporan", destination: "/reports", permanent: true },
      { source: "/profile/laporan-other", destination: "/reports", permanent: true },
      {
        source: "/profile/laporan/view/:code",
        destination: "/laporan/view/:code",
        permanent: true,
      },
      { source: "/profile/laporan/pdf/:code", destination: "/laporan/view/:code", permanent: true },
      { source: "/profile/notifikasi", destination: "/notifications", permanent: true },
      { source: "/profile/inboxchat", destination: "/chat", permanent: true },
      { source: "/profile/setting", destination: "/profile", permanent: true },
      { source: "/area-relawan-reset-password", destination: "/forgot-password", permanent: true },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
