import { cn } from "@/lib/utils";

const variants = {
  default: "bg-[var(--pastel-peach)] text-[#141414] border-transparent",
  success: "bg-[var(--pastel-mint)] text-[#14532d] border-transparent",
  warning: "bg-[var(--pastel-peach)] text-[#7c2d12] border-transparent",
  danger: "bg-[var(--pastel-rose)] text-[#7f1d1d] border-transparent",
  muted: "bg-[var(--panel-subtle)] text-muted border-[var(--panel-border)]",
} as const;

export function Badge({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: keyof typeof variants;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
