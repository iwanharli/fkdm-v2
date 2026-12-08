import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@fkdm/api-client", "@fkdm/shared"],
  // v1 (Indonesian) URLs keep working.
  async redirects() {
    return [
      { source: "/area-relawan", destination: "/login", permanent: true },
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
