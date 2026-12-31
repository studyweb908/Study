export type QuizMissedItem = {
  index: number;
  prompt: string;
  userAnswer: string;
  expectedAnswer: string;
  explanation: string;
  points: number;
};

type QuestionInput = {
  prompt: string;
  answer: string;
  explanation?: string;
};

type ResultInput = {
  index: number;
  correct: boolean;
  points: number;
  expected: string;
  explanation?: string;
};

export function buildMistakeExplanationSummary(input: {
  prompt: string;
  userAnswer: string;
  expectedAnswer: string;
  explanation?: string;
  points?: number;
}): string {
  const existing = (input.explanation || "").trim();
  if (existing) return existing;

  const user = (input.userAnswer || "").trim();
  const expected = (input.expectedAnswer || "").trim();

  if (!user) {
    return `No answer was submitted. Review why "${expected}" correctly answers "${input.prompt}".`;
  }
  if ((input.points ?? 0) >= 100) {
    return `Exact match! "${expected}" is the correct answer.`;
  }
  if ((input.points ?? 0) >= 45) {
    return `Your answer "${user}" was partially on track, but missed key detail from the expected answer: "${expected}".`;
  }
  return `You answered "${user}", whereas the correct answer is "${expected}". Focus on the key distinction tested here before retrying.`;
}

export function extractMissedQuizItems(
  questions: QuestionInput[],
  answers: string[],
  results: ResultInput[]
): QuizMissedItem[] {
  const missed: QuizMissedItem[] = [];
  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i];
    const r = results.find((item) => item.index === i);
    if (!r || r.correct) continue;
    const userAnswer = String(answers[i] ?? "").trim();
    const expectedAnswer = String(r.expected || q.answer || "").trim();
    missed.push({
      index: i,
      prompt: q.prompt,
      userAnswer,
      expectedAnswer,
      explanation: buildMistakeExplanationSummary({
        prompt: q.prompt,
        userAnswer,
        expectedAnswer,
        explanation: r.explanation || q.explanation,
        points: r.points,
      }),
      points: r.points,
    });
  }
  return missed;
}
