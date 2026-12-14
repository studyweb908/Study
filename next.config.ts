import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  allowedDevOrigins: [
    "**.run.app",
    "*.run.app",
    "**.aistudio.google.com",
    "127.0.0.1",
  ],
};

export default nextConfig;
