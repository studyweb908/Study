import type { MetadataRoute } from "next";
import { getSiteBaseUrl } from "@/lib/studyweb-catalog";

export default function robots(): MetadataRoute.Robots {
  const base = getSiteBaseUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/features",
          "/how-it-works",
          "/about",
          "/pricing",
          "/contact",
          "/faq",
          "/login",
          "/signup",
          "/privacy",
          "/terms",
        ],
        disallow: [
          "/dashboard",
          "/workspace",
          "/assistant",
          "/summariser",
          "/quizzes",
          "/flashcards",
          "/planner",
          "/progress",
          "/activity",
          "/mind-maps",
          "/groups",
          "/voice-tutor",
          "/settings",
          "/admin",
          "/reset-password",
          "/api/",
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
