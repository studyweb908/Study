import type { MetadataRoute } from "next";
import { STUDYWEB_BRAND } from "@/lib/studyweb-catalog";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${STUDYWEB_BRAND.name} — AI Learning Workspace`,
    short_name: STUDYWEB_BRAND.name,
    description: STUDYWEB_BRAND.description,
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#1e40af",
    icons: [
      {
        src: "/assets/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/assets/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
