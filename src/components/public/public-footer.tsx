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
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-3 lg:grid-cols-12 lg:gap-8">
          <div className="col-span-2 sm:col-span-3 lg:col-span-5">
            <Link href="/" className="inline-flex min-h-10 items-center gap-2.5 sm:min-h-0">
              <BrandEmblem className="h-8 w-8" />
              <span className="text-base font-bold tracking-tight text-foreground">
                {STUDYWEB_BRAND.name}
              </span>
            </Link>
            <p className="mt-2.5 max-w-md text-sm leading-relaxed text-muted sm:mt-3.5">
              {STUDYWEB_BRAND.description}
            </p>
            <p className="mt-2.5 text-xs font-medium text-foreground/80 sm:mt-3.5">
              {STUDYWEB_BRAND.tagline}
            </p>
          </div>

          <div className="lg:col-span-2">
            <h2 className="text-sm font-semibold text-foreground">Product</h2>
            <ul className="mt-2.5 space-y-0.5 text-sm sm:mt-3.5 sm:space-y-2">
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
            <ul className="mt-2.5 space-y-0.5 text-sm sm:mt-3.5 sm:space-y-2">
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

          <div className="col-span-2 sm:col-span-1 lg:col-span-3">
            <h2 className="text-sm font-semibold text-foreground">
              Account &amp; Legal
            </h2>
            <ul className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-0.5 text-sm sm:mt-3.5 sm:grid-cols-1 sm:space-y-2">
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

        <div className="mt-7 flex flex-col items-start justify-between gap-2 border-t border-[var(--panel-divider)] pt-5 text-xs text-muted sm:mt-10 sm:flex-row sm:items-center sm:gap-4 sm:pt-6">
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
