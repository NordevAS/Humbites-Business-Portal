import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: { agentUpgrade: "security" },
  allowedDevOrigins: ["192.168.1.9"],
};

export default nextConfig;
