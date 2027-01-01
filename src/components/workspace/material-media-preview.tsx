"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ExternalLink,
  FileText,
  Film,
  Headphones,
  Image as ImageIcon,
  Link2,
  Loader2,
  Maximize2,
  Tv,
} from "lucide-react";
import { SharedPhotoModal } from "@/components/ui/shared-photo-modal";
import { VelocityTiltPhoto } from "@/components/ui/velocity-tilt-photo";
import { getLocalMediaObjectUrl } from "@/lib/local-media-cache";
import {
  classifyMaterialPreview,
  type MaterialPreviewInput,
} from "@/lib/media-preview";
import { cn } from "@/lib/utils";

function useResolvedMediaSrc(note: MaterialPreviewInput | null | undefined) {
  const info = useMemo(() => classifyMaterialPreview(note), [note]);
  const [localBlobUrl, setLocalBlobUrl] = useState<string | null>(null);
  const [remoteFailed, setRemoteFailed] = useState(false);

  const noteId = note?.id || "";
  const needsFallback =
    Boolean(noteId) &&
    (info.kind === "image" ||
      info.kind === "video" ||
      info.kind === "audio" ||
      info.kind === "pdf") &&
    (!info.mediaSrc || remoteFailed);

  useEffect(() => {
    setRemoteFailed(false);
  }, [noteId, info.mediaSrc]);

  useEffect(() => {
    if (!needsFallback || !noteId) {
      setLocalBlobUrl(null);
      return;
    }
    let active = true;
    let createdUrl: string | null = null;
    void getLocalMediaObjectUrl(noteId).then((url) => {
      if (!active) {
        if (url) URL.revokeObjectURL(url);
        return;
      }
      createdUrl = url;
      setLocalBlobUrl(url);
    });
    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [needsFallback, noteId]);

  const effectiveSrc = !remoteFailed && info.mediaSrc ? info.mediaSrc : localBlobUrl;
  return {
    info,
    effectiveSrc,
    markRemoteFailed: () => setRemoteFailed(true),
  };
}

export function MaterialPreviewThumbnail({
  note,
  className,
  onClick,
}: {
  note: MaterialPreviewInput;
  className?: string;
  onClick?: () => void;
}) {
  const { info, effectiveSrc, markRemoteFailed } = useResolvedMediaSrc(note);

  const wrapperClass = cn(
    "group relative flex h-32 w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition",
    onClick && "cursor-pointer hover:border-[var(--primary)]/45",
    className
  );

  const inner = (() => {
    if (info.kind === "youtube" && info.youtubeThumbnailUrl) {
      return (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={info.youtubeThumbnailUrl}
            alt={note.title || "YouTube video thumbnail"}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
          <span className="pointer-events-none inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white shadow-lg backdrop-blur-xs">
            <Tv className="h-4.5 w-4.5" />
          </span>
          <span className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
            YouTube
          </span>
        </>
      );
    }

    if (info.kind === "image" && effectiveSrc) {
      return (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={effectiveSrc}
            alt={note.title || "Uploaded image"}
            loading="lazy"
            onError={() => markRemoteFailed()}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
          <span className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white">
            <ImageIcon className="h-3 w-3" />
            Photo
          </span>
        </>
      );
    }

    if (info.kind === "video" && (effectiveSrc || info.posterUrl)) {
      return (
        <>
          {effectiveSrc ? (
            <video
              src={effectiveSrc}
              poster={info.posterUrl || undefined}
              preload="metadata"
              muted
              playsInline
              onError={() => markRemoteFailed()}
              className="h-full w-full object-cover"
            />
          ) : info.posterUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={info.posterUrl}
              alt={note.title || "Video preview"}
              className="h-full w-full object-cover"
            />
          ) : null}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/65 text-white shadow-md backdrop-blur-xs">
              <Film className="h-4.5 w-4.5" />
            </span>
          </div>
          <span className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
            Video
          </span>
        </>
      );
    }

    if (info.kind === "audio") {
      return (
        <div className="flex w-full flex-col items-center justify-center gap-2 px-4 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--primary)]">
            <Headphones className="h-5 w-5" />
          </span>
          <span className="text-xs font-semibold text-foreground">
            Audio Recording
          </span>
          <div className="flex items-center gap-1" aria-hidden="true">
            {[10, 18, 12, 22, 16, 20, 10, 15, 11].map((h, i) => (
              <span
                key={i}
                className="w-1 rounded-full bg-[var(--primary)]/60"
                style={{ height: `${h}px` }}
              />
            ))}
          </div>
        </div>
      );
    }

    if (info.kind === "pdf") {
      return (
        <div className="flex w-full flex-col items-center justify-center gap-2 px-4 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-300">
            <FileText className="h-5 w-5" />
          </span>
          <span className="text-xs font-semibold text-foreground">
            PDF Document
          </span>
          <span className="text-[11px] text-muted">
            {effectiveSrc ? "Tap to preview pages" : "Text extracted"}
          </span>
        </div>
      );
    }

    if (info.kind === "link") {
      return (
        <div className="flex w-full flex-col items-center justify-center gap-1.5 px-4 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-300">
            <Link2 className="h-5 w-5" />
          </span>
          <span className="text-xs font-semibold text-foreground">Web Link</span>
          {info.mediaSrc ? (
            <span className="max-w-full truncate text-[11px] text-muted">
              {info.mediaSrc.replace(/^https?:\/\//i, "")}
            </span>
          ) : null}
        </div>
      );
    }

    return null;
  })();

  if (!inner) return null;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`Preview ${note.title || info.label}`}
        className={wrapperClass}
      >
        {inner}
        <span className="pointer-events-none absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-black/55 text-white opacity-0 transition group-hover:opacity-100">
          <Maximize2 className="h-3.5 w-3.5" />
        </span>
      </button>
    );
  }

  return <div className={wrapperClass}>{inner}</div>;
}

