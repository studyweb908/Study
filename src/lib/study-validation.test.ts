import test from "node:test";
import assert from "node:assert/strict";
import {
  gradeQuizAnswer,
  normalizeAiQuizQuestions,
  normalizeNoteFileType,
  resolveJwtSecret,
} from "./study-validation";

test("normalizeNoteFileType maps extensions, MIME types, and legacy labels to valid Supabase CHECK values", () => {
  assert.equal(normalizeNoteFileType("pdf"), "PDF");
  assert.equal(normalizeNoteFileType("application/pdf"), "PDF");
  assert.equal(normalizeNoteFileType("unknown", "lecture1.PDF"), "PDF");

  assert.equal(normalizeNoteFileType("pptx"), "Presentation");
  assert.equal(normalizeNoteFileType("ppt"), "Presentation");
  assert.equal(
    normalizeNoteFileType("application/vnd.openxmlformats-officedocument.presentationml.presentation"),
    "Presentation"
  );
  assert.equal(normalizeNoteFileType("", "slides.pptx"), "Presentation");

  assert.equal(normalizeNoteFileType("PNG"), "Image");
  assert.equal(normalizeNoteFileType("image/jpeg"), "Image");
  assert.equal(normalizeNoteFileType("", "diagram.webp"), "Image");

  // Previously violated notes.file_type CHECK constraint
  assert.equal(normalizeNoteFileType("DOCX"), "Document");
  assert.equal(normalizeNoteFileType("TXT"), "Document");
  assert.equal(normalizeNoteFileType("Web Link"), "Document");
  assert.equal(normalizeNoteFileType("MD", "notes.md"), "Document");
  assert.equal(normalizeNoteFileType("", "notes.txt"), "Document");
});

test("resolveJwtSecret is deterministic across serverless cold starts and respects explicit JWT_SECRET", () => {
  const explicit = resolveJwtSecret(
    { JWT_SECRET: "custom-prod-secret", SUPABASE_SERVICE_ROLE_KEY: "srv-key" },
    "fallback"
  );
  assert.equal(explicit, "custom-prod-secret");

  // Two independent serverless instances with identical Supabase env but no JWT_SECRET
  const instanceA = resolveJwtSecret(
    {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-key-123",
    },
    "random-a"
  );
  const instanceB = resolveJwtSecret(
    {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-key-123",
    },
    "random-b"
  );
  assert.equal(instanceA, instanceB);
  assert.notEqual(instanceA, "random-a");
  assert.equal(instanceA.length, 64);

  // Distinct projects produce distinct secrets
  const otherProject = resolveJwtSecret(
    {
      SUPABASE_URL: "https://other.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-key-999",
    },
    "random-c"
  );
  assert.notEqual(instanceA, otherProject);

  // Local dev with no env falls back to provided fallback secret
  assert.equal(resolveJwtSecret({}, "local-fallback"), "local-fallback");
});

test("normalizeAiQuizQuestions resolves letter answers, true/false, match pairs, and filters malformed entries", () => {
  const normalized = normalizeAiQuizQuestions([
    {
      type: "mcq",
      prompt: "Which organelle synthesizes most cellular ATP via oxidative phosphorylation?",
      options: ["Golgi apparatus", "Mitochondria", "Ribosome", "Lysosome"],
      answer: "B",
      explanation: "Mitochondria house the electron transport chain and ATP synthase.",
    },
    {
      type: "mcq",
      prompt: "What molecule carries electrons to the Calvin cycle?",
      options: ["NADPH", "DNA", "Cellulose", "Urea"],
      answer: "nadph",
      explanation: "NADPH supplies reducing power for carbon fixation.",
    },
    {
      type: "true_false",
      prompt: "Photosynthesis light reactions occur in the thylakoid membrane.",
      answer: "true",
      explanation: "Photosystems I and II are embedded in the thylakoid membrane.",
    },
    {
      type: "match",
      prompt: "Match each metabolic stage with its cellular location.",
      matchPairs: [
        { left: "Glycolysis", right: "Cytoplasm" },
        { left: "Krebs cycle", right: "Mitochondrial matrix" },
      ],
      answer: "ignored",
      explanation: "Glycolysis is cytosolic; the Krebs cycle runs in the matrix.",
    },
    {
      // Too short / malformed -> filtered out
      type: "mcq",
      prompt: "Bad?",
      options: ["A", "B"],
      answer: "A",
    },
  ]);

  assert.equal(normalized.length, 4);
  assert.equal(normalized[0].answer, "Mitochondria");
  assert.equal(normalized[1].answer, "NADPH");
  assert.deepEqual(normalized[2].options, ["True", "False"]);
  assert.equal(normalized[2].answer, "True");
  assert.equal(normalized[3].type, "match");
  assert.equal(normalized[3].answer, "Glycolysis=Cytoplasm; Krebs cycle=Mitochondrial matrix");
});

