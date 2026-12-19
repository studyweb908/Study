import test from "node:test";
import assert from "node:assert/strict";
import { buildMistakeExplanationSummary, extractMissedQuizItems } from "./quiz-retest";

test("buildMistakeExplanationSummary preserves server explanation or constructs fallback", () => {
  assert.equal(
    buildMistakeExplanationSummary({
      prompt: "What is 2+2?",
      userAnswer: "5",
      expectedAnswer: "4",
      explanation: "Adding two pairs yields four.",
      points: 0,
    }),
    "Adding two pairs yields four."
  );

  const fallback = buildMistakeExplanationSummary({
    prompt: "Powerhouse of the cell?",
    userAnswer: "Ribosome",
    expectedAnswer: "Mitochondria",
    points: 0,
  });
  assert.match(fallback, /Ribosome/);
  assert.match(fallback, /Mitochondria/);
});

test("extractMissedQuizItems isolates incorrect and partial answers with explanations", () => {
  const questions = [
    { prompt: "Q1", answer: "Alpha", explanation: "Alpha comes first." },
    { prompt: "Q2", answer: "Beta" },
    { prompt: "Q3", answer: "Gamma", explanation: "Gamma is third." },
  ];
  const answers = ["Alpha", "Wrong", "Gamma-ish"];
  const results = [
    { index: 0, correct: true, points: 100, expected: "Alpha", explanation: "Alpha comes first." },
    { index: 1, correct: false, points: 0, expected: "Beta" },
    { index: 2, correct: false, points: 55, expected: "Gamma", explanation: "Gamma is third." },
  ];

  const missed = extractMissedQuizItems(questions, answers, results);
  assert.equal(missed.length, 2);
  assert.equal(missed[0].index, 1);
  assert.equal(missed[0].userAnswer, "Wrong");
  assert.equal(missed[0].expectedAnswer, "Beta");
  assert.match(missed[0].explanation, /Beta/);
  assert.equal(missed[1].index, 2);
  assert.equal(missed[1].explanation, "Gamma is third.");
});
