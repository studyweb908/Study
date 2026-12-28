"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookmarkPlus,
  CheckCircle2,
  Loader2,
  Mic,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Square,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { ApiError, workspacesApi } from "@/lib/api";
import { formatDurationClock } from "@/lib/study-desk";
import type { WorkspaceNoteRecord } from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

type SpeechRecInstance = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: Event) => void) | null;
  onerror: ((e: Event) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecCtor = new () => SpeechRecInstance;

function getSpeechRecCtor(): SpeechRecCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecCtor;
    webkitSpeechRecognition?: SpeechRecCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export interface LectureRecorderPanelProps {
  workspaceId: string;
  compact?: boolean;
  onInsertTimestamp?: (seconds: number) => void;
  onSaved: (result: {
    audioNote: WorkspaceNoteRecord | null;
    lectureNote: WorkspaceNoteRecord | null;
  }) => void | Promise<void>;
}

type RecorderPhase = "idle" | "recording" | "paused" | "recorded";

export function LectureRecorderPanel({
  workspaceId,
  compact = false,
  onInsertTimestamp,
  onSaved,
}: LectureRecorderPanelProps) {
  const [phase, setPhase] = useState<RecorderPhase>("idle");
  const [title, setTitle] = useState("");
  const [transcript, setTranscript] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [savingMode, setSavingMode] = useState<"ai" | "raw" | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const [quotaBlocked, setQuotaBlocked] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const speechRef = useRef<SpeechRecInstance | null>(null);
  const phaseRef = useRef<RecorderPhase>("idle");
  const finalSpeechRef = useRef("");

  const stopMetersAndTimers = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    try {
      void audioCtxRef.current?.close();
    } catch {}
    audioCtxRef.current = null;
    analyserRef.current = null;
    setAudioLevel(0);
  }, []);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    return () => {
      stopMetersAndTimers();
      try {
        speechRef.current?.abort();
      } catch {}
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
          mediaRecorderRef.current.stop();
        }
      } catch {}
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl, stopMetersAndTimers]);

  const startLiveSpeech = useCallback(() => {
    const Ctor = getSpeechRecCtor();
    if (!Ctor) return;
    try {
      speechRef.current?.abort();
    } catch {}
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onresult = (event: Event) => {
      const ev = event as unknown as {
        resultIndex: number;
        results: SpeechRecognitionResultList;
      };
      let committed = finalSpeechRef.current;
      let interim = "";
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        const chunk = ev.results[i]?.[0]?.transcript ?? "";
        if (ev.results[i].isFinal) {
          committed = `${committed} ${chunk}`.replace(/\s+/g, " ").trim();
        } else {
          interim += chunk;
        }
      }
      finalSpeechRef.current = committed;
      const merged = `${committed} ${interim}`.replace(/\s+/g, " ").trim();
      if (merged) setTranscript(merged);
    };
    rec.onerror = () => {};
    rec.onend = () => {
      if (phaseRef.current === "recording") {
        try {
          rec.start();
        } catch {}
      }
    };
    speechRef.current = rec;
    try {
      rec.start();
    } catch {}
  }, []);

  const startLevelLoop = useCallback(
    (stream: MediaStream) => {
      stopMetersAndTimers();
      timerRef.current = setInterval(() => {
        if (phaseRef.current === "recording") {
          setElapsedSeconds((s) => s + 1);
        }
      }, 1000);
      try {
        const ctx = new AudioContext();
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        const buf = new Uint8Array(analyser.fftSize);
        const loop = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i += 1) {
            const v = (buf[i] - 128) / 128;
            sum += v * v;
          }
          setAudioLevel(Math.min(1, Math.sqrt(sum / buf.length) * 6));
          rafRef.current = requestAnimationFrame(loop);
        };
        void ctx.resume();
        loop();
      } catch {}
    },
    [stopMetersAndTimers]
  );

  async function handleStartRecording() {
    setError("");
    setStatusMessage("");
    setQuotaBlocked(false);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setAudioBlob(null);
    setElapsedSeconds(0);
    chunksRef.current = [];
    finalSpeechRef.current = transcript.trim();

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Audio recording is unavailable in this browser. You can still type or paste a transcript below.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;
      const mimeType =
        typeof MediaRecorder !== "undefined" &&
        MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : typeof MediaRecorder !== "undefined" &&
              MediaRecorder.isTypeSupported("audio/webm")
            ? "audio/webm"
            : "";
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setPhase("recording");
      phaseRef.current = "recording";
      startLevelLoop(stream);
      startLiveSpeech();
    } catch {
      setError("Microphone access denied. Allow mic permission in your browser to record lectures.");
    }
  }

  function handlePauseResume() {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (phase === "recording") {
      try {
        if (rec.state === "recording" && typeof rec.pause === "function") rec.pause();
      } catch {}
      try {
        speechRef.current?.stop();
      } catch {}
      setPhase("paused");
      phaseRef.current = "paused";
      setAudioLevel(0);
    } else if (phase === "paused") {
      try {
        if (rec.state === "paused" && typeof rec.resume === "function") rec.resume();
      } catch {}
      setPhase("recording");
      phaseRef.current = "recording";
      startLiveSpeech();
    }
  }

  async function handleStopRecording() {
    const rec = mediaRecorderRef.current;
    setPhase("recorded");
    phaseRef.current = "recorded";
    stopMetersAndTimers();
    try {
      speechRef.current?.stop();
    } catch {}

    const blob = await new Promise<Blob | null>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        const mime = (rec?.mimeType || "audio/webm").split(";")[0] || "audio/webm";
        const out = new Blob(chunksRef.current, { type: mime });
        resolve(out.size > 0 ? out : null);
      };
      if (!rec || rec.state === "inactive") {
        done();
        return;
      }
      rec.onstop = () => setTimeout(done, 120);
      try {
        if (rec.state === "recording" || rec.state === "paused") {
          rec.requestData();
          rec.stop();
        } else {
          done();
        }
      } catch {
        done();
      }
      setTimeout(done, 1500);
    });

    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    mediaRecorderRef.current = null;

    if (blob) {
      setAudioBlob(blob);
      setPreviewUrl(URL.createObjectURL(blob));
    }
  }

  function handleReset() {
    stopMetersAndTimers();
    try {
      speechRef.current?.abort();
    } catch {}
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    mediaRecorderRef.current = null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setAudioBlob(null);
    setElapsedSeconds(0);
    setTranscript("");
    finalSpeechRef.current = "";
    setPhase("idle");
    setError("");
    setStatusMessage("");
    setQuotaBlocked(false);
  }

  async function handleSaveLecture(generateAiNotes: boolean) {
    if (savingMode) return;
    if (!audioBlob && transcript.trim().length < 10) {
      setError("Record lecture audio or enter at least a brief transcript first.");
      return;
    }
    setSavingMode(generateAiNotes ? "ai" : "raw");
    setError("");
    setQuotaBlocked(false);
    setStatusMessage("");
    try {
      const res = await workspacesApi.processLecture(workspaceId, {
        audio: audioBlob,
        title: title.trim() || undefined,
        transcript: transcript.trim() || undefined,
        durationSeconds: elapsedSeconds,
        generateAiNotes,
      });
      if (res.transcript && res.transcript.length > transcript.length) {
        setTranscript(res.transcript);
      }
      setStatusMessage(
        res.aiNotice ||
          (res.aiGenerated
            ? "Lecture saved and structured into Study Notes + Exam Key Terms!"
            : "Lecture recording saved cleanly to this workspace.")
      );
      await onSaved({
        audioNote: res.audioNote,
        lectureNote: res.lectureNote,
      });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 429 || err.quotaExceeded)) {
        setQuotaBlocked(true);
      }
      setError(err instanceof Error ? err.message : "Could not save recorded lecture.");
    } finally {
      setSavingMode(null);
    }
  }

  const levelBars = Array.from({ length: 12 }, (_, idx) => {
    const scale = 1 - Math.abs(idx - 5.5) / 7;
    const activeH = Math.round(6 + audioLevel * 22 * scale);
    return phase === "recording" ? Math.min(26, activeH) : 5;
  });

  return (
    <div
      data-testid="lecture-recorder-panel"
      className={cn(
        "rounded-2xl border border-[var(--panel-border)] bg-[var(--rail-bg)]/55",
        compact ? "space-y-3 p-3.5" : "space-y-4 p-4 sm:p-5"
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
              phase === "recording"
                ? "bg-red-500/15 text-red-600 dark:text-red-400"
                : "bg-[var(--accent-soft)] text-[var(--primary)]"
            )}
          >
            {phase === "recording" ? (
              <Radio className="h-4.5 w-4.5 animate-pulse" />
            ) : (
              <Mic className="h-4.5 w-4.5" />
            )}
          </span>
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Audio Lecture Recorder
            </h3>
            <p className="text-[11px] text-muted">
              Record class lectures freely · AI transcription &amp; structured exam notes optional
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="lecture-recorder-timer"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums",
              phase === "recording"
                ? "border-red-500/35 bg-red-500/10 text-red-600 dark:text-red-400"
                : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground"
            )}
          >
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                phase === "recording"
                  ? "animate-pulse bg-red-500"
                  : phase === "paused"
                    ? "bg-amber-500"
                    : "bg-emerald-500"
              )}
            />
            {formatDurationClock(elapsedSeconds)}
          </span>

          <div className="hidden h-7 items-center gap-0.5 sm:flex" aria-hidden="true">
            {levelBars.map((h, i) => (
              <span
                key={i}
                className={cn(
                  "w-1 rounded-full transition-all duration-100",
                  phase === "recording" ? "bg-[var(--primary)]" : "bg-foreground/15"
                )}
                style={{ height: `${h}px` }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Controls Row */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Lecture title (e.g. Organic Chem Ch. 5)"
          aria-label="Lecture recording title"
          className="h-10 flex-1 text-sm"
        />

        <div className="flex flex-wrap items-center gap-2">
          {phase === "idle" || phase === "recorded" ? (
            <Button
              type="button"
              size="sm"
              data-testid="lecture-record-start"
              onClick={() => void handleStartRecording()}
              className="h-10 gap-1.5"
            >
              <Mic className="h-4 w-4" />
              {phase === "recorded" ? "Record New" : "Start Recording"}
            </Button>
          ) : null}

          {phase === "recording" || phase === "paused" ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="lecture-record-pause"
                onClick={handlePauseResume}
                className="h-10 gap-1.5"
              >
                {phase === "recording" ? (
                  <>
                    <Pause className="h-4 w-4" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Resume
                  </>
                )}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="danger"
                data-testid="lecture-record-stop"
                onClick={() => void handleStopRecording()}
                className="h-10 gap-1.5"
              >
                <Square className="h-3.5 w-3.5" />
                Stop
              </Button>
            </>
          ) : null}

          {onInsertTimestamp && (phase === "recording" || phase === "paused" || elapsedSeconds > 0) ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              data-testid="lecture-insert-timestamp"
              onClick={() => onInsertTimestamp(elapsedSeconds)}
              className="h-10 gap-1.5"
            >
              <BookmarkPlus className="h-4 w-4" />
              Insert [{formatDurationClock(elapsedSeconds)}]
            </Button>
          ) : null}

          {(audioBlob || transcript.trim()) && phase !== "recording" && phase !== "paused" ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={handleReset}
              className="h-10 gap-1.5 text-muted"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          ) : null}
        </div>
      </div>

      {previewUrl ? (
        <audio controls preload="metadata" src={previewUrl} className="h-10 w-full" />
      ) : null}

      {/* Live / Editable Transcript */}
      <div>
        <label className="mb-1 block text-[11px] font-medium text-muted">
          Live Speech Transcript / Lecture Scratchpad (auto-filled where supported, or paste/edit notes)
        </label>
        <Textarea
          data-testid="lecture-transcript-input"
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="Live speech transcript appears here as you record, or paste/type spoken highlights…"
          className={cn("resize-y text-xs leading-relaxed sm:text-sm", compact ? "min-h-[72px]" : "min-h-[96px]")}
        />
      </div>

      {error ? (
        <div
          role="alert"
          data-testid={quotaBlocked ? "lecture-quota-alert" : undefined}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          <span className="inline-flex min-w-0 flex-1 items-start gap-1.5">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="break-words">{error}</span>
          </span>
          {quotaBlocked ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="lecture-quota-save-raw"
                disabled={savingMode !== null}
                onClick={() => void handleSaveLecture(false)}
                className="h-7 px-2.5 text-xs"
              >
                {savingMode === "raw" ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Upload className="h-3 w-3" />
                )}
                Save Raw Transcript (Free)
              </Button>
              <Link
                href="/settings#plan-usage"
                className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Upgrade or Test Pro
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      {statusMessage ? (
        <div
          data-testid="lecture-save-success"
          className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.08] px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      ) : null}

      {(phase === "recorded" || audioBlob || transcript.trim().length >= 10) &&
      phase !== "recording" &&
      phase !== "paused" ? (
        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="lecture-save-raw"
            disabled={savingMode !== null}
            onClick={() => void handleSaveLecture(false)}
            className="h-10 gap-1.5"
          >
            {savingMode === "raw" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            Save Recording Only (Free)
          </Button>
          <Button
            type="button"
            size="sm"
            data-testid="lecture-save-ai"
            disabled={savingMode !== null}
            onClick={() => void handleSaveLecture(true)}
            className="h-10 gap-1.5"
          >
            {savingMode === "ai" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Save + AI Lecture Notes
          </Button>
        </div>
      ) : null}
    </div>
  );
}
