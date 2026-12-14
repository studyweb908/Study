"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  FileText,
  FolderKanban,
  GitBranch,
  Mic,
  RotateCw,
  Send,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

function AiTutorMiniDemo() {
  const [questionIdx, setQuestionIdx] = useState(0);
  const prompts = [
    {
      q: "Why does ATP synthase need H+ ions?",
      a: "Protons flow down their gradient through ATP synthase, driving conformational changes that phosphorylate ADP to ATP.",
      cite: "Ch. 4 Bio Notes · p. 12",
    },
    {
      q: "Contrast mitosis vs meiosis",
      a: "Mitosis produces 2 identical diploid cells for growth; meiosis produces 4 genetically varied haploid gametes.",
      cite: "Lecture 6 Slides · p. 4",
    },
  ];
  const current = prompts[questionIdx];
  return (
    <div className="rounded-xl border border-violet-500/25 bg-violet-500/[0.06] p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-violet-700 dark:text-violet-300">
          Interactive Tutor Demo
        </span>
        <button
          type="button"
          onClick={() => setQuestionIdx((i) => (i + 1) % prompts.length)}
          className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2 py-0.5 text-[11px] font-medium text-white transition hover:bg-violet-500"
        >
          <Send className="h-2.5 w-2.5" />
          Next prompt
        </button>
      </div>
      <p className="mt-2 font-medium text-foreground">&ldquo;{current.q}&rdquo;</p>
      <p className="mt-1.5 leading-relaxed text-muted">{current.a}</p>
      <p className="mt-1.5 font-mono text-[10px] text-violet-700 dark:text-violet-300">
        Source: {current.cite}
      </p>
    </div>
  );
}

function VoiceTutorMiniDemo() {
  const [speaking, setSpeaking] = useState(false);
  return (
    <div className="rounded-xl border border-purple-500/25 bg-purple-500/[0.06] p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-purple-700 dark:text-purple-300">
          Voice Recall Practice
        </span>
        <button
          type="button"
          onClick={() => setSpeaking((s) => !s)}
          className={cn(
            "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition",
            speaking
              ? "bg-purple-600 text-white"
              : "border border-purple-500/30 bg-[var(--surface-solid)] text-purple-700 dark:text-purple-300"
          )}
        >
          <Mic className="h-3 w-3" />
          {speaking ? "Listening..." : "Tap to speak"}
        </button>
      </div>
      <div className="mt-2.5 flex h-7 items-end gap-1">
        {[0.4, 0.75, 0.55, 0.95, 0.65, 0.85, 0.45, 0.7, 0.5, 0.8].map((h, i) => (
          <span
            key={i}
            className={cn(
              "h-full flex-1 origin-bottom rounded-full bg-purple-500/75 transition-transform duration-300",
              speaking ? "opacity-100" : "opacity-35"
            )}
            style={{
              transform: `scaleY(${speaking ? h : Number((h * 0.4).toFixed(2))})`,
            }}
          />
        ))}
      </div>
      <p className="mt-2 text-[11px] text-muted">
        {speaking
          ? "Tutor: Great! Now explain why osmosis requires a semipermeable membrane."
          : "Tap the mic to preview spoken Socratic revision prompts."}
      </p>
    </div>
  );
}

function SummariserMiniDemo() {
  const [mode, setMode] = useState<"brief" | "exam">("brief");
  return (
    <div className="rounded-xl border border-teal-500/25 bg-teal-500/[0.06] p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-teal-700 dark:text-teal-300">
          Summary Format
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setMode("brief")}
            className={cn(
              "rounded-md px-2 py-0.5 text-[11px] font-medium transition",
              mode === "brief"
                ? "bg-teal-700 text-white"
                : "text-teal-700 hover:bg-teal-500/10 dark:text-teal-300"
            )}
          >
            Bullets
          </button>
          <button
            type="button"
            onClick={() => setMode("exam")}
            className={cn(
              "rounded-md px-2 py-0.5 text-[11px] font-medium transition",
              mode === "exam"
                ? "bg-teal-700 text-white"
                : "text-teal-700 hover:bg-teal-500/10 dark:text-teal-300"
            )}
          >
            Exam Tips
          </button>
        </div>
      </div>
      {mode === "brief" ? (
        <ul className="mt-2 space-y-1 text-[11px] text-foreground">
          <li>• Glycolysis yields 2 net ATP + pyruvate in cytosol</li>
          <li>• Krebs cycle loads NADH &amp; FADH2 in matrix</li>
        </ul>
      ) : (
        <p className="mt-2 text-[11px] leading-relaxed text-foreground">
          <strong className="text-teal-700 dark:text-teal-300">High-yield:</strong>{" "}
          Know exact ATP yield (~30–32) and where oxygen acts as final electron acceptor.
        </p>
      )}
    </div>
  );
}