export function MaterialMediaPreviewPane({
  note,
  className,
}: {
  note: MaterialPreviewInput;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const { info, effectiveSrc, markRemoteFailed } = useResolvedMediaSrc(note);
  const [iframeLoading, setIframeLoading] = useState(true);
  const [photoExpanded, setPhotoExpanded] = useState(false);

  useEffect(() => {
    setIframeLoading(true);
  }, [effectiveSrc, info.youtubeEmbedUrl]);

  if (info.kind === "youtube" && info.youtubeEmbedUrl) {
    return (
      <div className={cn("flex h-full min-h-[280px] flex-col gap-3 p-4 sm:p-6", className)}>
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-black shadow-lg">
          {iframeLoading ? (
            <div className="absolute inset-0 flex items-center justify-center text-white/70">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : null}
          <iframe
            src={info.youtubeEmbedUrl}
            title={note.title || "YouTube preview"}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            onLoad={() => setIframeLoading(false)}
            className="h-full w-full"
          />
        </div>
        {info.mediaSrc ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Tv className="h-3.5 w-3.5 text-[var(--primary)]" />
              YouTube Video Source
            </span>
            <a
              href={info.mediaSrc}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-1.5 font-medium text-foreground hover:border-[var(--primary)]/50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open on YouTube
            </a>
          </div>
        ) : null}
      </div>
    );
  }

  if (info.kind === "image") {
    const layoutKey = `workspace-photo-${note.id ?? "preview"}`;
    return (
      <div className={cn("flex h-full min-h-[260px] flex-col items-center justify-center gap-3 p-4 sm:p-6", className)}>
        {effectiveSrc ? (
          <>
            <VelocityTiltPhoto maxDeg={12} className="w-full max-w-2xl">
              <motion.button
                type="button"
                layoutId={prefersReduced ? undefined : layoutKey}
                onClick={() => setPhotoExpanded(true)}
                aria-label={`Inspect ${note.title || "uploaded photo"} fullscreen`}
                className="group relative flex max-h-[62dvh] w-full cursor-zoom-in items-center justify-center overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-2 outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={effectiveSrc}
                  alt={note.title || "Uploaded image"}
                  onError={() => markRemoteFailed()}
                  className="max-h-[58dvh] w-auto max-w-full rounded-xl object-contain transition-transform duration-300 group-hover:scale-[1.015]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs"
                >
                  <Maximize2 className="h-3 w-3" />
                  Tap to morph
                </span>
              </motion.button>
            </VelocityTiltPhoto>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPhotoExpanded(true)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3.5 py-2 text-xs font-medium text-foreground active:scale-[0.97] motion-reduce:active:scale-100 hover:border-[var(--primary)]/50"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Inspect with velocity tilt
              </button>
              <a
                href={effectiveSrc}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3.5 py-2 text-xs font-medium text-foreground active:scale-[0.97] motion-reduce:active:scale-100 hover:border-[var(--primary)]/50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open full image
              </a>
            </div>
            <SharedPhotoModal
              open={photoExpanded}
              onClose={() => setPhotoExpanded(false)}
              layoutId={layoutKey}
              src={effectiveSrc}
              alt={note.title || "Uploaded image"}
              title={note.title || "Uploaded study image"}
              subtitle="Drag or swipe to tilt · release to spring back"
            />
          </>
        ) : (
          <EmptyMediaState
            icon={<ImageIcon className="h-6 w-6" />}
            title="Image preview unavailable"
            description="The original image binary isn't stored in this browser yet, but the extracted text and notes are available in the Text & Notes tab."
          />
        )}
      </div>
    );
  }

  if (info.kind === "video") {
    return (
      <div className={cn("flex h-full min-h-[260px] flex-col items-center justify-center gap-3 p-4 sm:p-6", className)}>
        {effectiveSrc ? (
          <>
            <video
              controls
              playsInline
              preload="metadata"
              poster={info.posterUrl || undefined}
              src={effectiveSrc}
              onError={() => markRemoteFailed()}
              className="max-h-[60dvh] w-full rounded-2xl border border-[var(--panel-border)] bg-black shadow-lg"
            />
            <div className="flex w-full flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Film className="h-3.5 w-3.5 text-[var(--primary)]" />
                Video preview
              </span>
              <a
                href={effectiveSrc}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-1.5 font-medium text-foreground hover:border-[var(--primary)]/50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open video
              </a>
            </div>
          </>
        ) : (
          <EmptyMediaState
            icon={<Film className="h-6 w-6" />}
            title="Video preview unavailable"
            description="This video file isn't cached here yet. You can still read the extracted transcript and highlights in Text & Notes."
          />
        )}
      </div>
    );
  }

  if (info.kind === "audio") {
    return (
      <div className={cn("flex h-full min-h-[260px] flex-col items-center justify-center gap-4 p-4 sm:p-6", className)}>
        <div className="flex w-full max-w-lg flex-col items-center gap-4 rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-6 text-center shadow-xs">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--primary)]">
            <Headphones className="h-7 w-7" />
          </span>
          <div className="min-w-0 max-w-full">
            <h3 className="truncate text-sm font-semibold text-foreground">
              {note.title || "Audio Recording"}
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              Listen to your uploaded audio recording directly inside StudyWeb.
            </p>
          </div>
          {effectiveSrc ? (
            <audio
              controls
              preload="metadata"
              src={effectiveSrc}
              onError={() => markRemoteFailed()}
              className="w-full"
            />
          ) : (
            <p className="text-xs text-muted">
              Audio file isn&apos;t available in this browser yet — switch to Text &amp; Notes to read the transcript.
            </p>
          )}
          {effectiveSrc ? (
            <a
              href={effectiveSrc}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-1.5 text-xs font-medium text-foreground hover:border-[var(--primary)]/50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open audio file
            </a>
          ) : null}
        </div>
      </div>
    );
  }

  if (info.kind === "pdf") {
    return (
      <div className={cn("flex h-full min-h-[360px] flex-col gap-3 p-3 sm:p-4", className)}>
        {effectiveSrc ? (
          <>
            <div className="relative min-h-[55dvh] w-full flex-1 overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-white">
              <iframe
                src={effectiveSrc}
                title={note.title || "PDF preview"}
                className="h-full min-h-[55dvh] w-full"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-[var(--primary)]" />
                PDF Document
              </span>
              <a
                href={effectiveSrc}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3.5 py-2 font-medium text-foreground hover:border-[var(--primary)]/50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open / Download PDF
              </a>
            </div>
          </>
        ) : (
          <EmptyMediaState
            icon={<FileText className="h-6 w-6" />}
            title="PDF preview unavailable"
            description="The PDF binary isn't cached here yet, but all extracted text is ready to read and highlight in Text & Notes."
          />
        )}
      </div>
    );
  }

  if (info.kind === "link" && info.mediaSrc) {
    return (
      <div className={cn("flex h-full min-h-[240px] flex-col items-center justify-center gap-3 p-6 text-center", className)}>
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-300">
          <Link2 className="h-6 w-6" />
        </span>
        <div className="max-w-md space-y-1">
          <h3 className="text-sm font-semibold text-foreground">{note.title || "Web Resource"}</h3>
          <p className="break-all text-xs text-muted">{info.mediaSrc}</p>
        </div>
        <a
          href={info.mediaSrc}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-fg)] hover:opacity-90"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Open Original Link
        </a>
      </div>
    );
  }

  return (
    <EmptyMediaState
      icon={<FileText className="h-6 w-6" />}
      title="Text material"
      description="Switch to Text & Notes to read, highlight, and annotate this study material."
    />
  );
}

function EmptyMediaState({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--panel-border)] bg-[var(--panel-subtle)]/50 p-6 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface-solid)] text-muted shadow-xs">
        {icon}
      </span>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="max-w-sm text-xs leading-relaxed text-muted">{description}</p>
    </div>
  );
}