test("gradeQuizAnswer scores consistently on a 0..100 scale across all question types", () => {
  assert.deepEqual(
    gradeQuizAnswer({ type: "mcq", answer: "Mitochondria" }, "mitochondria"),
    { correct: true, points: 100 }
  );
  assert.deepEqual(
    gradeQuizAnswer({ type: "mcq", answer: "Mitochondria" }, "Ribosome"),
    { correct: false, points: 0 }
  );

  assert.deepEqual(
    gradeQuizAnswer({ type: "true_false", answer: "False" }, "false"),
    { correct: true, points: 100 }
  );

  assert.deepEqual(
    gradeQuizAnswer({ type: "fill_blank", answer: "chlorophyll" }, "Chlorophyll"),
    { correct: true, points: 100 }
  );

  assert.deepEqual(
    gradeQuizAnswer(
      {
        type: "match",
        answer: "A=1; B=2",
        matchPairs: [
          { left: "Glycolysis", right: "Cytoplasm" },
          { left: "Krebs cycle", right: "Matrix" },
        ],
      },
      "Glycolysis=Cytoplasm; Krebs cycle=Matrix"
    ),
    { correct: true, points: 100 }
  );

  const partialMatch = gradeQuizAnswer(
    {
      type: "match",
      answer: "A=1; B=2",
      matchPairs: [
        { left: "Glycolysis", right: "Cytoplasm" },
        { left: "Krebs cycle", right: "Matrix" },
      ],
    },
    "Glycolysis=Cytoplasm; Krebs cycle=Wrong"
  );
  assert.equal(partialMatch.correct, false);
  assert.equal(partialMatch.points, 50);

  const shortOk = gradeQuizAnswer(
    {
      type: "short",
      answer: "ATP synthase uses the proton gradient across the inner mitochondrial membrane to phosphorylate ADP into ATP.",
    },
    "Proton gradient drives ATP synthase across the mitochondrial membrane to produce ATP from ADP"
  );
  assert.equal(shortOk.correct, true);
  assert.ok(shortOk.points >= 60);
});

test("normalizeAiQuizQuestions enforces allowedTypes filter and supports up to 20 questions", () => {
  const mixedSample = [
    {
      type: "mcq",
      prompt: "Which enzyme fixes carbon during the Calvin cycle?",
      options: ["RuBisCO", "Hexokinase", "Catalase", "Helicase"],
      answer: "RuBisCO",
    },
    {
      type: "true_false",
      prompt: "DNA polymerase synthesizes the new strand in the 5' to 3' direction.",
      answer: "True",
    },
    {
      type: "fill_blank",
      prompt: "The enzyme ____ unwinds the DNA double helix during replication.",
      answer: "helicase",
    },
    {
      type: "match",
      prompt: "Match each replication enzyme to its role.",
      matchPairs: [
        { left: "Primase", right: "Synthesizes RNA primer" },
        { left: "Ligase", right: "Joins Okazaki fragments" },
      ],
      answer: "Primase=Synthesizes RNA primer; Ligase=Joins Okazaki fragments",
    },
    {
      type: "short",
      prompt: "Why is lagging strand synthesis discontinuous?",
      answer: "DNA polymerase only extends in the 5' to 3' direction.",
    },
  ];

  const onlyTf = normalizeAiQuizQuestions(mixedSample, 10, ["true_false"]);
  assert.equal(onlyTf.length, 1);
  assert.equal(onlyTf[0].type, "true_false");

  const mixedInteractive = normalizeAiQuizQuestions(mixedSample, 10, [
    "mcq",
    "true_false",
    "fill_blank",
    "match",
  ]);
  assert.equal(mixedInteractive.length, 4);
  assert.ok(mixedInteractive.every((q) => q.type !== "short"));

  // Malformed match when short is disallowed should be dropped rather than converted to short
  const strictMatch = normalizeAiQuizQuestions(
    [
      {
        type: "match",
        prompt: "Match these two incomplete biology terms.",
        matchPairs: [{ left: "Only one", right: "Pair" }],
        answer: "Only one=Pair",
      },
    ],
    5,
    ["match"]
  );
  assert.equal(strictMatch.length, 0);

  // Supports up to 20 questions
  const twentyItems = Array.from({ length: 22 }, (_, i) => ({
    type: "true_false",
    prompt: `Statement number ${i + 1} verifies cellular respiration conservation laws.`,
    answer: i % 2 === 0 ? "True" : "False",
  }));
  const normalizedTwenty = normalizeAiQuizQuestions(twentyItems, 20, ["true_false"]);
  assert.equal(normalizedTwenty.length, 20);
});

