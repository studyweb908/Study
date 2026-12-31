import { cn } from "@/lib/utils";

export const BRAND_LOGO_SRC = "/assets/logo-sm.png";

type BrandEmblemProps = {
  className?: string;
  alt?: string;
};

export function BrandEmblem({
  className,
  alt = "StudyWeb logo",
}: BrandEmblemProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={BRAND_LOGO_SRC}
      alt={alt}
      width={40}
      height={40}
      className={cn(
        "object-contain select-none transition-all dark:invert dark:brightness-110 dark:contrast-125",
        className
      )}
      draggable={false}
    />
  );
}
