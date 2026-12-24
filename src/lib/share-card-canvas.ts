import type {
  QuizPerformanceTier,
  ScopedQuizShareData,
} from "@/lib/quiz-performance";

const TIER_PALETTE: Record<
  QuizPerformanceTier,
  {
    bgTop: string;
    bgBottom: string;
    glow: string;
    accent: string;
    accentSoft: string;
    levelLabel: string;
  }
> = {
  mastery: {
    bgTop: "#059669",
    bgBottom: "#064e3b",
    glow: "#34d399",
    accent: "#6ee7b7",
    accentSoft: "rgba(16, 185, 129, 0.28)",
    levelLabel: "Master",
  },
  strong: {
    bgTop: "#4f46e5",
    bgBottom: "#1e1b4b",
    glow: "#818cf8",
    accent: "#c7d2fe",
    accentSoft: "rgba(99, 102, 241, 0.28)",
    levelLabel: "Scholar",
  },
  progressing: {
    bgTop: "#d97706",
    bgBottom: "#451a03",
    glow: "#fbbf24",
    accent: "#fde68a",
    accentSoft: "rgba(245, 158, 11, 0.28)",
    levelLabel: "Rising",
  },
  needs_review: {
    bgTop: "#e11d48",
    bgBottom: "#4c0519",
    glow: "#fb7185",
    accent: "#fecdd3",
    accentSoft: "rgba(244, 63, 94, 0.28)",
    levelLabel: "Learner",
  },
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        let tail = words.slice(i).join(" ");
        while (ctx.measureText(`${tail}...`).width > maxWidth && tail.length > 0) {
          tail = tail.slice(0, -1).trim();
        }
        lines.push(`${tail}...`);
        return lines;
      }
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

export async function renderShareCardToBlob(
  data: ScopedQuizShareData
): Promise<Blob | null> {
  if (typeof document === "undefined") return null;

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const palette = TIER_PALETTE[data.tier] || TIER_PALETTE.strong;

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, palette.bgTop);
  grad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const glowA = ctx.createRadialGradient(width * 0.2, height * 0.14, 20, width * 0.2, height * 0.14, 420);
  glowA.addColorStop(0, `${palette.glow}66`);
  glowA.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, width, height);

  const glowB = ctx.createRadialGradient(width * 0.85, height * 0.78, 20, width * 0.85, height * 0.78, 460);
  glowB.addColorStop(0, "rgba(255,255,255,0.16)");
  glowB.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, width, height);

  drawRoundRect(ctx, 56, 56, width - 112, height - 112, 56);
  ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  ctx.font = "700 30px system-ui, -apple-system, sans-serif";
  ctx.fillText("STUDYWEB · QUIZ RESULT", width / 2, 165);

  const badgeText = (data.badge || "Completed").toUpperCase();
  ctx.font = "800 28px system-ui, -apple-system, sans-serif";
  const badgeWidth = Math.min(width - 220, ctx.measureText(badgeText).width + 80);
  drawRoundRect(ctx, width / 2 - badgeWidth / 2, 210, badgeWidth, 68, 34);
  ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
  ctx.stroke();
  ctx.fillStyle = palette.accent;
  ctx.fillText(badgeText, width / 2, 254);

  const cx = width / 2;
  const cy = 540;
  const radius = 190;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 28;
  ctx.stroke();

  const pct = Math.max(0, Math.min(100, Math.round(data.score)));
  const startAngle = -Math.PI / 2;
  const endAngle = startAngle + (Math.PI * 2 * pct) / 100;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAngle, endAngle);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 28;
  ctx.lineCap = "round";
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 132px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${pct}%`, cx, cy + 38);
  ctx.font = "700 28px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
  ctx.fillText("QUIZ SCORE", cx, cy + 92);

  const titleLines = wrapText(ctx, data.quizTitle || "Quiz Challenge", width - 220, 2);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 44px system-ui, -apple-system, sans-serif";
  let titleY = 820;
  for (const line of titleLines) {
    ctx.fillText(line, cx, titleY);
    titleY += 54;
  }

  const statY = 935;
  const statW = 410;
  const statH = 148;
  const gap = 36;
  const leftX = cx - statW - gap / 2;
  const rightX = cx + gap / 2;

  drawRoundRect(ctx, leftX, statY, statW, statH, 32);
  ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
  ctx.lineWidth = 2;
  ctx.stroke();

  drawRoundRect(ctx, rightX, statY, statW, statH, 32);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  ctx.fillText("CORRECT", leftX + statW / 2, statY + 52);
  ctx.fillText("LEVEL", rightX + statW / 2, statY + 52);

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 48px system-ui, -apple-system, sans-serif";
  const countLabel =
    data.totalQuestions > 0 ? `${data.correctCount}/${data.totalQuestions}` : `${pct}%`;
  ctx.fillText(countLabel, leftX + statW / 2, statY + 112);
  ctx.fillText(palette.levelLabel, rightX + statW / 2, statY + 112);

  ctx.beginPath();
  ctx.moveTo(140, 1142);
  ctx.lineTo(width - 140, 1142);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 2;
  ctx.stroke();

  if (data.userName) {
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 38px system-ui, -apple-system, sans-serif";
    ctx.fillText(data.userName, cx, 1200);
  }
  if (data.dateLabel) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
    ctx.font = "600 28px system-ui, -apple-system, sans-serif";
    ctx.fillText(data.dateLabel, cx, data.userName ? 1246 : 1212);
  }

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png", 1);
  });
}

export async function downloadShareCardPng(
  data: ScopedQuizShareData
): Promise<boolean> {
  const blob = await renderShareCardToBlob(data);
  if (!blob || typeof document === "undefined") return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const slug = (data.quizTitle || "quiz-result")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  a.download = `studyweb-${slug || "performance"}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
