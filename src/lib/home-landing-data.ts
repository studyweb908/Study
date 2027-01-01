export type HeroSubjectId = "bio" | "cs" | "jee" | "law";

export type HeroOutputMode = "summary" | "quiz" | "flashcard";

export type HeroTransformPreset = {
  id: HeroSubjectId;
  tabLabel: string;
  discipline: string;
  workspaceTitle: string;
  sourceRef: string;
  rawNote: string;
  summaryTitle: string;
  summaryPoints: readonly string[];
  quizQuestion: string;
  quizOptions: readonly string[];
  correctIndex: number;
  quizExplanation: string;
  flashcardFront: string;
  flashcardBack: string;
};

export const HERO_TRANSFORM_PRESETS: readonly HeroTransformPreset[] = [
  {
    id: "bio",
    tabLabel: "Biology",
    discipline: "Biology / Pre-Med",
    workspaceTitle: "Cellular Respiration · Lecture 4",
    sourceRef: "Slide p.14–18",
    rawNote:
      "glycolysis = cytosol 2 atp net?? check nadh vs fadh2 yield + proton gradient in inner membrane...",
    summaryTitle: "ATP synthesis pathways across membranes",
    summaryPoints: [
      "Glycolysis splits glucose in the cytosol for 2 net ATP + pyruvate [Slide p.14].",
      "Oxidative phosphorylation uses the H+ gradient across the inner membrane for ~28–32 ATP [Slide p.18].",
    ],
    quizQuestion:
      "Which stage drives ATP synthase using a proton gradient?",
    quizOptions: [
      "Glycolysis (cytosol)",
      "Citric acid cycle",
      "Oxidative phosphorylation",
    ],
    correctIndex: 2,
    quizExplanation:
      "Electrons from NADH and FADH2 power proton pumps along the inner mitochondrial membrane [Slide p.18].",
    flashcardFront:
      "Where is ATP synthase located during oxidative phosphorylation?",
    flashcardBack:
      "Embedded in the inner mitochondrial membrane, powered by the H+ electrochemical gradient.",
  },
  {
    id: "cs",
    tabLabel: "CS & Eng",
    discipline: "CS / Engineering",
    workspaceTitle: "Graph Search · Algorithms Ch. 6",
    sourceRef: "Notes p.9–12",
    rawNote:
      "bfs uses queue O(V+E), unweighted shortest path. wait why does dijkstra fail w/ negative weights??",
    summaryTitle: "BFS vs. Dijkstra shortest-path invariants",
    summaryPoints: [
      "BFS finds fewest-edge paths in unweighted graphs in O(V + E) time [Notes p.9].",
      "Dijkstra assumes non-negative weights; negative edges can invalidate settled vertices [Notes p.12].",
    ],
    quizQuestion:
      "Why can Dijkstra produce an incorrect path on negative edge weights?",
    quizOptions: [
      "Queue overflows on cycles",
      "A settled vertex distance can shrink later",
      "BFS runs asymptotically slower",
    ],
    correctIndex: 1,
    quizExplanation:
      "Once Dijkstra marks a vertex final, it never re-relaxes shorter paths discovered via negative edges [Notes p.12].",
    flashcardFront:
      "What is the time complexity of BFS using an adjacency list?",
    flashcardBack:
      "O(V + E), since each vertex enters the queue once and each adjacency list is scanned once.",
  },
  {
    id: "jee",
    tabLabel: "JEE / NEET",
    discipline: "JEE / NEET / Boards",
    workspaceTitle: "Chemical Equilibrium · Unit 7",
    sourceRef: "NCERT p.204–207",
    rawNote:
      "Kp = Kc(RT)^dn... when is delta n = 0? pressure raise shifts fewer moles side right?",
    summaryTitle: "Kp–Kc relation and Le Chatelier shifts",
    summaryPoints: [
      "Kp = Kc(RT)^Δn where Δn equals gaseous product moles minus reactant moles [NCERT p.204].",
      "Higher pressure shifts equilibrium toward fewer gas moles unless Δn = 0 [NCERT p.207].",
    ],
    quizQuestion:
      "For H2(g) + I2(g) ⇌ 2HI(g), what is the relation between Kp and Kc?",
    quizOptions: [
      "Kp = Kc (because Δn = 0)",
      "Kp > Kc at high T",
      "Kp = Kc / RT",
    ],
    correctIndex: 0,
    quizExplanation:
      "Product moles (2) equal reactant moles (1 + 1), so Δn = 0 and (RT)^0 = 1 [NCERT p.204].",
    flashcardFront:
      "How does adding an inert gas at constant volume affect equilibrium?",
    flashcardBack:
      "No shift — partial pressures of reactants and products stay unchanged.",
  },
  {
    id: "law",
    tabLabel: "Law",
    discipline: "Law / Humanities",
    workspaceTitle: "Standards of Review · ConLaw III",
    sourceRef: "Casebook p.42–45",
    rawNote:
      "strict scrutiny = compelling interest + narrow tailoring? vs rational basis test burden?",
    summaryTitle: "Constitutional scrutiny tiers compared",
    summaryPoints: [
      "Strict scrutiny requires a compelling government interest and narrowly tailored means [Casebook p.42].",
      "Rational basis upholds laws reasonably related to any legitimate public goal [Casebook p.45].",
    ],
    quizQuestion:
      "Who carries the burden of proof when strict scrutiny applies?",
    quizOptions: [
      "The challenging party",
      "The government",
      "The appellate clerk",
    ],
    correctIndex: 1,
    quizExplanation:
      "Unlike rational basis, strict scrutiny presumes invalidity unless the government proves compelling need [Casebook p.42].",
    flashcardFront:
      "Name the two prongs required to survive strict scrutiny.",
    flashcardBack:
      "1) Compelling government interest, and 2) narrowly tailored (least restrictive) means.",
  },
];

