import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "StudyWeb | Invest in Your Learning",
  description: "AI-powered study workspace with file/URL analysis, notes, quizzes, flashcards, and mind maps.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className="h-full antialiased">
      <body className="h-full overflow-hidden">
        <Script src="/theme-init.js" strategy="afterInteractive" />
        {children}
      </body>
    </html>
  );
}
