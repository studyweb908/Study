"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Image, { type StaticImageData } from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { useRegisterStackSheet } from "@/components/ui/stack-recede-provider";
import { VelocityTiltPhoto } from "@/components/ui/velocity-tilt-photo";

type SharedPhotoModalProps = {
  open: boolean;
  onClose: () => void;
  layoutId: string;
  src: string | StaticImageData;
  alt: string;
  title?: string;
  subtitle?: string;
};

/**
 * Shared element expanded photo screen:
 * Morphs from the tapped thumbnail/card via matching Framer Motion layoutId + View Transitions,
 * recedes background to 0.92, and lets users tilt the expanded photo by swipe/pointer speed.
 */
export function SharedPhotoModal({
  open,
  onClose,
  layoutId,
  src,
  alt,
  title,
  subtitle,
}: SharedPhotoModalProps) {
  const prefersReduced = useReducedMotion();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useRegisterStackSheet(open);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => closeButtonRef.current?.focus(), 40);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title || alt}
          data-testid="shared-photo-stage"
          className="fixed inset-0 z-[125] flex flex-col items-center justify-center p-4 sm:p-8"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/72 backdrop-blur-sm"
          />

          <div className="relative z-10 flex w-full max-w-4xl flex-col items-center gap-4">
            <div className="flex w-full items-center justify-between gap-4 text-white">
              <div className="min-w-0">
                {title ? (
                  <h2 className="truncate text-lg font-bold text-white">{title}</h2>
                ) : null}
                {subtitle ? (
                  <p className="truncate text-xs text-white/75">{subtitle}</p>
                ) : null}
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Close expanded photo"
                data-testid="shared-photo-close"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <VelocityTiltPhoto
              maxDeg={14}
              data-testid="expanded-velocity-photo"
              className="w-full"
            >
              <motion.div
                layoutId={prefersReduced ? undefined : layoutId}
                transition={
                  prefersReduced
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 320, damping: 28, mass: 0.85 }
                }
                className="glass-layer-3 relative aspect-[16/10] w-full overflow-hidden rounded-3xl border border-white/20 shadow-2xl"
              >
                {typeof src === "string" ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={src}
                    alt={alt}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Image
                    src={src}
                    alt={alt}
                    fill
                    sizes="(max-width: 1024px) 100vw, 896px"
                    className="object-cover"
                  />
                )}
              </motion.div>
            </VelocityTiltPhoto>

            <p className="text-xs font-medium text-white/70">
              Drag or swipe across the photo to tilt with speed · Release or press Esc to close
            </p>
          </div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
