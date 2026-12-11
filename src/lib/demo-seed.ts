export const DEMO_USER_PROFILE = {
  name: "Demo Student",
  email: "demo@studymind.ai",
  bio: "Testing StudyWeb workspace in Demo Mode.",
} as const;

export function isDemoEmail(email: string | null | undefined): boolean {
  return (email || "").trim().toLowerCase() === DEMO_USER_PROFILE.email;
}

export type DemoSeedNote = {
  title: string;
  fileType: "PDF" | "Document" | "Presentation";
  fileUrl: string;
  pageCount: number;
  extractedText: string;
};

export type DemoSeedQuiz = {
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  questions: {
    type: "mcq" | "true_false" | "short";
    prompt: string;
    options?: string[];
    answer: string;
  }[];
  attempts: { score: number; takenAt: string }[];
};

export type DemoSeedFlashcardSet = {
  name: string;
  cards: { question: string; answer: string; difficulty: "easy" | "medium" | "hard" }[];
};

export type DemoSeedMindMap = {
  title: string;
  nodes: { id: string; label: string; parentId: string | null; detail?: string }[];
};

export type DemoSeedPlannerTask = {
  title: string;
  status: "Pending" | "In Progress" | "Done";
  scheduledTime: string;
  dueDate: string;
};

export type DemoSeedActivity = {
  action: string;
  subject: string;
};

export function buildDemoSeedData(now = new Date()) {
  const todayIso = now.toISOString();

  const notes: DemoSeedNote[] = [
    {
      title: "Cell Biology & ATP Synthesis",
      fileType: "PDF",
      fileUrl: "#",
      pageCount: 12,
      extractedText:
        "Cellular respiration converts glucose and oxygen into ATP, carbon dioxide, and water across three primary stages: glycolysis in the cytosol, the citric acid cycle (Krebs cycle) in the mitochondrial matrix, and oxidative phosphorylation along the inner mitochondrial membrane. ATP synthase harnesses the proton gradient across the inner membrane to phosphorylate ADP into ATP.",
    },
    {
      title: "Algorithms & Big-O Complexity",
      fileType: "Document",
      fileUrl: "#",
      pageCount: 8,
      extractedText:
        "Asymptotic notation describes algorithm runtime growth as input size n increases. Binary search runs in O(log n) time on sorted arrays, merge sort runs in O(n log n) time using divide-and-conquer, and hash table lookups average O(1) time with a well-distributed hash function.",
    },
  ];

  const quizzes: DemoSeedQuiz[] = [
    {
      title: "Cell Biology & ATP Quiz",
      difficulty: "Medium",
      questions: [
        {
          type: "mcq",
          prompt: "Where does glycolysis take place in eukaryotic cells?",
          options: [
            "Cytosol",
            "Mitochondrial matrix",
            "Golgi apparatus",
            "Nucleolus",
          ],
          answer: "Cytosol",
        },
        {
          type: "true_false",
          prompt: "ATP synthase uses a proton gradient across the inner mitochondrial membrane to generate ATP.",
          options: ["True", "False"],
          answer: "True",
        },
        {
          type: "mcq",
          prompt: "Which stage produces the largest share of ATP during aerobic respiration?",
          options: [
            "Oxidative phosphorylation",
            "Glycolysis",
            "Fermentation",
            "Transcription",
          ],
          answer: "Oxidative phosphorylation",
        },
      ],
      attempts: [{ score: 85, takenAt: todayIso }],
    },
  ];

  const flashcards: DemoSeedFlashcardSet[] = [
    {
      name: "Cell Biology Core Flashcards",
      cards: [
        {
          question: "What is the net ATP yield of glycolysis per glucose molecule?",
          answer: "2 net ATP (plus 2 NADH and 2 pyruvate molecules).",
          difficulty: "easy",
        },
        {
          question: "Where does the Krebs (citric acid) cycle occur?",
          answer: "In the mitochondrial matrix.",
          difficulty: "medium",
        },
        {
          question: "What is the final electron acceptor in the electron transport chain?",
          answer: "Molecular oxygen (O2), forming water.",
          difficulty: "medium",
        },
      ],
    },
  ];

  const mindMaps: DemoSeedMindMap[] = [
    {
      title: "Cellular Respiration Map",
      nodes: [
        { id: "root", label: "Cellular Respiration", parentId: null, detail: "Aerobic conversion of glucose into ATP." },
        { id: "gly", label: "Glycolysis", parentId: "root", detail: "Occurs in cytosol; yields 2 net ATP and 2 pyruvate." },
        { id: "krebs", label: "Krebs Cycle", parentId: "root", detail: "Mitochondrial matrix; generates NADH and FADH2." },
        { id: "etc", label: "Oxidative Phosphorylation", parentId: "root", detail: "Inner mitochondrial membrane; ATP synthase produces ~28-34 ATP." },
        { id: "etc1", label: "Proton Gradient", parentId: "etc", detail: "Chemiosmosis drives ATP synthesis." },
      ],
    },
  ];

  const plannerTasks: DemoSeedPlannerTask[] = [
    {
      title: "Review Cell Biology flashcards",
      status: "In Progress",
      scheduledTime: "10:00 AM",
      dueDate: todayIso,
    },
    {
      title: "Practice Big-O sorting problems",
      status: "Pending",
      scheduledTime: "04:00 PM",
      dueDate: todayIso,
    },
  ];

  const activities: DemoSeedActivity[] = [
    { action: "Completed quiz", subject: "Cell Biology & ATP Quiz (85%)" },
    { action: "Uploaded notes", subject: "Cell Biology & ATP Synthesis" },
    { action: "Generated flashcards", subject: "Cell Biology Core Flashcards" },
  ];

  return {
    notes,
    quizzes,
    flashcards,
    mindMaps,
    plannerTasks,
    activities,
  };
}
