import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@fkdm/api-client", "@fkdm/shared"],
  // v1 (Indonesian) URLs keep working.
  async redirects() {
    return [
      { source: "/area-relawan", destination: "/login", permanent: true },
      { source: "/laporkan", destination: "/reports/new", permanent: true },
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
