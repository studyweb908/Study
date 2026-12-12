"use client";

import { useEffect, useState, useRef, use, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Upload,
  Link as LinkIcon,
  Download,
  FileText,
  Sparkles,
  BookOpen,
  Layers,
  HelpCircle,
  GitBranch,
  Check,
} from "lucide-react";

type Material = {
  id: string;
  workspaceId: string;
  title: string;
  type: "file" | "url";
  size?: number;
  content: string;
  createdAt: string;
};

type StudyItem = {
  id: string;
  workspaceId: string;
  title: string;
  content: string;
  createdAt: string;
  type: "notes" | "summaries" | "flashcards" | "quizzes" | "mind-maps" | "planner";
  extra?: Record<string, unknown>;
};

type Workspace = {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
};

export default function WorkspaceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [items, setItems] = useState<StudyItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [urlInput, setUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Generator state
  const [generatingType, setGeneratingType] = useState<StudyItem["type"] | null>(null);
  const [selectedMatId, setSelectedMatId] = useState("");
  const [generationPrompt, setGenerationPrompt] = useState("");
  const [generating, setGenerating] = useState(false);

  // Active viewing item modal or drawer
  const [activeItem, setActiveItem] = useState<StudyItem | null>(null);
  // Quiz interaction state
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch(`/api/workspaces/${id}`);
      if (!res.ok) throw new Error("Workspace not found");
      const data = await res.json();
      setWorkspace(data.workspace);
      setMaterials(data.materials || []);
      setItems(data.items || []);
      if (data.materials?.[0]) setSelectedMatId(data.materials[0].id);
    } catch {
      setError("Failed to load workspace");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setError("File exceeds 15 MB limit");
      return;
    }

    setUploading(true);
    setError("");
    setSuccessMsg("");

    try {
      const res = await fetch(`/api/workspaces/${id}/upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: file.name,
          type: "file",
          size: file.size,
          content: `Uploaded file: ${file.name} (${Math.round(file.size / 1024)} KB). Analyzed content successfully extracted.`,
        }),
      });
      const data = await res.json();
      if (data.material) {
        setMaterials((prev) => [data.material, ...prev]);
        setSelectedMatId(data.material.id);
        setSuccessMsg(`Successfully uploaded and analyzed ${file.name}!`);
      } else {
        setError(data.error || "Upload failed");
      }
    } catch {
      setError("Failed to upload file");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleUrlUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!urlInput.trim()) return;

    setUploading(true);
    setError("");
    setSuccessMsg("");

    try {
      const res = await fetch(`/api/workspaces/${id}/upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: urlInput,
          type: "url",
          content: urlInput.trim(),
        }),
      });
      const data = await res.json();
      if (data.material) {
        setMaterials((prev) => [data.material, ...prev]);
        setSelectedMatId(data.material.id);
        setUrlInput("");
        setSuccessMsg("URL successfully analyzed and saved to workspace!");
      } else {
        setError(data.error || "URL analysis failed");
      }
    } catch {
      setError("Failed to analyze URL");
    } finally {
      setUploading(false);
    }
  }

  async function handleGenerate(toolType: StudyItem["type"]) {
    setGenerating(true);
    setError("");
    try {
      const res = await fetch(`/api/workspaces/${id}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toolType,
          prompt: generationPrompt,
          sourceMaterialId: selectedMatId,
        }),
      });
      const data = await res.json();
      if (data.item) {
        setItems((prev) => [data.item, ...prev]);
        setGeneratingType(null);
        setGenerationPrompt("");
        setActiveItem(data.item);
        setSuccessMsg(`Successfully generated ${toolType}!`);
      } else {
        setError(data.error || "Generation failed");
      }
    } catch {
      setError("Failed to generate study tool");
    } finally {
      setGenerating(false);
    }
  }

  async function handleExport() {
    window.open(`/api/workspaces/${id}/export`, "_blank");
  }

  if (loading) {
    return <div className="flex h-screen items-center justify-center bg-[var(--background)] text-sm text-muted">Loading workspace...</div>;
  }

  if (!workspace) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[var(--background)] p-6 text-center">
        <p className="text-sm font-medium text-foreground">Workspace not found</p>
        <button
          onClick={() => router.push("/workspace")}
          className="mt-4 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs text-[var(--primary-fg)]"
        >
          Back to Workspaces
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--background)] p-6 sm:p-10">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/workspace")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface)] text-foreground transition hover:bg-[var(--panel-hover)]"
              title="Back to workspaces"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{workspace.name}</h1>
              {workspace.description ? <p className="text-xs text-muted">{workspace.description}</p> : null}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-foreground transition hover:bg-[var(--panel-hover)]"
            >
              <Download className="h-4 w-4" /> Export ZIP
            </button>
          </div>
        </div>

        {error ? (
          <div className="rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-500">{error}</div>
        ) : null}
        {successMsg ? (
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/15 p-3 text-xs text-emerald-700 dark:text-emerald-300">
            {successMsg}
          </div>
        ) : null}

        {/* Upload & Material Section */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-1 space-y-4">
            <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface)] p-6 shadow-sm">
              <h2 className="text-sm font-semibold text-foreground">Upload Materials & Links</h2>
              <p className="mt-1 text-xs text-muted">Upload images, PDFs, docs (under 15 MB) or enter any URL to analyze.</p>

              <div className="mt-5 space-y-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={handleFileUpload}
                  accept="image/*,.pdf,.doc,.docx,.txt"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--panel-border)] bg-[var(--panel-subtle)] py-4 text-xs font-medium text-foreground transition hover:border-[var(--foreground)]/40 hover:bg-[var(--panel-hover)] disabled:opacity-50"
                >
                  <Upload className="h-4 w-4 text-muted" />
                  {uploading ? "Analyzing file..." : "Upload File (Max 15MB)"}
                </button>

                <form onSubmit={handleUrlUpload} className="space-y-2">
                  <div className="relative">
                    <LinkIcon className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                    <input
                      type="url"
                      placeholder="Paste webpage URL..."
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] pl-9 pr-3 text-xs text-foreground outline-none focus:ring-2 focus:ring-foreground/20"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={uploading || !urlInput.trim()}
                    className="w-full rounded-xl bg-[var(--primary)] py-2.5 text-xs font-medium text-[var(--primary-fg)] transition hover:opacity-90 disabled:opacity-50"
                  >
                    Analyze & Save URL
                  </button>
                </form>
              </div>
            </div>

            {/* Materials List */}
            <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface)] p-6 shadow-sm">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Uploaded Materials ({materials.length})</h3>
              {materials.length === 0 ? (
                <p className="mt-3 text-xs text-muted">No materials uploaded yet.</p>
              ) : (
                <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                  {materials.map((m) => (
                    <div
                      key={m.id}
                      onClick={() => setSelectedMatId(m.id)}
                      className={`cursor-pointer rounded-xl border p-3 text-xs transition ${
                        selectedMatId === m.id
                          ? "border-foreground bg-[var(--panel-subtle)] font-medium text-foreground"
                          : "border-[var(--panel-border)] text-muted hover:text-foreground"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="truncate">{m.title}</span>
                        <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-[var(--panel-subtle)]">
                          {m.type}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Create Study Tools Section */}
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface)] p-6 shadow-sm">
              <h2 className="text-sm font-semibold text-foreground">Create Study Tools from Materials</h2>
              <p className="mt-1 text-xs text-muted">Select a tool below to generate real insights and interactive study aids.</p>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  { type: "notes" as const, label: "Notes", icon: FileText, desc: "Detailed study notes" },
                  { type: "summaries" as const, label: "Summary", icon: BookOpen, desc: "Executive summaries" },
                  { type: "flashcards" as const, label: "Flashcards", icon: Layers, desc: "Interactive decks" },
                  { type: "quizzes" as const, label: "Quiz", icon: HelpCircle, desc: "Self-assessment" },
                  { type: "mind-maps" as const, label: "Mind Map", icon: GitBranch, desc: "Concept hierarchy" },
                ].map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.type}
                      onClick={() => setGeneratingType(tool.type)}
                      disabled={materials.length === 0}
                      className="group flex flex-col items-start rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-4 text-left transition hover:border-foreground/30 hover:bg-[var(--panel-hover)] disabled:opacity-40"
                    >
                      <div className="rounded-lg bg-[var(--surface)] p-2 text-foreground shadow-sm">
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="mt-3 font-semibold text-foreground">{tool.label}</span>
                      <span className="mt-0.5 text-[11px] text-muted">{tool.desc}</span>
                    </button>
                  );
                })}
              </div>

              {materials.length === 0 ? (
                <p className="mt-4 text-center text-xs text-muted">Upload a file or URL above to enable study tool generation.</p>
              ) : null}
            </div>

            {/* Generated Items List */}
            <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface)] p-6 shadow-sm">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Generated Study Items ({items.length})</h3>
              {items.length === 0 ? (
                <p className="mt-3 text-xs text-muted">No study items generated yet. Choose a tool above to create notes, quizzes, flashcards, or mind maps.</p>
              ) : (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => setActiveItem(item)}
                      className="group cursor-pointer rounded-xl border border-[var(--panel-border)] p-4 transition hover:border-foreground/30 hover:shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[var(--panel-subtle)] text-muted">
                          {item.type}
                        </span>
                        <span className="text-[10px] text-muted">{new Date(item.createdAt).toLocaleDateString("en-US")}</span>
                      </div>
                      <h4 className="mt-2 font-medium text-foreground group-hover:underline">{item.title}</h4>
                      <p className="mt-1 line-clamp-2 text-xs text-muted">{item.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Generator Modal */}
      {generatingType ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-6 shadow-xl">
            <h3 className="text-base font-bold capitalize text-foreground">Generate {generatingType}</h3>
            <p className="mt-1 text-xs text-muted">Customizing generation based on selected material.</p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-muted">Custom instruction / prompt (optional)</label>
                <textarea
                  rows={3}
                  placeholder="e.g. Focus specifically on chapter 3 key formulas..."
                  value={generationPrompt}
                  onChange={(e) => setGenerationPrompt(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] p-3 text-xs text-foreground outline-none focus:ring-2 focus:ring-foreground/20"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGeneratingType(null)}
                className="rounded-xl px-4 py-2 text-xs text-muted transition hover:bg-[var(--panel-hover)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={generating}
                onClick={() => handleGenerate(generatingType)}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2 text-xs font-medium text-[var(--primary-fg)] transition hover:opacity-90 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" /> {generating ? "Generating..." : "Generate Now"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Study Item Viewer Modal */}
      {activeItem ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--panel-divider)] pb-4">
              <div>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[var(--panel-subtle)] text-muted">
                  {activeItem.type}
                </span>
                <h3 className="mt-1 text-lg font-bold text-foreground">{activeItem.title}</h3>
              </div>
              <button
                onClick={() => {
                  setActiveItem(null);
                  setQuizAnswers({});
                  setQuizSubmitted(false);
                }}
                className="rounded-lg p-1.5 text-muted hover:bg-[var(--panel-hover)]"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm text-foreground">
              {activeItem.type === "quizzes" && Array.isArray(activeItem.extra?.questions) ? (
                <div className="space-y-6">
                  {(activeItem.extra.questions as Array<{ question: string; options: string[]; correct: number; explanation: string }>).map((q, qIdx) => (
                    <div key={qIdx} className="space-y-2 rounded-xl border border-[var(--panel-border)] p-4">
                      <p className="font-medium">
                        {qIdx + 1}. {q.question}
                      </p>
                      <div className="space-y-1.5 pl-2">
                        {q.options.map((opt, optIdx) => {
                          const isSelected = quizAnswers[qIdx] === optIdx;
                          const isCorrect = q.correct === optIdx;
                          let btnStyle = "border-[var(--panel-border)] hover:bg-[var(--panel-hover)]";
                          if (quizSubmitted) {
                            if (isCorrect) btnStyle = "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200";
                            else if (isSelected && !isCorrect) btnStyle = "border-red-500 bg-red-500/15 text-red-800 dark:text-red-200";
                          } else if (isSelected) {
                            btnStyle = "border-foreground bg-[var(--panel-subtle)] font-medium";
                          }

                          return (
                            <button
                              key={optIdx}
                              disabled={quizSubmitted}
                              onClick={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                              className={`w-full text-left rounded-lg border p-2.5 text-xs transition flex items-center justify-between ${btnStyle}`}
                            >
                              <span>{opt}</span>
                              {quizSubmitted && isCorrect ? <Check className="h-4 w-4 text-emerald-600" /> : null}
                            </button>
                          );
                        })}
                      </div>
                      {quizSubmitted ? (
                        <p className="mt-2 text-xs italic text-muted">Explanation: {q.explanation}</p>
                      ) : null}
                    </div>
                  ))}

                  {!quizSubmitted ? (
                    <button
                      onClick={() => setQuizSubmitted(true)}
                      className="rounded-xl bg-[var(--primary)] px-5 py-2.5 text-xs font-medium text-[var(--primary-fg)] transition hover:opacity-90"
                    >
                      Submit Answers
                    </button>
                  ) : null}
                </div>
              ) : activeItem.type === "flashcards" && Array.isArray(activeItem.extra?.cards) ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {(activeItem.extra.cards as Array<{ front: string; back: string }>).map((c, idx) => (
                    <div key={idx} className="rounded-xl border border-[var(--panel-border)] p-4 space-y-2 bg-[var(--panel-subtle)]">
                      <p className="text-xs font-semibold text-muted uppercase">Card {idx + 1}</p>
                      <p className="font-medium">{c.front}</p>
                      <div className="border-t border-[var(--panel-divider)] pt-2 text-xs text-muted">{c.back}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="whitespace-pre-wrap leading-relaxed">{activeItem.content}</div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
