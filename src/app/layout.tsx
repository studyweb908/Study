import type { Metadata } from "next";
import { Fraunces, Plus_Jakarta_Sans, JetBrains_Mono, Nunito } from "next/font/google";
import Script from "next/script";
import { AppProviders } from "@/components/providers/app-providers";
import { STUDYWEB_BRAND, getSiteBaseUrl } from "@/lib/studyweb-catalog";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  axes: ["opsz"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
  variable: "--font-duo",
  display: "swap",
});

const siteUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${STUDYWEB_BRAND.name} | ${STUDYWEB_BRAND.tagline}`,
    template: `%s | ${STUDYWEB_BRAND.name}`,
  },
  description: STUDYWEB_BRAND.description,
  applicationName: STUDYWEB_BRAND.name,
  icons: {
    icon: "/assets/aistudio/logo3_df1df4b8.png",
    shortcut: "/assets/aistudio/logo3_df1df4b8.png",
    apple: "/assets/aistudio/logo3_df1df4b8.png",
  },
  openGraph: {
    type: "website",
    siteName: STUDYWEB_BRAND.name,
    title: `${STUDYWEB_BRAND.name} | ${STUDYWEB_BRAND.tagline}`,
    description: STUDYWEB_BRAND.description,
    url: siteUrl,
    images: [
      {
        url: "/studymind-showcase.png",
        width: 1200,
        height: 675,
        alt: "StudyWeb AI-powered learning workspace preview",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${STUDYWEB_BRAND.name} | ${STUDYWEB_BRAND.tagline}`,
    description: STUDYWEB_BRAND.description,
    images: ["/studymind-showcase.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${fraunces.variable} ${plusJakartaSans.variable} ${jetBrainsMono.variable} ${nunito.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <Script src="/theme-init.js" strategy="afterInteractive" />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
