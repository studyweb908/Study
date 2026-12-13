export type FeatureCategoryId =
  | "ai-learning"
  | "study-organization"
  | "practice-revision"
  | "productivity";

export type StudyWebFeature = {
  id: string;
  name: string;
  appRoute: string;
  category: FeatureCategoryId;
  shortDesc: string;
  benefit: string;
  whatItDoes: string;
  whyItMatters: string;
  howStudentsUseIt: string;
  previewSummary: string;
  previewItems: string[];
};

export const STUDYWEB_BRAND = {
  name: "StudyWeb",
  tagline: "Learn Smarter. Understand Deeper. Achieve More.",
  description:
    "StudyWeb is an AI-powered learning platform that brings intelligent tutoring, study organization, notes, quizzes, flashcards, and personalized learning tools together in one place.",
  dashboardRoute: "/dashboard",
} as const;

export const FEATURE_CATEGORIES: {
  id: FeatureCategoryId;
  title: string;
  subtitle: string;
}[] = [
  {
    id: "ai-learning",
    title: "AI Learning",
    subtitle:
      "Ask questions, clarify difficult concepts, and turn dense lecture material into structured study guides.",
  },
  {
    id: "study-organization",
    title: "Study Organization",
    subtitle:
      "Keep every subject, uploaded document, rich note, and concept map cleanly grouped in one place.",
  },
  {
    id: "practice-revision",
    title: "Practice and Revision",
    subtitle:
      "Move from passive reading to active recall with automated quizzes, flashcard decks, and mind maps.",
  },
  {
    id: "productivity",
    title: "Productivity and Collaboration",
    subtitle:
      "Plan daily study sessions, monitor quiz progress and weak topics, and study alongside classmates.",
  },
];

/**
 * Strictly reflects verified existing modules inside src/app/(dashboard)/*.
 */
