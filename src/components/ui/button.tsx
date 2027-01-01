import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-[transform,opacity,background-color,border-color,color] duration-150 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/45 focus-visible:ring-offset-1 focus-visible:ring-offset-transparent disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--primary)] text-[var(--primary-fg)] font-semibold shadow-[0_2px_8px_-2px_var(--primary-glow),inset_0_1px_0_rgba(255,255,255,0.22)] hover:opacity-92",
        secondary:
          "glass-layer-2 glass-panel text-foreground hover:bg-[var(--panel-hover)]",
        ghost: "text-muted hover:bg-[var(--panel-hover)] hover:text-foreground",
        danger: "bg-red-600/90 text-white hover:bg-red-600",
        outline:
          "glass-layer-1 border border-[var(--panel-border)] text-foreground hover:bg-[var(--panel-hover)]",
      },
      size: {
        default: "min-h-11 px-4 py-2",
        sm: "min-h-11 rounded-xl px-3.5 text-xs",
        lg: "min-h-12 rounded-xl px-6",
        icon: "h-11 w-11 min-h-11 min-w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
