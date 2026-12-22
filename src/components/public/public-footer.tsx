import Link from "next/link";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { STUDYWEB_BRAND } from "@/lib/studyweb-catalog";

const PRODUCT_LINKS = [
  { label: "Home", href: "/" },
  { label: "Features", href: "/features" },
  { label: "How It Works", href: "/how-it-works" },
  { label: "Pricing", href: "/pricing" },
];

const RESOURCES_LINKS = [
  { label: "About Us", href: "/about" },
  { label: "FAQ", href: "/faq" },
  { label: "Contact Us", href: "/contact" },
];

const LEGAL_LINKS = [
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms and Conditions", href: "/terms" },
  { label: "Login", href: "/login" },
  { label: "Get Started Free", href: "/signup" },
];

export function PublicFooter() {
  return (
    <footer className="border-t border-[var(--panel-border)] bg-[var(--surface)]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="grid gap-8 sm:gap-10 md:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 sm:min-h-0">
              <BrandEmblem className="h-8 w-8" />
              <span className="text-base font-bold tracking-tight text-foreground">
                {STUDYWEB_BRAND.name}
              </span>
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted sm:mt-4">
              {STUDYWEB_BRAND.description}
            </p>
            <p className="mt-3 text-xs font-medium text-foreground/80 sm:mt-4">
              {STUDYWEB_BRAND.tagline}
            </p>
          </div>

          <div className="lg:col-span-2">
            <h2 className="text-sm font-semibold text-foreground">Product</h2>
            <ul className="mt-3 space-y-1 text-sm sm:mt-4 sm:space-y-2.5">
              {PRODUCT_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-10 items-center text-muted transition hover:text-foreground sm:min-h-0"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h2 className="text-sm font-semibold text-foreground">Platform</h2>
            <ul className="mt-3 space-y-1 text-sm sm:mt-4 sm:space-y-2.5">
              {RESOURCES_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-10 items-center text-muted transition hover:text-foreground sm:min-h-0"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h2 className="text-sm font-semibold text-foreground">
              Account &amp; Legal
            </h2>
            <ul className="mt-3 space-y-1 text-sm sm:mt-4 sm:space-y-2.5">
              {LEGAL_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-10 items-center text-muted transition hover:text-foreground sm:min-h-0"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[var(--panel-divider)] pt-6 text-xs text-muted sm:mt-12 sm:flex-row sm:items-center sm:gap-4">
          <p>
            &copy; {new Date().getFullYear()} {STUDYWEB_BRAND.name}. All rights
            reserved.
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-4">
            <Link href="/privacy" className="inline-flex min-h-9 items-center transition hover:text-foreground sm:min-h-0">
              Privacy Policy
            </Link>
            <span aria-hidden="true">&middot;</span>
            <Link href="/terms" className="inline-flex min-h-9 items-center transition hover:text-foreground sm:min-h-0">
              Terms and Conditions
            </Link>
            <span aria-hidden="true">&middot;</span>
            <Link href="/faq" className="inline-flex min-h-9 items-center transition hover:text-foreground sm:min-h-0">
              FAQ
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