export const STUDYWEB_FEATURES: StudyWebFeature[] = [
  {
    id: "ai-tutor",
    name: "AI Tutor & Assistant",
    appRoute: "/assistant",
    category: "ai-learning",
    shortDesc:
      "Ask questions and get clear explanations grounded directly in your uploaded study notes.",
    benefit: "Resolve confusion immediately without losing focus.",
    whatItDoes:
      "Provides a conversational study tutor that references the notes you select and cites relevant excerpts from your materials.",
    whyItMatters:
      "Generic web searches pull you out of context. Grounded answers stay focused on the exact syllabus and documents you are revising.",
    howStudentsUseIt:
      "Select a note in the AI Assistant, ask for step-by-step explanations, or request simplified analogies for tough chapters.",
    previewSummary: "Source-grounded answers tied directly to your uploaded notes.",
    previewItems: [
      "Attach any uploaded note as context",
      "View cited excerpts alongside replies",
      "Keep conversation history across study sessions",
    ],
  },
  {
    id: "voice-tutor",
    name: "Voice Tutor",
    appRoute: "/voice-tutor",
    category: "ai-learning",
    shortDesc:
      "Talk through concepts hands-free using speech-enabled AI study explanations.",
    benefit: "Review topics aloud when typing slows you down.",
    whatItDoes:
      "Lets students speak questions and listen to clear conceptual explanations inside a dedicated voice study interface.",
    whyItMatters:
      "Explaining and hearing concepts aloud reinforces memory and makes quick revision easier between classes.",
    howStudentsUseIt:
      "Open Voice Tutor during review sessions to quiz yourself verbally or ask follow-up questions without switching windows.",
    previewSummary: "Hands-free verbal study sessions inside your workspace.",
    previewItems: [
      "Speak questions directly from your browser",
      "Receive structured conceptual explanations",
      "Switch smoothly between voice and text tools",
    ],
  },
  {
    id: "summariser",
    name: "AI Summariser",
    appRoute: "/summariser",
    category: "ai-learning",
    shortDesc:
      "Distill long readings and lecture notes into concise overviews, key points, and exam tips.",
    benefit: "Capture the core ideas of a chapter in minutes.",
    whatItDoes:
      "Transforms pasted text or saved notes into structured summaries including a quick overview, key points, and revision takeaways.",
    whyItMatters:
      "Condensed notes make pre-exam review dramatically faster without skipping critical cause-and-effect details.",
    howStudentsUseIt:
      "Choose an uploaded note or paste lecture text, generate a structured breakdown, and review key points before taking a quiz.",
    previewSummary: "Structured overviews, key points, and exam revision notes.",
    previewItems: [
      "Quick Overview and bulleted Key Points",
      "Exam Tips and Remember This highlights",
      "Six workspace summary formats available",
    ],
  },
  {
    id: "workspace",
    name: "Subject Workspaces",
    appRoute: "/workspace",
    category: "study-organization",
    shortDesc:
      "Organize each course or exam into its own workspace holding notes, summaries, quizzes, flashcards, mind maps, and tasks.",
    benefit: "Every subject stays clean, self-contained, and exportable.",
    whatItDoes:
      "Creates dedicated subject hubs where notes, uploaded files, URLs, summaries, practice quizzes, decks, and tasks live together.",
    whyItMatters:
      "Scattered folders slow down revision. Keeping each course unified lets you move from reading to testing in one click.",
    howStudentsUseIt:
      "Create a workspace per class, upload slides or write rich notes, pin key files, and even export or import workspaces as ZIP archives.",
    previewSummary: "All-in-one course containers with ZIP backup export and import.",
    previewItems: [
      "Filter by subject, search, or archive completed courses",
      "Pin and favorite high-priority study notes",
      "Export or import complete subject workspaces",
    ],
  },
  {
    id: "notes",
    name: "Smart Notes & Document Library",
    appRoute: "/notes",
    category: "study-organization",
    shortDesc:
      "Upload PDFs, Word documents, presentations, images, and text files into a searchable personal library.",
    benefit: "Keep all course materials accessible and ready for AI tools.",
    whatItDoes:
      "Stores uploaded study files with extracted text so they can immediately power AI chat, summaries, quizzes, flashcards, and mind maps.",
    whyItMatters:
      "You never have to copy-paste the same chapter across multiple apps—upload once and use everywhere in StudyWeb.",
    howStudentsUseIt:
      "Upload lecture files from your device, organize them in your library, and launch revision tools straight from any note.",
    previewSummary: "Central library for uploaded documents and extracted study text.",
    previewItems: [
      "Supports PDFs, documents, presentations, and text",
      "Automatic text extraction for AI study tools",
      "Direct launch into chat, quizzes, and flashcards",
    ],
  },
  {
    id: "mind-maps",
    name: "Visual Mind Maps",
    appRoute: "/mind-maps",
    category: "study-organization",
    shortDesc:
      "Generate and edit visual concept trees from your notes to see how big ideas connect.",
    benefit: "Understand topic hierarchies at a glance.",
    whatItDoes:
      "Builds interactive parent-child concept nodes from your study notes and lets you rename, inspect, and update branches.",
    whyItMatters:
      "Seeing the big-picture structure of a chapter helps you connect individual facts instead of memorizing isolated lines.",
    howStudentsUseIt:
      "Generate a mind map from a chapter note, explore branch details, and refine nodes as your understanding deepens.",
    previewSummary: "Interactive concept maps generated directly from your notes.",
    previewItems: [
      "Auto-structured root and branch concept nodes",
      "Editable titles, labels, and node details",
      "Saved inside your Mind Maps library and Workspaces",
    ],
  },
  {
    id: "quizzes",
    name: "AI Quiz Generator",
    appRoute: "/quizzes",
    category: "practice-revision",
    shortDesc:
      "Generate custom practice quizzes from your notes with instant grading and attempt history.",
    benefit: "Test recall before exam day and pinpoint gaps early.",
    whatItDoes:
      "Creates Easy, Medium, or Hard quizzes (multiple choice, true/false, and short answer) from your study notes and tracks every score.",
    whyItMatters:
      "Active testing reveals what you actually remember versus what only looked familiar while rereading.",
    howStudentsUseIt:
      "Pick a note and difficulty level, answer each question, review expected answers, and watch scores feed into your progress tracker.",
    previewSummary: "Practice tests with difficulty levels, grading, and attempt logs.",
    previewItems: [
      "Easy, Medium, and Hard difficulty modes",
      "Instant answer checking with expected solutions",
      "Attempt history linked to weak-topic insights",
    ],
  },
  {
    id: "flashcards",
    name: "Smart Flashcards",
    appRoute: "/flashcards",
    category: "practice-revision",
    shortDesc:
      "Turn lecture notes into flippable Q&A flashcard decks with difficulty ratings for fast revision.",
    benefit: "Build daily active-recall habits without manual card typing.",
    whatItDoes:
      "Automatically builds structured question-and-answer decks from your notes and lets you mark cards as known or difficult inside workspaces.",
    whyItMatters:
      "Spaced, repeated recall is one of the highest-impact ways to lock in definitions, formulas, and processes.",
    howStudentsUseIt:
      "Generate a deck from any note, flip through cards before class or exams, and focus extra reviews on difficult cards.",
    previewSummary: "Auto-generated Q&A revision decks with difficulty tracking.",
    previewItems: [
      "Generate decks directly from saved notes",
      "Flip cards and rate items as known or difficult",
      "Create and edit custom decks inside workspaces",
    ],
  },
  {
    id: "planner",
    name: "Study Planner",
    appRoute: "/planner",
    category: "productivity",
    shortDesc:
      "Schedule daily and weekly study tasks with times, priorities, and clear completion states.",
    benefit: "Stay consistent and avoid last-minute cramming.",
    whatItDoes:
      "Provides Today and Week task views where you can create study tasks, assign times and due dates, and move items through Pending, In Progress, and Done.",
    whyItMatters:
      "Breaking exam preparation into scheduled daily actions turns overwhelming workloads into steady progress.",
    howStudentsUseIt:
      "Plan your week every Sunday, check off completed revision blocks, and keep subject-specific tasks linked to each workspace.",
    previewSummary: "Daily and weekly task scheduling with status tracking.",
    previewItems: [
      "Today and weekly schedule views",
      "Pending, In Progress, and Done status workflow",
      "Synced with your Dashboard overview",
    ],
  },
  {
    id: "progress",
    name: "Progress & Weak-Topic Analytics",
    appRoute: "/progress",
    category: "productivity",
    shortDesc:
      "Visualize study hours, quiz averages, flashcards studied, activity trends, and weak topics.",
    benefit: "Focus revision time where it raises your score most.",
    whatItDoes:
      "Aggregates your real notes, quiz scores, flashcard volume, completed tasks, and recent activity into 7-day trend charts and weak-topic lists.",
    whyItMatters:
      "Clear feedback helps you spot topics scoring below 70% so you can review them deliberately instead of guessing.",
    howStudentsUseIt:
      "Check your Dashboard and Progress charts weekly to review quiz trends, inspect weak topics, and monitor activity streaks.",
    previewSummary: "Live charts for quiz scores, study time, and weak topics.",
    previewItems: [
      "7-day trends for study hours, scores, and activity",
      "Automatic weak-topic flagging for scores under 70%",
      "Full activity history timeline in Recent Activity",
    ],
  },
  {
    id: "groups",
    name: "Study Groups",
    appRoute: "/groups",
    category: "productivity",
    shortDesc:
      "Create or join peer study groups with invite codes, group chat, shared files, tasks, and quiz leaderboards.",
    benefit: "Stay accountable and share resources with classmates.",
    whatItDoes:
      "Supports student-created groups with shareable invite codes, real-time messaging, announcements, file sharing, shared tasks, and quiz scoreboards.",
    whyItMatters:
      "Studying with peers keeps momentum high and gives everyone one organized space for group exam prep.",
    howStudentsUseIt:
      "Create a group for your course, share the invite code, post exam announcements, and track shared preparation tasks together.",
    previewSummary: "Collaborative course groups with chat, files, and shared tasks.",
    previewItems: [
      "One-click invite codes for classmates",
      "Group chat, announcements, and shared file list",
      "Shared task checklist and quiz leaderboard",
    ],
  },
];