export type LandingModuleId =
  | "ai-tutor"
  | "quizzes"
  | "flashcards"
  | "planner"
  | "mind-maps";

export type LandingModuleItem = {
  id: LandingModuleId;
  tabLabel: string;
  title: string;
  stepTag: string;
  headline: string;
  description: string;
  sampleLabel: string;
  sampleHighlight: string;
  sampleMeta: string;
  route: string;
};

export const LANDING_SPOTLIGHT_MODULES: readonly LandingModuleItem[] = [
  {
    id: "ai-tutor",
    tabLabel: "AI Tutor",
    title: "Source-Cited AI Tutor",
    stepTag: "Step 02 · Ask",
    headline: "Ask messy questions, get exact slide answers.",
    description:
      "Attach course PDFs, lecture slides, or article links once. Every explanation points straight back to your material instead of generic web fluff.",
    sampleLabel: "Grounded Answer",
    sampleHighlight:
      "Oxidative phosphorylation produces ~28–32 ATP via the inner membrane H+ gradient.",
    sampleMeta: "Cited · Lecture 4 Slide p.18",
    route: "/assistant",
  },
  {
    id: "quizzes",
    tabLabel: "Quizzes",
    title: "Practice Quizzes",
    stepTag: "Step 03 · Test",
    headline: "Find weak chapters before exam week.",
    description:
      "Build timed MCQ, true/false, or short-answer drills straight from your notes and flag any sub-topic scoring under 70% automatically.",
    sampleLabel: "Weak-Spot Alert",
    sampleHighlight: "Topic score 64% on Proton Gradient — queued for retest.",
    sampleMeta: "Auto-graded · Instant review",
    route: "/quizzes",
  },
  {
    id: "flashcards",
    tabLabel: "Flashcards",
    title: "Active Recall Flashcards",
    stepTag: "Step 02 · Recall",
    headline: "Flip 3D spaced-repetition decks anywhere.",
    description:
      "Convert chapters into rapid question-and-answer cards, rate what stuck vs. what needs another pass, and review offline without lag.",
    sampleLabel: "Spaced Queue",
    sampleHighlight: "12 cards due today · 9 marked known · 3 flagged",
    sampleMeta: "3D Flip · Keyboard & touch ready",
    route: "/flashcards",
  },
  {
    id: "planner",
    tabLabel: "Focus Planner",
    title: "Focus Timer & Study Planner",
    stepTag: "Step 03 · Plan",
    headline: "Switch focus and break without losing your session.",
    description:
      "Independent Focus and Break countdown timers persist across tabs and page reloads alongside your daily task checklist.",
    sampleLabel: "Persistent Timer",
    sampleHighlight: "Focus 18:42 paused · Break 05:00 running · Task synced",
    sampleMeta: "Saved across tabs & refresh",
    route: "/planner",
  },
  {
    id: "mind-maps",
    tabLabel: "Mind Maps",
    title: "Visual Mind Maps",
    stepTag: "Step 01 · Structure",
    headline: "See how 40 pages of syllabus fit together.",
    description:
      "Turn dense chapters into clean visual branch maps inside each subject workspace so formulas, cases, and mechanisms connect clearly.",
    sampleLabel: "Concept Map",
    sampleHighlight: "Cellular Energy -> Glycolysis -> Krebs -> ETC (ATP)",
    sampleMeta: "Exportable inside Workspace ZIP",
    route: "/mind-maps",
  },
];

