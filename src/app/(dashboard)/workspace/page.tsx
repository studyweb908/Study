"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus, FolderKanban, Upload, Download, Trash2, ArrowRight } from "lucide-react";

type Workspace = {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
};

export default function WorkspacesPage() {
  const router = useRouter();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function loadWorkspaces() {
    try {
      const res = await fetch("/api/workspaces");
      const data = await res.json();
      setWorkspaces(data.workspaces || []);
    } catch {
      setError("Failed to load workspaces");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadWorkspaces();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setError("");
    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description }),
      });
      const data = await res.json();
      if (data.workspace) {
        router.push(`/workspace/${data.workspace.id}`);
      }
    } catch {
      setError("Failed to create workspace");
      setCreating(false);
    }
  }

  async function handleImportZip(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch("/api/workspaces/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (data.workspace) {
        router.push(`/workspace/${data.workspace.id}`);
      } else {
        setError(data.error || "Failed to import zip");
      }
    } catch {
      setError("Failed to import zip file");
    }
  }

  async function handleDelete(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this workspace?")) return;
    await fetch(`/api/workspaces/${id}`, { method: "DELETE" });
    await loadWorkspaces();
  }

  return (
    <div className="min-h-screen bg-[var(--background)] p-6 sm:p-10">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Study Workspaces</h1>
            <p className="mt-1 text-sm text-muted">Upload materials, analyze URLs, and generate study tools.</p>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".zip"
              className="hidden"
              onChange={handleImportZip}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-medium text-foreground transition hover:bg-[var(--panel-hover)]"
            >
              <Upload className="h-4 w-4" /> Import ZIP
            </button>
          </div>
        </header>

        {error ? (
          <div className="rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-500">
            {error}
          </div>
        ) : null}

        {/* Create workspace form */}
        <form onSubmit={handleCreate} className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface)] p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-foreground">Create New Workspace</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-muted">Workspace Name</label>
              <input
                type="text"
                placeholder="e.g. Advanced Biology & Calculus"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-xs text-foreground outline-none focus:ring-2 focus:ring-foreground/20"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted">Description (optional)</label>
              <input
                type="text"
                placeholder="Brief subject overview"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-xs text-foreground outline-none focus:ring-2 focus:ring-foreground/20"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-xs font-medium text-[var(--primary-fg)] transition hover:opacity-90 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> {creating ? "Creating..." : "Create Workspace"}
            </button>
          </div>
        </form>

        {/* Workspaces list */}
        <div className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">Your Workspaces</h2>
          {loading ? (
            <p className="py-12 text-center text-sm text-muted">Loading workspaces...</p>
          ) : workspaces.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--panel-border)] p-12 text-center">
              <FolderKanban className="mx-auto h-10 w-10 text-muted" />
              <p className="mt-3 text-sm font-medium text-foreground">No workspaces yet</p>
              <p className="mt-1 text-xs text-muted">Create your first workspace above to start uploading materials and generating study tools.</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {workspaces.map((ws) => (
                <div
                  key={ws.id}
                  onClick={() => router.push(`/workspace/${ws.id}`)}
                  className="group relative cursor-pointer rounded-2xl border border-[var(--panel-border)] bg-[var(--surface)] p-5 transition hover:border-[var(--foreground)]/30 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--panel-subtle)] text-foreground">
                      <FolderKanban className="h-5 w-5" />
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleDelete(e, ws.id)}
                      className="rounded-lg p-1.5 text-muted transition hover:bg-red-500/10 hover:text-red-500"
                      title="Delete workspace"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <h3 className="mt-4 font-semibold text-foreground group-hover:underline">{ws.name}</h3>
                  {ws.description ? (
                    <p className="mt-1 line-clamp-2 text-xs text-muted">{ws.description}</p>
                  ) : null}
                  <div className="mt-4 flex items-center justify-between border-t border-[var(--panel-divider)] pt-3 text-[11px] text-muted">
                    <span>Updated {new Date(ws.updatedAt).toLocaleDateString()}</span>
                    <span className="inline-flex items-center gap-1 font-medium text-foreground group-hover:translate-x-0.5 transition">
                      Open <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