export type FaqItem = {
  id: string;
  category: "Getting Started" | "Features & AI" | "Accounts & Security";
  question: string;
  answer: string;
};

export const STUDYWEB_FAQS: FaqItem[] = [
  {
    id: "what-is-studyweb",
    category: "Getting Started",
    question: "What is StudyWeb?",
    answer:
      "StudyWeb is an all-in-one AI-powered learning workspace designed for students. It brings together an AI Tutor, Subject Workspaces, Notes, AI Summariser, Quiz Generator, Flashcards, Mind Maps, Study Planner, Progress Analytics, Voice Tutor, and Study Groups in a single platform.",
  },
  {
    id: "how-does-it-work",
    category: "Getting Started",
    question: "How does StudyWeb work?",
    answer:
      "Create a free student account, sign in to enter your StudyWeb dashboard, organize courses into Workspaces or upload your notes, and use StudyWeb's built-in AI tools to ask questions, summarize material, practice with quizzes and flashcards, and monitor your progress over time.",
  },
  {
    id: "is-studyweb-free",
    category: "Getting Started",
    question: "Is StudyWeb free?",
    answer:
      "StudyWeb offers a Free tier that provides access to your personal dashboard, Workspaces, Notes, Study Planner, and core study tools. Higher-capacity Pro plan details are configurable on our Pricing page once billing is enabled.",
  },
  {
    id: "how-ai-tutor-works",
    category: "Features & AI",
    question: "How does the AI Tutor work?",
    answer:
      "In the AI Assistant, you can ask any study question or attach one of your uploaded notes as context. StudyWeb sends your request securely through our server-side AI endpoint and returns a clear explanation along with relevant excerpts from your selected note.",
  },
  {
    id: "upload-documents",
    category: "Features & AI",
    question: "Can I upload documents?",
    answer:
      "Yes. Both the Notes library and Subject Workspaces let you upload PDFs, documents, presentations, and text files. StudyWeb extracts readable text so you can summarize, quiz, and chat directly against your own materials.",
  },
  {
    id: "create-quizzes",
    category: "Features & AI",
    question: "Can I create quizzes?",
    answer:
      "Yes. You can generate practice quizzes from your saved notes or inside any Subject Workspace, choose Easy, Medium, or Hard difficulty, submit answers for instant scoring, and review attempt history in Progress Analytics.",
  },
  {
    id: "create-flashcards",
    category: "Features & AI",
    question: "Can I create flashcards?",
    answer:
      "Yes. StudyWeb generates question-and-answer flashcard decks from your notes and lets you create or edit custom decks inside Subject Workspaces, marking cards as known or difficult as you revise.",
  },
  {
    id: "create-account",
    category: "Accounts & Security",
    question: "How do I create an account?",
    answer:
      "Click 'Start Learning Free' or visit the Sign Up page, enter your full name, email address, and password, accept the Terms and Privacy Policy, and you will be signed in directly to your StudyWeb dashboard.",
  },
  {
    id: "data-security",
    category: "Accounts & Security",
    question: "Is my data secure?",
    answer:
      "Student passwords are hashed server-side using scrypt with per-user salts, API sessions use signed JWT authentication, private dashboard routes require an active session, and AI provider keys remain strictly server-side — never exposed in the browser.",
  },
  {
    id: "contact-support",
    category: "Accounts & Security",
    question: "How can I contact support?",
    answer:
      "Use the Contact Us page to send questions, report technical issues, or share feedback directly through StudyWeb's validated contact form.",
  },
];

