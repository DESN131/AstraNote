import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "better-sqlite3",
    "yjs",
    "@hocuspocus/server",
    "@hocuspocus/extension-database",
  ],
};

export default nextConfig;