export type WorkflowProofItem = {
  id: string;
  tag: string;
  title: string;
  workflow: string;
  outcome: string;
};

export const STUDENT_WORKFLOWS: readonly WorkflowProofItem[] = [
  {
    id: "cram",
    tag: "Exam Night",
    title: "Night-before exam cram",
    workflow: "Upload syllabus PDF -> Run 10-question diagnostic quiz",
    outcome: "Highlights sub-70% topics so you revise only what slips.",
  },
  {
    id: "slides",
    tag: "Lecture Backlog",
    title: "Dense 60-slide lecture deck",
    workflow: "Drop slides in Workspace -> Generate summary + 3D cards",
    outcome: "Every takeaway stays linked to its exact slide or page number.",
  },
  {
    id: "focus",
    tag: "Daily Rhythm",
    title: "Weekly weak-topic sprint",
    workflow: "Queue weak areas -> Start persistent Focus & Break blocks",
    outcome: "Timers keep state across tabs so streaks never reset mid-break.",
  },
];

export const WORKFLOW_PROOF_BADGES: readonly string[] = [
  "$0 Free forever starter tier",
  "Exact slide & page citations",
  "<70% weak-topic auto-flags",
  "Cross-tab persisted Focus Timer",
];

export type LandingPlanCard = {
  id: "free" | "pro" | "squad";
  name: string;
  price: string;
  cadence: string;
  summary: string;
  highlight: string;
  ctaLabel: string;
  href: string;
  featured: boolean;
};

export const LANDING_PLAN_CARDS: readonly LandingPlanCard[] = [
  {
    id: "free",
    name: "Free Student",
    price: "$0",
    cadence: "forever",
    summary: "3 Subject Workspaces, AI Tutor, Summaries, Quizzes, Flashcards & Planner.",
    highlight: "No credit card required",
    ctaLabel: "Start $0 Free",
    href: "/signup",
    featured: false,
  },
  {
    id: "pro",
    name: "Pro Student",
    price: "$9",
    cadence: "per month",
    summary: "Unlimited Workspaces, priority Voice & AI Tutor, ZIP exports & analytics.",
    highlight: "Most popular for finals",
    ctaLabel: "Compare Pro Plan",
    href: "/pricing",
    featured: true,
  },
  {
    id: "squad",
    name: "Study Squad",
    price: "$19",
    cadence: "per mo · 5 seats",
    summary: "Full Pro access for 5 classmates with shared flashcard decks & rooms.",
    highlight: "$3.80 per classmate",
    ctaLabel: "Compare Squad Plan",
    href: "/pricing",
    featured: false,
  },
];

export function getHeroTransformPreset(id: HeroSubjectId): HeroTransformPreset {
  return (
    HERO_TRANSFORM_PRESETS.find((preset) => preset.id === id) ??
    HERO_TRANSFORM_PRESETS[0]
  );
}
