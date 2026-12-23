import type { NextConfig } from "next";
import { securityHeaders } from "./src/server/security/security-headers";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [{
      source: "/(.*)",
      headers: Object.entries(securityHeaders(process.env.NODE_ENV === "production")).map(([key, value]) => ({ key, value })),
    }];
  },
};

export default nextConfig;
