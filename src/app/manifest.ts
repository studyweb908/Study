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
        src: "/assets/aistudio/logo3_df1df4b8.png",
        sizes: "any",
        type: "image/png",
      },
    ],
  };
}
