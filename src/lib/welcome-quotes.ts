export type WelcomeQuote = {
  id: string;
  text: string;
  author: string;
  role: string;
};

export const STUDY_WELCOME_QUOTES: readonly WelcomeQuote[] = [
  {
    id: "feynman-curiosity",
    text: "Study hard what interests you the most in the most undisciplined, irreverent and original manner possible.",
    author: "Richard Feynman",
    role: "Nobel Laureate Physicist",
  },
  {
    id: "curie-perseverance",
    text: "Nothing in life is to be feared, it is only to be understood. Now is the time to understand more, so that we may fear less.",
    author: "Marie Curie",
    role: "Physicist & Two-Time Nobel Laureate",
  },
  {
    id: "aristotle-habit",
    text: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.",
    author: "Aristotle",
    role: "Philosopher & Educator",
  },
  {
    id: "einstein-learn",
    text: "Once you stop learning, you start dying. Curiosity has its own reason for existing.",
    author: "Albert Einstein",
    role: "Theoretical Physicist",
  },
  {
    id: "seneca-time",
    text: "Begin at once to live, and count each separate day as a separate life.",
    author: "Seneca",
    role: "Stoic Philosopher",
  },
  {
    id: "ramanujan-spark",
    text: "An equation means nothing to me unless it expresses a thought of God—a flash of pattern waiting to be uncovered.",
    author: "Srinivasa Ramanujan",
    role: "Mathematician",
  },
  {
    id: "angelou-courage",
    text: "Do the best you can until you know better. Then when you know better, do better.",
    author: "Maya Angelou",
    role: "Author & Poet",
  },
  {
    id: "davinci-depth",
    text: "Learning never exhausts the mind; every question answered opens three brighter doors.",
    author: "Leonardo da Vinci",
    role: "Polymath & Inventor",
  },
  {
    id: "clear-compound",
    text: "Every action you take is a vote for the type of person you wish to become.",
    author: "James Clear",
    role: "Author of Atomic Habits",
  },
  {
    id: "newport-focus",
    text: "Clarity about what matters provides clarity about what does not. Protect one deep hour today.",
    author: "Cal Newport",
    role: "Computer Scientist & Author",
  },
  {
    id: "kalam-dream",
    text: "Small aim is a crime; have great aim. Knowledge with action turns adversity into momentum.",
    author: "A. P. J. Abdul Kalam",
    role: "Aerospace Scientist & Teacher",
  },
  {
    id: "franklin-invest",
    text: "An investment in knowledge always pays the highest compound interest.",
    author: "Benjamin Franklin",
    role: "Scientist & Statesman",
  },
];

export function getDayOfYearIndex(date = new Date()): number {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  const oneDay = 24 * 60 * 60 * 1000;
  return Math.max(0, Math.floor(diff / oneDay));
}

export function getDailyWelcomeQuote(
  date = new Date(),
  offset = 0
): WelcomeQuote {
  const daySeed = getDayOfYearIndex(date);
  const len = STUDY_WELCOME_QUOTES.length;
  const idx = (((daySeed + offset) % len) + len) % len;
  return STUDY_WELCOME_QUOTES[idx];
}

export type DailyCelebrationCopy = {
  eyebrow: string;
  headlinePrefix: string;
  headlineHighlight: string;
  celebrationNote: string;
  streakBanner: string;
};

export function getDailyCelebrationCopy(params: {
  firstName: string;
  currentStreak: number;
  activeToday: boolean;
  pendingCount: number;
  date?: Date;
}): DailyCelebrationCopy {
  const firstName = params.firstName.trim() || "Scholar";
  const streak = Math.max(0, Math.floor(params.currentStreak));
  const date = params.date ?? new Date();
  const formattedDay = date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  if (streak >= 3) {
    return {
      eyebrow: `Checked in · ${formattedDay}`,
      headlinePrefix: "You showed up today,",
      headlineHighlight: `${firstName}.`,
      celebrationNote: params.activeToday
        ? `${streak} days unbroken and already active today — your momentum is undeniable.`
        : `You arrived today to defend your ${streak}-day streak. One focused round locks it in.`,
      streakBanner: `${streak}-Day Streak Alive`,
    };
  }

  if (streak > 0) {
    return {
      eyebrow: `Checked in · ${formattedDay}`,
      headlinePrefix: "Back in the arena,",
      headlineHighlight: `${firstName}.`,
      celebrationNote:
        params.pendingCount > 0
          ? `Great arrival — ${params.pendingCount} study block${params.pendingCount === 1 ? "" : "s"} queued to turn today into day ${streak + (params.activeToday ? 0 : 1)}.`
          : `You showed up today with a ${streak}-day spark already lit. Keep compounding.`,
      streakBanner: `${streak}-Day Streak Active`,
    };
  }

  return {
    eyebrow: `Today's Arrival · ${formattedDay}`,
    headlinePrefix: "You came in today,",
    headlineHighlight: `${firstName}.`,
    celebrationNote:
      params.pendingCount > 0
        ? `Showing up is half the win. ${params.pendingCount} task${params.pendingCount === 1 ? "" : "s"} ready — start studying and ignite Day 1.`
        : "Showing up today is the spark. Step in, lock focus, and start your streak right now.",
    streakBanner: "Day 1 Starts Today",
  };
}
