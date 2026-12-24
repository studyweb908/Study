import { parseYouTubeUrl } from "./material-analysis";

export type MaterialPreviewKind =
  | "image"
  | "video"
  | "audio"
  | "pdf"
  | "youtube"
  | "link"
  | "text";

export type MaterialPreviewInput = {
  id?: string;
  title?: string;
  fileType?: string;
  fileUrl?: string;
  tags?: string[];
  mimeType?: string;
  posterUrl?: string;
};

export type MaterialPreviewInfo = {
  kind: MaterialPreviewKind;
  label: string;
  youtubeVideoId: string | null;
  youtubeEmbedUrl: string | null;
  youtubeThumbnailUrl: string | null;
  mediaSrc: string | null;
  posterUrl: string | null;
  canRenderVisualPreview: boolean;
};

function isUsableMediaSrc(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "#" || trimmed === "about:blank") return null;
  if (
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("/api/") ||
    /^https?:\/\//i.test(trimmed)
  ) {
    return trimmed;
  }
  return null;
}

export function classifyMaterialPreview(
  note: MaterialPreviewInput | null | undefined
): MaterialPreviewInfo {
  if (!note) {
    return {
      kind: "text",
      label: "Notes",
      youtubeVideoId: null,
      youtubeEmbedUrl: null,
      youtubeThumbnailUrl: null,
      mediaSrc: null,
      posterUrl: null,
      canRenderVisualPreview: false,
    };
  }

  const tags = Array.isArray(note.tags)
    ? note.tags.map((t) => String(t).toLowerCase())
    : [];
  const fileType = (note.fileType || "").trim().toLowerCase();
  const mime = (note.mimeType || "").split(";")[0].trim().toLowerCase();
  const mediaSrc = isUsableMediaSrc(note.fileUrl);
  const posterUrl = isUsableMediaSrc(note.posterUrl);
  const lowerSrc = (mediaSrc || "").toLowerCase();

  if (mediaSrc && !mediaSrc.startsWith("data:") && !mediaSrc.startsWith("blob:")) {
    const yt = parseYouTubeUrl(mediaSrc);
    if (yt) {
      return {
        kind: "youtube",
        label: "YouTube Video",
        youtubeVideoId: yt.videoId,
        youtubeEmbedUrl: yt.embedUrl,
        youtubeThumbnailUrl: yt.thumbnailUrls[1] || yt.thumbnailUrls[0] || null,
        mediaSrc,
        posterUrl: yt.thumbnailUrls[1] || yt.thumbnailUrls[0] || posterUrl,
        canRenderVisualPreview: true,
      };
    }
  }

  if (
    mime.startsWith("image/") ||
    lowerSrc.startsWith("data:image/") ||
    tags.includes("image") ||
    fileType === "image" ||
    /\.(png|jpe?g|webp|gif|bmp|avif)(\?|#|$)/i.test(lowerSrc)
  ) {
    return {
      kind: "image",
      label: "Image",
      youtubeVideoId: null,
      youtubeEmbedUrl: null,
      youtubeThumbnailUrl: null,
      mediaSrc,
      posterUrl: mediaSrc || posterUrl,
      canRenderVisualPreview: Boolean(mediaSrc),
    };
  }

  if (
    mime.startsWith("audio/") ||
    lowerSrc.startsWith("data:audio/") ||
    tags.includes("audio") ||
    fileType === "audio" ||
    /\.(mp3|wav|m4a|ogg|aac|flac|opus)(\?|#|$)/i.test(lowerSrc)
  ) {
    return {
      kind: "audio",
      label: "Audio",
      youtubeVideoId: null,
      youtubeEmbedUrl: null,
      youtubeThumbnailUrl: null,
      mediaSrc,
      posterUrl: null,
      canRenderVisualPreview: Boolean(mediaSrc),
    };
  }

  if (
    mime.startsWith("video/") ||
    lowerSrc.startsWith("data:video/") ||
    tags.includes("video") ||
    fileType === "video" ||
    /\.(mp4|webm|mov|m4v|avi|mkv|ogv)(\?|#|$)/i.test(lowerSrc)
  ) {
    return {
      kind: "video",
      label: "Video",
      youtubeVideoId: null,
      youtubeEmbedUrl: null,
      youtubeThumbnailUrl: null,
      mediaSrc,
      posterUrl,
      canRenderVisualPreview: Boolean(mediaSrc || posterUrl),
    };
  }

  if (
    mime === "application/pdf" ||
    lowerSrc.startsWith("data:application/pdf") ||
    tags.includes("pdf") ||
    fileType === "pdf" ||
    /\.pdf(\?|#|$)/i.test(lowerSrc)
  ) {
    return {
      kind: "pdf",
      label: "PDF",
      youtubeVideoId: null,
      youtubeEmbedUrl: null,
      youtubeThumbnailUrl: null,
      mediaSrc,
      posterUrl: null,
      canRenderVisualPreview: Boolean(mediaSrc),
    };
  }

  if (mediaSrc && /^https?:\/\//i.test(mediaSrc)) {
    return {
      kind: "link",
      label: "Web Link",
      youtubeVideoId: null,
      youtubeEmbedUrl: null,
      youtubeThumbnailUrl: null,
      mediaSrc,
      posterUrl: null,
      canRenderVisualPreview: false,
    };
  }

  return {
    kind: "text",
    label: note.fileType || "Notes",
    youtubeVideoId: null,
    youtubeEmbedUrl: null,
    youtubeThumbnailUrl: null,
    mediaSrc: null,
    posterUrl: null,
    canRenderVisualPreview: false,
  };
}
