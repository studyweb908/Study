"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  FolderKanban,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Radio,
  RotateCcw,
  Send,
  User,
} from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { FeatureErrorBoundary } from "@/components/ui/error-boundary";
import { WorkspaceSelect } from "@/components/workspace/workspace-select";
import {
  ApiError,
  aiApi,
  billingApi,
  workspacesApi,
  type PlanUsageSummary,
} from "@/lib/api";
import {
  HANDS_FREE_RESUME_DELAY_MS,
  canResumeHandsFreeListening,
  shouldAutoSubmitSpeech,
} from "@/lib/voice-tutor-flow";
import { resolveVoiceOrbMode } from "@/lib/phase2-motion";
import { LiquidVoiceOrb } from "@/components/voice-tutor/liquid-voice-orb";
import type { WorkspaceCardSummary } from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

type Phase = "ready" | "listening" | "transcribing" | "thinking" | "done" | "error";

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: Event) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
};

const QUICK_PROMPTS = [
  "Explain cellular respiration simply",
  "Quiz me on the French Revolution",
  "Compare mitosis and meiosis",
];

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const win = window as Window & {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function pickRecorderMime() {
  if (typeof MediaRecorder === "undefined") return "";
  const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
  return types.find((t) => MediaRecorder.isTypeSupported(t)) || "";
}

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

async function blobToWav(blob: Blob): Promise<Blob> {
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const arrayBuf = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
    const channels = decoded.numberOfChannels;
    const length = decoded.length;
    const mono = new Float32Array(length);
    for (let c = 0; c < channels; c += 1) {
      const data = decoded.getChannelData(c);
      for (let i = 0; i < length; i += 1) mono[i] += data[i] / channels;
    }
    return encodeWav(mono, decoded.sampleRate);
  } finally {
    await ctx.close();
  }
}

