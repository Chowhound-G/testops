import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/testops",
  serverExternalPackages: ["better-sqlite3"],
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
