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
          "/notes",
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
          "/reset-password",
          "/api/",
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