function speakText(text: string, onEnd?: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onEnd?.();
    return;
  }
  const clean = text.replace(/[#*_`]/g, "").trim().slice(0, 600);
  if (!clean) {
    onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(clean);
  utter.rate = 1;
  const voices = window.speechSynthesis.getVoices();
  const preferred = voices.find((v) => /^en/i.test(v.lang));
  if (preferred) utter.voice = preferred;
  let completed = false;
  const finish = () => {
    if (completed) return;
    completed = true;
    onEnd?.();
  };
  utter.onend = finish;
  utter.onerror = finish;
  try {
    window.speechSynthesis.speak(utter);
  } catch {
    finish();
  }
}

function isWeakTranscript(text: string) {
  const cleaned = text.trim();
  if (!cleaned) return true;
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 3) return false;
  if (cleaned.length >= 18) return false;
  const compact = cleaned.toLowerCase().replace(/[^a-z0-9]/g, "");
  return /^(thankyou|thanks|you|yeah|yep|no|ok|okay|uh|um|huh|hmm)$/.test(compact);
}

function VoiceTutorContent() {
  const searchParams = useSearchParams();
  const queryWorkspaceId = searchParams.get("workspace") || "";

  const [workspaces, setWorkspaces] = useState<WorkspaceCardSummary[]>([]);
  const [workspaceId, setWorkspaceId] = useState(queryWorkspaceId);
  const [phase, setPhase] = useState<Phase>("ready");
  const [listening, setListening] = useState(false);
  const [pending, setPending] = useState(false);
  const [continuousMode, setContinuousMode] = useState(false);
  const [speakingReply, setSpeakingReply] = useState(false);
  const [turnCount, setTurnCount] = useState(0);
  const [status, setStatus] = useState(
    "Press Start listening, speak your question, then press Stop."
  );
  const [transcript, setTranscript] = useState("");
  const [typed, setTyped] = useState("");
  const [reply, setReply] = useState("");
  const [sources, setSources] = useState<{ title: string; excerpt: string }[]>([]);
  const [error, setError] = useState("");
  const [level, setLevel] = useState(0);
  const [peakLevel, setPeakLevel] = useState(0);
  const [recordMs, setRecordMs] = useState(0);
  const [usage, setUsage] = useState<PlanUsageSummary | null>(null);
  const [quotaBlocked, setQuotaBlocked] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const askingRef = useRef(false);
  const voiceSessionClaimedRef = useRef(false);
  const mountedRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const levelRafRef = useRef<number | null>(null);
  const peakLevelRef = useRef(0);
  const recordStartedAtRef = useRef(0);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const listeningRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const liveSpeechRef = useRef("");
  const continuousModeRef = useRef(false);
  const speechActivityRef = useRef(false);
  const lastSpeechAtRef = useRef(0);
  const autoSubmittingRef = useRef(false);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const conversationHistoryRef = useRef<{ role: "user" | "assistant"; content: string }[]>([]);
  const startRecordingRef = useRef<(() => Promise<void>) | null>(null);
  const stopAndAskRef = useRef<(() => Promise<void>) | null>(null);

  const stopLevelMeter = useCallback(() => {
    if (levelRafRef.current != null) {
      cancelAnimationFrame(levelRafRef.current);
      levelRafRef.current = null;
    }
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    try {
      void audioCtxRef.current?.close();
    } catch {}
    audioCtxRef.current = null;
    analyserRef.current = null;
    setLevel(0);
  }, []);

  useEffect(() => {
    let active = true;
    billingApi
      .getUsage()
      .then((res) => {
        if (!active) return;
        setUsage(res.usage);
        const bonusVoice =
          (res.usage as PlanUsageSummary & { bonusVoiceCredits?: number }).bonusVoiceCredits ?? 0;
        if (
          res.usage.tier === "free" &&
          (res.usage.remaining.voice ?? 1) === 0 &&
          bonusVoice <= 0
        ) {
          setQuotaBlocked(true);
        }
      })
      .catch(() => {});
    workspacesApi
      .list({ archived: "active" })
      .then(({ workspaces: list }) => {
        if (!active) return;
        setWorkspaces(list);
        if (queryWorkspaceId && list.some((w) => w.id === queryWorkspaceId)) {
          setWorkspaceId(queryWorkspaceId);
        } else if (list.length > 0) {
          setWorkspaceId((prev) => {
            if (prev && list.some((w) => w.id === prev)) return prev;
            const withMaterials = list.find(
              (w) => (w.counts?.notes ?? 0) + (w.counts?.materials ?? 0) > 0
            );
            return withMaterials?.id || prev;
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [queryWorkspaceId]);

  useEffect(() => {
    mountedRef.current = true;
    if ("speechSynthesis" in window) window.speechSynthesis.getVoices();
    return () => {
      mountedRef.current = false;
      listeningRef.current = false;
      continuousModeRef.current = false;
      if (resumeTimerRef.current) {
        clearTimeout(resumeTimerRef.current);
        resumeTimerRef.current = null;
      }
      stopLevelMeter();
      try {
        recognitionRef.current?.abort();
      } catch {}
      try {
        mediaRecorderRef.current?.stop();
      } catch {}
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [stopLevelMeter]);

  function startLevelMeter(stream: MediaStream) {
    stopLevelMeter();
    peakLevelRef.current = 0;
    setPeakLevel(0);
    try {
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.4;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i += 1) {
          const v = (data[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / data.length);
        if (rms > peakLevelRef.current) {
          peakLevelRef.current = rms;
          setPeakLevel(rms);
        }
        const now = Date.now();
        if (rms > 0.025) {
          speechActivityRef.current = true;
          lastSpeechAtRef.current = now;
        }
        setLevel(rms);
        if (
          shouldAutoSubmitSpeech({
            continuousMode: continuousModeRef.current,
            isListening: listeningRef.current,
            isAsking: askingRef.current || autoSubmittingRef.current,
            elapsedMs: now - recordStartedAtRef.current,
            silentMs: now - lastSpeechAtRef.current,
            hasSpeechActivity: speechActivityRef.current,
            liveTranscript: liveSpeechRef.current,
          })
        ) {
          autoSubmittingRef.current = true;
          void stopAndAskRef.current?.();
          return;
        }
        levelRafRef.current = requestAnimationFrame(tick);
      };
      void ctx.resume();
      tick();
    } catch {}
  }

  function startBrowserSpeech() {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    try {
      recognitionRef.current?.abort();
    } catch {}
    liveSpeechRef.current = "";
    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.onresult = (event: Event) => {
      const ev = event as unknown as {
        resultIndex: number;
        results: SpeechRecognitionResultList;
      };
      let finalText = liveSpeechRef.current;
      let interim = "";
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        const piece = ev.results[i]?.[0]?.transcript ?? "";
        if (ev.results[i].isFinal) {
          finalText = `${finalText} ${piece}`.replace(/\s+/g, " ").trim();
        } else {
          interim += piece;
        }
      }
      liveSpeechRef.current = finalText;
      const next = `${finalText} ${interim}`.replace(/\s+/g, " ").trim();
      if (next) {
        speechActivityRef.current = true;
        lastSpeechAtRef.current = Date.now();
        setTranscript(next);
        setStatus(
          continuousModeRef.current
            ? "Speech detected — pause briefly to send automatically."
            : "Speech detected — keep talking, then press Stop."
        );
      }
    };
    recognition.onerror = () => {};
    recognition.onend = () => {
      if (!listeningRef.current || !mountedRef.current) return;
      try {
        recognition.start();
      } catch {}
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {}
  }

  const claimVoiceSessionIfNeeded = useCallback(async (): Promise<boolean> => {
    if (voiceSessionClaimedRef.current) return true;
    const bonusVoice =
      (usage as (PlanUsageSummary & { bonusVoiceCredits?: number }) | null)?.bonusVoiceCredits ?? 0;
    if (usage && usage.tier === "free" && (usage.remaining.voice ?? 1) === 0 && bonusVoice <= 0) {
      setQuotaBlocked(true);
      setError(
        `Free daily limit reached (${usage.limits.voiceDaily} Voice Tutor sessions/day). Upgrade to Pro or enable Demo Pro Preview in Settings > Plan & Usage.`
      );
      setPhase("error");
      setStatus("Free daily Voice Tutor limit reached.");
      continuousModeRef.current = false;
      setContinuousMode(false);
      return false;
    }
    try {
      const res = await billingApi.consumeVoiceSession();
      voiceSessionClaimedRef.current = true;
      setUsage(res.usage);
      setQuotaBlocked(false);
      return true;
    } catch (err) {
      if (err instanceof ApiError && (err.status === 429 || err.quotaExceeded)) {
        setQuotaBlocked(true);
        if (err.usage) setUsage(err.usage);
        setError(err.message);
        setPhase("error");
        setStatus("Free daily Voice Tutor limit reached.");
        continuousModeRef.current = false;
        setContinuousMode(false);
        return false;
      }
      return true;
    }
  }, [usage]);

  const askAi = useCallback(
    async (text: string) => {
      const question = text.trim();
      if (!question || askingRef.current) return;
      const allowed = await claimVoiceSessionIfNeeded();
      if (!allowed) return;
      askingRef.current = true;
      setPending(true);
      setPhase("thinking");
      setError("");
      setQuotaBlocked(false);
      setSources([]);
      setStatus("Preparing a clear explanation…");
      try {
        const { reply: aiReply, sources: aiSources } = await aiApi.chat(
          question,
          { workspaceId: workspaceId || undefined },
          conversationHistoryRef.current.slice(-8)
        );
        if (!mountedRef.current) return;
        const cleanReply = aiReply || "No reply received.";
        conversationHistoryRef.current = [
          ...conversationHistoryRef.current,
          { role: "user" as const, content: question },
          { role: "assistant" as const, content: cleanReply },
        ].slice(-12);
        setTurnCount((n) => n + 1);
        setReply(cleanReply);
        setSources(aiSources || []);
        setPhase("done");
        setSpeakingReply(true);
        setStatus(
          continuousModeRef.current
            ? "Speaking reply — will resume listening automatically."
            : "Answer ready — listen or read below."
        );
        speakText(cleanReply, () => {
          if (!mountedRef.current) return;
          setSpeakingReply(false);
          if (
            canResumeHandsFreeListening({
              continuousMode: continuousModeRef.current,
              mounted: mountedRef.current,
              isAsking: askingRef.current,
              isListening: listeningRef.current,
              hasError: false,
            })
          ) {
            if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
            resumeTimerRef.current = setTimeout(() => {
              if (
                canResumeHandsFreeListening({
                  continuousMode: continuousModeRef.current,
                  mounted: mountedRef.current,
                  isAsking: askingRef.current,
                  isListening: listeningRef.current,
                  hasError: false,
                })
              ) {
                void startRecordingRef.current?.();
              }
            }, HANDS_FREE_RESUME_DELAY_MS);
          }
        });
      } catch (e) {
        if (!mountedRef.current) return;
        if (e instanceof ApiError && (e.status === 429 || e.quotaExceeded)) {
          setQuotaBlocked(true);
          if (e.usage) setUsage(e.usage);
          continuousModeRef.current = false;
          setContinuousMode(false);
          setError(e.message);
          setPhase("error");
          setStatus("Free daily AI limit reached.");
        } else {
          setError(e instanceof Error ? e.message : "Voice tutor failed");
          setPhase("error");
          setStatus("Could not get a reply. Try again.");
        }
      } finally {
        askingRef.current = false;
        if (mountedRef.current) setPending(false);
      }
    },
    [claimVoiceSessionIfNeeded, workspaceId]
  );

  async function startRecording() {
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    setError("");
    setQuotaBlocked(false);
    setReply("");
    setSources([]);
    setTranscript("");
    liveSpeechRef.current = "";
    speechActivityRef.current = false;
    autoSubmittingRef.current = false;
    lastSpeechAtRef.current = Date.now();
    chunksRef.current = [];
    setSpeakingReply(false);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: true,
          channelCount: 1,
        },
      });
    } catch {
      continuousModeRef.current = false;
      setContinuousMode(false);
      setError("Microphone permission denied. Allow mic access for this site and try again.");
      setPhase("error");
      setStatus("Microphone permission required");
      return;
    }

    const mime = pickRecorderMime();
    let recorder: MediaRecorder;
    try {
      recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 128000 })
        : new MediaRecorder(stream);
    } catch {
      try {
        recorder = new MediaRecorder(stream);
      } catch {
        stream.getTracks().forEach((t) => t.stop());
        continuousModeRef.current = false;
        setContinuousMode(false);
        setError("Recording is not supported in this browser. Type your question below.");
        setPhase("error");
        return;
      }
    }

    const allowed = await claimVoiceSessionIfNeeded();
    if (!allowed) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    mediaStreamRef.current = stream;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };
    mediaRecorderRef.current = recorder;
    recorder.start(250);
    listeningRef.current = true;
    recordStartedAtRef.current = Date.now();
    lastSpeechAtRef.current = Date.now();
    startLevelMeter(stream);
    startBrowserSpeech();
    setRecordMs(0);
    recordTimerRef.current = setInterval(() => {
      setRecordMs(Date.now() - recordStartedAtRef.current);
    }, 200);
    setListening(true);
    setPhase("listening");
    setStatus(
      continuousModeRef.current
        ? "Hands-free active — speak now, pause 1.6s when finished."
        : "Mic is active — speak your full question, then press Stop."
    );
  }

  async function stopRecordingAndAsk() {
    const elapsed = Date.now() - recordStartedAtRef.current;
    if (elapsed < 1500) {
      autoSubmittingRef.current = false;
      setError("Keep speaking a bit longer, then press Stop.");
      return;
    }

    listeningRef.current = false;
    setListening(false);
    setPhase("transcribing");
    setStatus("Transcribing your voice…");
    setPending(true);
    stopLevelMeter();

    try {
      recognitionRef.current?.stop();
    } catch {}

    const liveText = (liveSpeechRef.current || transcript).trim();

    const recorder = mediaRecorderRef.current;
    const audioBlob = await new Promise<Blob | null>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        const type = (recorder?.mimeType || "audio/webm").split(";")[0] || "audio/webm";
        const blob = new Blob(chunksRef.current, { type });
        resolve(blob.size > 400 ? blob : null);
      };
      if (!recorder || recorder.state === "inactive") {
        finish();
        return;
      }
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => setTimeout(finish, 400);
      try {
        if (recorder.state === "recording") recorder.requestData();
        recorder.stop();
      } catch {
        finish();
      }
      setTimeout(finish, 3000);
    });

    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    mediaRecorderRef.current = null;

    if (liveText && !isWeakTranscript(liveText)) {
      setTranscript(liveText);
      setPending(false);
      await askAi(liveText);
      return;
    }

    if (!audioBlob) {
      setPending(false);
      continuousModeRef.current = false;
      setContinuousMode(false);
      setError("No usable audio was recorded. Allow the mic, speak clearly, then Stop.");
      setPhase("error");
      setStatus("No audio captured — try again.");
      return;
    }

    try {
      let uploadBlob = audioBlob;
      try {
        uploadBlob = await blobToWav(audioBlob);
      } catch {
        uploadBlob = new Blob([audioBlob], {
          type: (audioBlob.type || "audio/webm").split(";")[0] || "audio/webm",
        });
      }

      const { text } = await aiApi.transcribe(uploadBlob);
      if (!mountedRef.current) return;
      const cleaned = (text || "").trim();
      setTranscript(cleaned || liveText);

      const best = !isWeakTranscript(cleaned)
        ? cleaned
        : !isWeakTranscript(liveText)
          ? liveText
          : cleaned || liveText;

      if (!best || isWeakTranscript(best)) {
        setError(
          best
            ? `Heard only “${best}”. Speak the full question clearly, closer to the mic, then Stop.`
            : "Could not understand the audio. Speak closer and try again, or type your question."
        );
        setPhase("error");
        setStatus("Transcription unclear — try again.");
        setPending(false);
        return;
      }

      setTranscript(best);
      setPending(false);
      await askAi(best);
    } catch (e) {
      if (!mountedRef.current) return;
      if (e instanceof ApiError && (e.status === 429 || e.quotaExceeded)) {
        setQuotaBlocked(true);
        if (e.usage) setUsage(e.usage);
        continuousModeRef.current = false;
        setContinuousMode(false);
        setError(e.message);
        setPhase("error");
        setStatus("Daily AI transcription limit reached.");
        setPending(false);
        return;
      }
      if (liveText && !isWeakTranscript(liveText)) {
        setTranscript(liveText);
        setPending(false);
        await askAi(liveText);
        return;
      }
      setError(e instanceof Error ? e.message : "Transcription failed");
      setPhase("error");
      setStatus("Could not transcribe audio.");
      setPending(false);
    }
  }

  useEffect(() => {
    startRecordingRef.current = startRecording;
    stopAndAskRef.current = stopRecordingAndAsk;
  });

  function stopContinuousLoop() {
    continuousModeRef.current = false;
    setContinuousMode(false);
    setSpeakingReply(false);
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (listeningRef.current) {
      listeningRef.current = false;
      setListening(false);
      stopLevelMeter();
      try {
        recognitionRef.current?.abort();
      } catch {}
      try {
        mediaRecorderRef.current?.stop();
      } catch {}
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      mediaRecorderRef.current = null;
      setPhase("ready");
    }
    setStatus("Hands-free loop paused. Press Start listening or re-enable anytime.");
  }

  function toggleContinuousMode() {
    if (continuousModeRef.current) {
      stopContinuousLoop();
      return;
    }
    continuousModeRef.current = true;
    setContinuousMode(true);
    setStatus("Hands-free Continuous mode ON — speak naturally; pauses auto-send and auto-resume.");
  }

  async function toggleListen() {
    if (pending) return;
    if (listening) {
      await stopRecordingAndAsk();
      return;
    }
    await startRecording();
  }

  async function askTyped(customPrompt?: string) {
    const text = (customPrompt ?? typed).trim() || transcript.trim();
    if (!text) {
      setError("Type a question or use the microphone first.");
      return;
    }
    setTranscript(text);
    setTyped("");
    await askAi(text);
  }

  const boostedLevel = Math.min(1, level * 8);
  const orbMode = resolveVoiceOrbMode(phase, speakingReply);
  const bars = Array.from({ length: 18 }, (_, i) => {
    const centerWeight = 1 - Math.abs(i - 8.5) / 10;
    const active = (listening && boostedLevel > 0.04) || speakingReply;
    const simPulse = speakingReply ? 0.42 + Math.sin(i * 0.9) * 0.25 : boostedLevel;
    const height = active
      ? 8 + Math.min(30, simPulse * 36 * centerWeight * (0.85 + (i % 3) * 0.14))
      : 5 + Math.round(centerWeight * 6);
    return height;
  });

  const selectedWorkspace = workspaces.find((w) => w.id === workspaceId);
  const selectedMaterialCount = selectedWorkspace
    ? (selectedWorkspace.counts?.notes ?? 0) + (selectedWorkspace.counts?.materials ?? 0)
    : 0;

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Voice Tutor"
          subtitle="Spoken Q&A grounded in your workspaces with voice playback"
        />
      }
    >
      <FeatureErrorBoundary
        title="Voice Tutor encountered a display issue"
        description="Your other StudyWeb tools remain unaffected. Reload Voice Tutor to continue."
        resetLabel="Reload Voice Tutor"
      >
        <div className="mx-auto w-full max-w-[1600px] space-y-3 pb-2">
          <GlassCard className="p-3 sm:p-4">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="flex w-full min-w-0 items-center gap-2 sm:flex-1">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)]/80 text-foreground">
                  <FolderKanban className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
                    Workspace context
                  </p>
                  {workspaces.length === 0 ? (
                    <p className="text-xs leading-snug text-muted sm:truncate sm:text-sm">
                      General study mode —{" "}
                      <Link
                        href="/workspace"
                        prefetch={false}
                        className="font-medium text-foreground underline underline-offset-4 hover:opacity-80"
                      >
                        create a workspace to ground answers in your notes
                      </Link>
                    </p>
                  ) : (
                    <WorkspaceSelect
                      workspaces={workspaces}
                      value={workspaceId}
                      onChange={setWorkspaceId}
                      placeholder="General study mode (no workspace)"
                      triggerClassName="h-8 sm:h-9"
                      className="mt-0.5 sm:max-w-sm"
                      testId="voice-tutor-workspace-select"
                    />
                  )}
                </div>
              </div>
              <div className="flex w-full min-w-0 max-w-full flex-wrap items-center gap-1.5 sm:w-auto sm:shrink-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={continuousMode}
                  data-testid="voice-continuous-toggle"
                  onClick={toggleContinuousMode}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition",
                    continuousMode
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                      : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:text-foreground"
                  )}
                >
                  <Radio className={cn("h-3.5 w-3.5", continuousMode ? "animate-pulse" : "")} />
                  <span>Hands-free</span>
                  <span className="font-mono text-[10px] opacity-85">
                    {continuousMode ? "ON" : "OFF"}
                  </span>
                </button>
                {continuousMode ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    data-testid="voice-continuous-stop"
                    onClick={stopContinuousLoop}
                    className="h-8 gap-1 px-2.5 text-xs"
                  >
                    <Pause className="h-3.5 w-3.5" />
                    Pause
                  </Button>
                ) : null}
                {selectedWorkspace ? (
                  <Link
                    href={`/workspace/${selectedWorkspace.id}`}
                    prefetch={false}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2.5 font-mono text-[11px] text-muted transition hover:text-foreground"
                  >
                    <span>
                      {selectedMaterialCount}{" "}
                      {selectedMaterialCount === 1 ? "file" : "files"}
                    </span>
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                ) : null}
                <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                  <Link
                    href={
                      workspaceId
                        ? `/assistant?workspace=${encodeURIComponent(workspaceId)}`
                        : "/assistant"
                    }
                    prefetch={false}
                  >
                    Text chat
                  </Link>
                </Button>
                {usage ? (
                  <Link
                    href="/settings#plan-usage"
                    data-testid="voice-quota-pill"
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition",
                      usage.tier === "pro"
                        ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                        : usage.remaining.voice === 0
                          ? "border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                          : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:text-foreground"
                    )}
                  >
                    <Mic className="h-3 w-3" />
                    {usage.tier === "pro"
                      ? "Pro Voice"
                      : `${usage.used.voice}/${usage.limits.voiceDaily} sessions`}
                  </Link>
                ) : null}
              </div>
            </div>
            {continuousMode || turnCount > 0 ? (
              <div
                data-testid="voice-continuous-banner"
                className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--panel-divider)] pt-2 text-[11px] text-muted"
              >
                <span>
                  {continuousMode
                    ? speakingReply
                      ? "Speaking reply — will resume listening automatically right after."
                      : "Hands-free turn-taking active: speak, pause 1.6s to auto-send, and keep talking."
                    : "Conversation turn history preserved for follow-up questions."}
                </span>
                <span className="font-mono font-semibold text-foreground">
                  {turnCount} {turnCount === 1 ? "turn" : "turns"}
                </span>
              </div>
            ) : null}
          </GlassCard>

          {error ? (
            <div
              role="alert"
              data-testid={quotaBlocked ? "voice-tutor-quota-alert" : undefined}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/25 bg-red-500/8 px-3.5 py-2 text-xs text-red-600 sm:text-sm dark:text-red-400"
            >
              <span>{error}</span>
              {quotaBlocked ? (
                <Link
                  href="/settings#plan-usage"
                  className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Upgrade or Test Pro
                </Link>
              ) : null}
            </div>
          ) : null}

          <div className="grid gap-3.5 lg:grid-cols-[1.02fr_0.98fr]">
          <GlassCard className="p-4 sm:p-6">
            <div className="flex flex-col items-center text-center">
              <div className="relative mb-2.5 flex items-center justify-center sm:mb-3.5">
                <LiquidVoiceOrb
                  mode={orbMode}
                  audioLevel={speakingReply ? 0.55 : boostedLevel}
                  disabled={pending}
                  onClick={() => void toggleListen()}
                  ariaLabel={listening ? "Stop listening" : "Start listening"}
                />
              </div>

              <div className="mb-3 flex h-7 items-center justify-center gap-1 sm:mb-3.5 sm:h-8" aria-hidden="true">
                {bars.map((h, i) => (
                  <span
                    key={i}
                    className={cn(
                      "w-1 rounded-full transition-all duration-100",
                      listening
                        ? "bg-gradient-to-t from-violet-500 via-fuchsia-500 to-cyan-400"
                        : speakingReply
                          ? "bg-gradient-to-t from-emerald-500 to-sky-400"
                          : "bg-foreground/15"
                    )}
                    style={{ height: `${Math.max(4, Math.round(h * 0.78))}px` }}
                  />
                ))}
              </div>

              <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
                {phase === "listening"
                  ? "Listening"
                  : phase === "transcribing"
                    ? "Transcribing"
                    : phase === "thinking"
                      ? "Composing explanation"
                      : speakingReply
                        ? "Speaking answer"
                        : phase === "done"
                          ? "Answer ready"
                          : quotaBlocked
                            ? "Daily limit reached"
                            : phase === "error"
                              ? "Microphone unavailable"
                              : "Ready to coach"}
              </h2>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted sm:text-sm">{status}</p>
              {listening ? (
                <p className="mt-1 font-mono text-xs tabular-nums text-foreground/80">
                  {Math.max(1, Math.round(recordMs / 1000))}s
                  {peakLevel > 0.02 ? " · voice detected" : " · speak closer"}
                </p>
              ) : null}

              <Button
                className="mt-4 h-11 w-full max-w-[14rem] sm:h-10 sm:w-auto sm:min-w-[11.5rem]"
                size="default"
                variant={listening ? "danger" : "default"}
                disabled={pending || quotaBlocked}
                onClick={() => void toggleListen()}
              >
                {listening ? (
                  <>
                    <MicOff className="h-4 w-4" />
                    Stop &amp; ask
                  </>
                ) : pending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Working…
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" />
                    {phase === "done" || phase === "error" ? "Ask again" : "Start listening"}
                  </>
                )}
              </Button>

              <div className="mt-4 w-full max-w-md border-t border-[var(--panel-divider)] pt-3.5">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void askTyped();
                    }}
                    placeholder="Or type a question…"
                    disabled={pending || listening}
                    className="h-9 min-w-0 flex-1 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-sm text-foreground backdrop-blur-md outline-none placeholder:text-muted focus-visible:border-[var(--foreground)]/35 focus-visible:ring-2 focus-visible:ring-foreground/15"
                  />
                  <Button
                    type="button"
                    size="sm"
                    className="h-9 shrink-0 px-3.5"
                    disabled={pending || listening || (!typed.trim() && !transcript.trim())}
                    onClick={() => void askTyped()}
                  >
                    <Send className="h-3.5 w-3.5" />
                    Ask
                  </Button>
                </div>

                <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={pending || listening}
                      onClick={() => void askTyped(q)}
                      className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2.5 py-1 text-[11px] text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground disabled:opacity-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </GlassCard>

          <div className="flex min-w-0 flex-col gap-3">
            <GlassCard className="min-w-0 lg:h-full flex-1 p-3 sm:p-4">
              <div className="mb-2 flex items-center gap-2 border-b border-[var(--panel-divider)] pb-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)]/80 text-foreground">
                  <User className="h-3.5 w-3.5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground sm:text-sm">Your question</p>
                  <p className="text-[11px] text-muted">
                    {listening ? "Listening live…" : "Captured speech or typed prompt"}
                  </p>
                </div>
              </div>
              {transcript ? (
                <p className="break-words text-xs leading-relaxed text-foreground sm:text-sm [overflow-wrap:anywhere]">
                  {transcript}
                  {listening ? <span className="ml-1 opacity-60">▌</span> : null}
                </p>
              ) : (
                <p className="py-4 text-center text-xs text-muted sm:py-5 sm:text-sm">
                  {listening
                    ? "Speak now — transcript appears live or once you stop."
                    : phase === "transcribing"
                      ? "Turning speech into text…"
                      : "Your question will appear here."}
                </p>
              )}
            </GlassCard>

            <GlassCard className="min-w-0 lg:h-full flex-[1.25] p-3 sm:p-4">
              <div className="mb-2 flex items-center justify-between gap-2 border-b border-[var(--panel-divider)] pb-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)]/80 text-foreground">
                    <Bot className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground sm:text-sm">Tutor response</p>
                    <p className="text-[11px] text-muted">Spoken aloud and transcribed</p>
                  </div>
                </div>
                {reply ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 gap-1 px-2.5 text-xs"
                    onClick={() => speakText(reply)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Replay
                  </Button>
                ) : null}
              </div>
              {pending || phase === "transcribing" || phase === "thinking" ? (
                <div className="flex items-center gap-2 py-4 text-xs text-muted sm:py-5 sm:text-sm">
                  <Loader2 className="h-4 w-4 animate-spin text-foreground" />
                  {phase === "transcribing" ? "Transcribing voice…" : "Preparing answer…"}
                </div>
              ) : reply ? (
                <div className="space-y-2.5">
                  <p className="scrollbar-thin max-h-[220px] overflow-y-auto whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground/90 sm:text-sm [overflow-wrap:anywhere]">
                    {reply}
                  </p>
                  {sources.length > 0 ? (
                    <div className="border-t border-[var(--panel-divider)] pt-2">
                      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-muted sm:text-[11px]">
                        <BookOpen className="h-3 w-3" />
                        Referenced from workspace materials
                      </p>
                      <div className="space-y-1.5">
                        {sources.slice(0, 3).map((src, idx) => (
                          <div
                            key={`${src.title}-${idx}`}
                            className="rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)]/65 px-2.5 py-1.5 text-xs"
                          >
                            <p className="font-medium text-foreground">{src.title}</p>
                            <p className="mt-0.5 line-clamp-2 leading-relaxed text-muted">
                              {src.excerpt}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="py-4 text-center text-xs text-muted sm:py-5 sm:text-sm">
                  The spoken reply will appear here once you ask a question.
                </p>
              )}
            </GlassCard>
          </div>
        </div>
        </div>
      </FeatureErrorBoundary>
    </PageShell>
  );
}

export default function VoiceTutorPage() {
  return (
    <Suspense fallback={null}>
      <VoiceTutorContent />
    </Suspense>
  );
}
