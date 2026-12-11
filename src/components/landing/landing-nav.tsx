"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { motion } from "framer-motion";

const links = [
  { label: "Features", href: "#features" },
  { label: "Modules", href: "#modules" },
  { label: "Preview", href: "#preview" },
];

export function LandingNav() {
  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="fixed top-0 z-50 w-full border-b border-[var(--panel-border)] bg-[var(--surface)] backdrop-blur-xl"
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandEmblem className="h-8 w-8" />
          <span className="font-semibold tracking-tight">StudyWeb</span>
        </Link>
        <nav className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-sm text-muted transition hover:text-foreground"
            >
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild size="sm">
            <Link href="/dashboard">Open Demo</Link>
          </Button>
        </div>
      </div>
    </motion.header>
  );
}
