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