function WorkspaceMiniDemo() {
  const [subject, setSubject] = useState<"Bio" | "Calc" | "Hist">("Bio");
  const stats = {
    Bio: { notes: 6, cards: 42, mastery: "86%" },
    Calc: { notes: 4, cards: 28, mastery: "79%" },
    Hist: { notes: 5, cards: 35, mastery: "91%" },
  }[subject];
  return (
    <div className="rounded-xl border border-sky-500/25 bg-sky-500/[0.06] p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-300">
          <FolderKanban className="h-3.5 w-3.5" />
          Switch Course
        </span>
        <div className="flex gap-1">
          {(["Bio", "Calc", "Hist"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setSubject(tab)}
              className={cn(
                "rounded-md px-2 py-0.5 text-[11px] font-medium transition",
                subject === tab
                  ? "bg-sky-600 text-white"
                  : "text-sky-700 hover:bg-sky-500/10 dark:text-sky-300"
              )}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-[var(--surface-solid)] p-1.5">
          <p className="font-mono text-sm font-bold text-foreground">{stats.notes}</p>
          <p className="text-[10px] text-muted">Notes</p>
        </div>
        <div className="rounded-lg bg-[var(--surface-solid)] p-1.5">
          <p className="font-mono text-sm font-bold text-foreground">{stats.cards}</p>
          <p className="text-[10px] text-muted">Cards</p>
        </div>
        <div className="rounded-lg bg-[var(--surface-solid)] p-1.5">
          <p className="font-mono text-sm font-bold text-sky-600 dark:text-sky-400">
            {stats.mastery}
          </p>
          <p className="text-[10px] text-muted">Mastery</p>
        </div>
      </div>
    </div>
  );
}

function NotesMiniDemo() {
  const [filter, setFilter] = useState<"All" | "PDF" | "Slides">("All");
  const docs = [
    { name: "Organic_Chem_Ch3.pdf", type: "PDF" },
    { name: "Thermodynamics_W4.pptx", type: "Slides" },
  ].filter((d) => filter === "All" || d.type === filter);

  return (
    <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-amber-800 dark:text-amber-300">
          Note Library Filter
        </span>
        <div className="flex gap-1">
          {(["All", "PDF", "Slides"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn(
                "rounded-md px-2 py-0.5 text-[11px] font-medium transition",
                filter === f
                  ? "bg-amber-700 text-white"
                  : "text-amber-800 hover:bg-amber-500/15 dark:text-amber-300"
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-2 space-y-1.5">
        {docs.map((doc) => (
          <div
            key={doc.name}
            className="flex items-center justify-between rounded-lg bg-[var(--surface-solid)] px-2.5 py-1.5"
          >
            <span className="inline-flex items-center gap-1.5 truncate font-medium text-foreground">
              <FileText className="h-3 w-3 shrink-0 text-amber-600" />
              {doc.name}
            </span>
            <span className="font-mono text-[10px] text-muted">{doc.type}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MindMapsMiniDemo() {
  const [selected, setSelected] = useState<"Light" | "Calvin">("Light");
  return (
    <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/[0.06] p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 font-semibold text-cyan-800 dark:text-cyan-300">
          <GitBranch className="h-3.5 w-3.5" />
          Photosynthesis Map
        </span>
        <span className="font-mono text-[10px] text-muted">Click node</span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSelected("Light")}
          className={cn(
            "flex-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition",
            selected === "Light"
              ? "border-cyan-600 bg-cyan-700 text-white"
              : "border-cyan-500/30 bg-[var(--surface-solid)] text-foreground"
          )}
        >
          Light Reactions
        </button>
        <button
          type="button"
          onClick={() => setSelected("Calvin")}
          className={cn(
            "flex-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition",
            selected === "Calvin"
              ? "border-cyan-600 bg-cyan-700 text-white"
              : "border-cyan-500/30 bg-[var(--surface-solid)] text-foreground"
          )}
        >
          Calvin Cycle
        </button>
      </div>
      <p className="mt-2 text-[11px] text-muted">
        {selected === "Light"
          ? "Thylakoid membrane → splits H2O, releases O2, produces ATP & NADPH."
          : "Stroma → fixes CO2 via RuBisCO into G3P sugars using ATP & NADPH."}
      </p>
    </div>
  );
}

function QuizzesMiniDemo() {
  const [picked, setPicked] = useState<number | null>(null);
  const options = ["Mitochondria", "Ribosome", "Golgi apparatus"];
  return (
    <div className="rounded-xl border border-rose-500/25 bg-rose-500/[0.06] p-3 text-xs">
      <p className="font-semibold text-foreground">
        Quick Quiz: Where does oxidative phosphorylation occur?
      </p>
      <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        {options.map((opt, i) => {
          const isCorrect = i === 0;
          const isPicked = picked === i;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => setPicked(i)}
              className={cn(
                "min-h-9 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 sm:text-[11px]",
                isPicked && isCorrect
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : isPicked && !isCorrect
                    ? "border-rose-600 bg-rose-600 text-white"
                    : "border-rose-500/20 bg-[var(--surface-solid)] text-foreground hover:border-rose-500/45"
              )}
            >
              {opt}
            </button>
          );
        })}
      </div>
      {picked !== null ? (
        <p className="mt-1.5 text-[11px] font-medium text-foreground">
          {picked === 0
            ? "Correct! Inner mitochondrial membrane hosts the ETC."
            : "Try again — think of the organelle with cristae."}
        </p>
      ) : null}
    </div>
  );
}

function FlashcardsMiniDemo() {
  const [flipped, setFlipped] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setFlipped((f) => !f)}
      className="w-full rounded-xl border border-orange-500/25 bg-orange-500/[0.07] p-3 text-left text-xs transition hover:border-orange-500/50"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-orange-800 dark:text-orange-300">
          {flipped ? "Answer Side" : "Question Side"}
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-orange-700 dark:text-orange-300">
          <RotateCw className="h-3 w-3" />
          Tap to flip
        </span>
      </div>
      <p className="mt-2 font-medium leading-relaxed text-foreground">
        {flipped
          ? "A state where forward and reverse reaction rates are equal, so concentrations stay constant."
          : "What defines dynamic chemical equilibrium?"}
      </p>
    </button>
  );
}

function PlannerMiniDemo() {
  const [tasks, setTasks] = useState([
    { id: 1, title: "Review Calculus limits", done: true },
    { id: 2, title: "15 Bio flashcards", done: false },
  ]);
  const toggle = (id: number) =>
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    );
  return (
    <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3 text-xs">
      <p className="font-semibold text-emerald-800 dark:text-emerald-300">
        Interactive Study Checklist
      </p>
      <div className="mt-2 space-y-1.5">
        {tasks.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => toggle(t.id)}
            className="flex w-full items-center gap-2 rounded-lg bg-[var(--surface-solid)] px-2.5 py-1.5 text-left transition hover:bg-[var(--panel-hover)]"
          >
            {t.done ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
              <Circle className="h-3.5 w-3.5 shrink-0 text-muted" />
            )}
            <span
              className={cn(
                "text-[11px] font-medium",
                t.done ? "text-muted line-through" : "text-foreground"
              )}
            >
              {t.title}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ProgressMiniDemo() {
  const [metric, setMetric] = useState<"scores" | "hours">("scores");
  const data =
    metric === "scores"
      ? [
          { day: "Mon", value: 68, label: "68%" },
          { day: "Tue", value: 74, label: "74%" },
          { day: "Wed", value: 81, label: "81%" },
          { day: "Thu", value: 86, label: "86%" },
          { day: "Fri", value: 92, label: "92%" },
        ]
      : [
          { day: "Mon", value: 45, label: "1.4h" },
          { day: "Tue", value: 70, label: "2.2h" },
          { day: "Wed", value: 60, label: "1.9h" },
          { day: "Thu", value: 85, label: "2.7h" },
          { day: "Fri", value: 95, label: "3.1h" },
        ];
  return (
    <div className="rounded-xl border border-blue-500/25 bg-blue-500/[0.06] p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-300">
          <TrendingUp className="h-3.5 w-3.5" />
          Weekly {metric === "scores" ? "Quiz Mastery" : "Study Hours"}
        </span>
        <button
          type="button"
          onClick={() => setMetric((m) => (m === "scores" ? "hours" : "scores"))}
          className="rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-medium text-white transition-colors duration-150 hover:bg-blue-500"
        >
          {metric === "scores" ? "Show Hours" : "Show Quiz %"}
        </button>
      </div>
      <div className="mt-3 grid grid-cols-5 gap-2">
        {data.map((item) => (
          <div key={item.day} className="flex flex-col items-center gap-1">
            <span className="font-mono text-[10px] font-semibold tabular-nums text-foreground">
              {item.label}
            </span>
            <div className="flex h-10 w-full items-end overflow-hidden rounded bg-blue-500/12">
              <span
                className="h-full w-full origin-bottom rounded-t bg-blue-600/85 transition-transform duration-300 dark:bg-blue-400/85"
                style={{ transform: `scaleY(${item.value / 100})` }}
              />
            </div>
            <span className="font-mono text-[10px] text-muted">{item.day}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function GroupsMiniDemo() {
  const [joined, setJoined] = useState(false);
  return (
    <div className="rounded-xl border border-red-500/25 bg-red-500/[0.06] p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-red-700 dark:text-red-300">
          <Users className="h-3.5 w-3.5" />
          Organic Chem Room
        </span>
        <button
          type="button"
          onClick={() => setJoined((j) => !j)}
          className={cn(
            "inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold transition",
            joined
              ? "bg-emerald-600 text-white"
              : "bg-red-600 text-white hover:bg-red-500"
          )}
        >
          {joined ? (
            <>
              <Check className="h-3 w-3" />
              Joined
            </>
          ) : (
            "Join Group"
          )}
        </button>
      </div>
      <p className="mt-2 text-[11px] text-muted">
        {joined
          ? "You joined! 12 shared flashcards & Friday quiz challenge unlocked."
          : "4 classmates active · Shared flashcards + live quiz leaderboard."}
      </p>
    </div>
  );
}

export function FeatureMiniDemo({ featureId }: { featureId: string }) {
  switch (featureId) {
    case "ai-tutor":
      return <AiTutorMiniDemo />;
    case "voice-tutor":
      return <VoiceTutorMiniDemo />;
    case "summariser":
      return <SummariserMiniDemo />;
    case "workspace":
      return <WorkspaceMiniDemo />;
    case "notes":
      return <NotesMiniDemo />;
    case "mind-maps":
      return <MindMapsMiniDemo />;
    case "quizzes":
      return <QuizzesMiniDemo />;
    case "flashcards":
      return <FlashcardsMiniDemo />;
    case "planner":
      return <PlannerMiniDemo />;
    case "progress":
      return <ProgressMiniDemo />;
    case "groups":
      return <GroupsMiniDemo />;
    default:
      return (
        <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/[0.06] p-3 text-xs text-muted">
          <Sparkles className="mr-1 inline h-3.5 w-3.5 text-indigo-600" />
          Interactive study module ready inside StudyWeb.
        </div>
      );
  }
}
