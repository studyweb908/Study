import { cn } from "@/lib/utils";

export const BRAND_LOGO_SRC = "/assets/aistudio/logo3_df1df4b8.png";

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
      className={cn(
        "object-contain select-none transition-all dark:invert dark:brightness-110 dark:contrast-125",
        className
      )}
      draggable={false}
    />
  );
}
