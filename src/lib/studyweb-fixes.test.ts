import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeNoteFileType,
  resolveJwtSecret,
  signJwt,
  verifyJwt,
} from "./supabase-server";
import { normalizeAiQuizQuestions } from "./server-ai";
import { gradeWorkspaceQuestion, mapFileType } from "./workspace-server";

test("normalizeNoteFileType maps all common extensions and labels to Supabase CHECK values", () => {
  assert.equal(normalizeNoteFileType("PDF"), "PDF");
  assert.equal(normalizeNoteFileType("pdf"), "PDF");
  assert.equal(normalizeNoteFileType("DOCX", "lecture.docx"), "Document");
  assert.equal(normalizeNoteFileType("TXT", "notes.txt"), "Document");
  assert.equal(normalizeNoteFileType("Web Link"), "Document");
  assert.equal(normalizeNoteFileType("PPTX", "slides.pptx"), "Presentation");
  assert.equal(normalizeNoteFileType("PNG", "diagram.png"), "Image");
  assert.equal(normalizeNoteFileType("JPG", "board.jpg"), "Image");
  assert.equal(normalizeNoteFileType("image/webp"), "Image");
  assert.equal(normalizeNoteFileType(undefined, "chapter-3.pdf"), "PDF");
  assert.equal(normalizeNoteFileType(undefined, "unknown.bin"), "Document");

  assert.equal(mapFileType("application/pdf", "notes.pdf"), "PDF");
  assert.equal(mapFileType("text/plain", "notes.txt"), "Document");
  assert.equal(mapFileType("image/png", "photo.png"), "Image");
  assert.equal(
    mapFileType(
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "deck.pptx"
    ),
    "Presentation"
  );
});

test("resolveJwtSecret is deterministic across serverless cold starts when JWT_SECRET is omitted", () => {
  const envA = {
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "service-role-secret-value",
  };
  const envB = {
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "service-role-secret-value",
  };

  const secretA = resolveJwtSecret(envA, "fallback-1");
  const secretB = resolveJwtSecret(envB, "fallback-2");
  assert.equal(secretA, secretB);
  assert.notEqual(secretA, "fallback-1");

  const explicit = resolveJwtSecret(
    { ...envA, JWT_SECRET: "explicit-production-secret" },
    "fallback-1"
  );
  assert.equal(explicit, "explicit-production-secret");

  const differentProject = resolveJwtSecret(
    {
      SUPABASE_URL: "https://other.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "different-role-key",
    },
    "fallback-1"
  );
  assert.notEqual(secretA, differentProject);
});

test("signJwt and verifyJwt round-trip valid tokens and reject tampered ones", () => {
  const token = signJwt({ id: "user-123", email: "student@studyweb.app" });
  const decoded = verifyJwt(token);
  assert.deepEqual(decoded, { id: "user-123", email: "student@studyweb.app" });

  const tampered = `${token.slice(0, -4)}AAAA`;
  assert.equal(verifyJwt(tampered), null);
  assert.equal(verifyJwt("not.a.valid.jwt"), null);
});

test("normalizeAiQuizQuestions resolves MCQ letter answers and cleans true/false & short answers", () => {
  const cleaned = normalizeAiQuizQuestions(
    [
      {
        type: "mcq",
        prompt: "Which organelle synthesizes most cellular ATP?",
        options: ["Ribosome", "Mitochondrion", "Golgi apparatus", "Lysosome"],
        answer: "B",
        explanation: "Mitochondria drive oxidative phosphorylation.",
      },
      {
        type: "true_false",
        prompt: "Photosynthesis light reactions occur in the thylakoid membrane.",
        answer: "true",
        explanation: "Photosystems I and II sit in the thylakoid membrane.",
      },
      {
        type: "short",
        prompt: "What molecule carries electrons to the Calvin cycle?",
        answer: "NADPH",
        explanation: "NADPH provides reducing power for carbon fixation.",
      },
      {
        // Malformed empty prompt should be dropped
        type: "mcq",
        prompt: "  ",
        options: ["A", "B"],
        answer: "A",
      },
    ],
    5
  );

  assert.equal(cleaned.length, 3);
  assert.equal(cleaned[0].type, "mcq");
  assert.equal(cleaned[0].answer, "Mitochondrion");
  assert.equal(cleaned[1].type, "true_false");
  assert.deepEqual(cleaned[1].options, ["True", "False"]);
  assert.equal(cleaned[1].answer, "True");
  assert.equal(cleaned[2].type, "short");
  assert.equal(cleaned[2].answer, "NADPH");
});

test("gradeWorkspaceQuestion awards 0..100 points accurately across question types", () => {
  const mcq = {
    id: "q1",
    type: "mcq" as const,
    prompt: "Capital of France?",
    options: ["Berlin", "Paris", "Rome", "Madrid"],
    answer: "Paris",
    explanation: "Paris is the capital of France.",
  };

  const right = gradeWorkspaceQuestion(mcq, "Paris");
  assert.equal(right.correct, true);
  assert.equal(right.points, 100);

  const wrong = gradeWorkspaceQuestion(mcq, "Berlin");
  assert.equal(wrong.correct, false);
  assert.equal(wrong.points, 0);

  const shortQ = {
    id: "q2",
    type: "short" as const,
    prompt: "Describe oxidative phosphorylation.",
    answer: "ATP synthesis driven by proton gradient across mitochondrial membrane",
    explanation: "Chemiosmosis powers ATP synthase.",
  };
  const partial = gradeWorkspaceQuestion(
    shortQ,
    "ATP synthesis using a proton gradient in the mitochondrial membrane"
  );
  assert.equal(partial.correct, true);
  assert.ok(partial.points >= 65 && partial.points <= 100);
});