export type PricingPlan = {
  id: "free" | "pro";
  name: string;
  badge: string;
  priceLabel: string;
  billingNote: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
  highlighted?: boolean;
  features: string[];
};

/**
 * Configurable presentation-only pricing.
 * No prices are fabricated; values can be supplied via NEXT_PUBLIC_PRO_PRICE_LABEL when billing is configured.
 */
export function getPricingPlans(): {
  plans: PricingPlan[];
  billingConfigured: boolean;
} {
  const configuredProPrice = process.env.NEXT_PUBLIC_PRO_PRICE_LABEL?.trim();
  const billingConfigured = Boolean(configuredProPrice);

  return {
    billingConfigured,
    plans: [
      {
        id: "free",
        name: "Free",
        badge: "Available now",
        priceLabel: "Free",
        billingNote: "No credit card required",
        description:
          "Core StudyWeb learning environment for students getting organized and revising smarter.",
        ctaLabel: "Start Learning Free",
        ctaHref: "/signup",
        features: [
          "Personal StudyWeb Dashboard & Activity tracking",
          "Subject Workspaces with rich notes & file uploads",
          "AI Tutor & Summariser access with standard usage",
          "AI Quiz Generator, Flashcards & Visual Mind Maps",
          "Daily & Weekly Study Planner",
          "Study Groups with invite codes and shared tasks",
        ],
      },
      {
        id: "pro",
        name: "Pro",
        badge: billingConfigured ? "Expanded limits" : "Configurable tier",
        priceLabel: configuredProPrice || "Configurable",
        billingNote: billingConfigured
          ? "Configured via platform billing"
          : "Pricing will appear once a payment provider is connected",
        description:
          "Designed for heavy exam preparation with higher AI limits and expanded workspace capacity.",
        ctaLabel: billingConfigured ? "Get Started" : "Contact Us for Pro",
        ctaHref: billingConfigured ? "/signup" : "/contact",
        highlighted: true,
        features: [
          "Everything included in the Free plan",
          "Higher AI Tutor, Summariser, and generation limits",
          "Expanded document upload and workspace capacity",
          "Priority support for exam-season study workflows",
          "Early access to upcoming advanced revision capabilities",
        ],
      },
    ],
  };
}

export function getSiteBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.CLIENT_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    "https://studyweb.app"
  ).replace(/\/$/, "");
}
