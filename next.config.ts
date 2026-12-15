import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  compress: true,
  devIndicators: false,
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "framer-motion",
      "recharts",
      "@radix-ui/react-dropdown-menu",
    ],
  },
  allowedDevOrigins: [
    "**.run.app",
    "*.run.app",
    "**.aistudio.google.com",
    "127.0.0.1",
  ],
};

export default nextConfig;
