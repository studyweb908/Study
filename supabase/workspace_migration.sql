-- ============================================================================
-- StudyWeb — Incremental Workspace System Migration (Non-Destructive)
-- Safe to run on an existing StudyWeb / StudyMind Supabase database.
-- Preserves all existing users, notes, quizzes, flashcard_sets, mind_maps,
-- planner_tasks, study_groups, and activities while adding Workspace tables,
-- relational foreign keys, indexes, triggers, and Row Level Security policies.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Ensure updated_at trigger function exists
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. Workspaces table
CREATE TABLE IF NOT EXISTS public.workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  topic TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'book',
  color TEXT NOT NULL DEFAULT 'lavender',
  cover_image TEXT NOT NULL DEFAULT '',
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workspaces_user_updated
  ON public.workspaces (user_id, archived, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_workspaces_user_accessed
  ON public.workspaces (user_id, last_accessed_at DESC);

DROP TRIGGER IF EXISTS trg_workspaces_updated_at ON public.workspaces;
CREATE TRIGGER trg_workspaces_updated_at
  BEFORE UPDATE ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Workspace Summaries table
CREATE TABLE IF NOT EXISTS public.workspace_summaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  source_note_id UUID REFERENCES public.notes(id) ON DELETE SET NULL,
  source_title TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT 'Quick Summary'
    CHECK (format IN (
      'Quick Summary',
      'Detailed Summary',
      'Chapter-wise Summary',
      'Key Concepts',
      'Important Points',
      'Exam Revision Notes'
    )),
  content TEXT NOT NULL DEFAULT '',
  structured JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workspace_summaries_ws_updated
  ON public.workspace_summaries (user_id, workspace_id, updated_at DESC);

DROP TRIGGER IF EXISTS trg_workspace_summaries_updated_at ON public.workspace_summaries;
CREATE TRIGGER trg_workspace_summaries_updated_at
  BEFORE UPDATE ON public.workspace_summaries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Workspace Study Sessions table
CREATE TABLE IF NOT EXISTS public.workspace_study_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL DEFAULT 'study',
  duration_minutes INTEGER NOT NULL DEFAULT 10,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workspace_sessions_ws_created
  ON public.workspace_study_sessions (user_id, workspace_id, created_at DESC);

-- 4. Extend existing resource tables with workspace_id & workspace metadata
ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS content TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS pinned BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS favorite BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS is_rich_note BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_notes_user_workspace
  ON public.notes (user_id, workspace_id, updated_at DESC);

ALTER TABLE public.quizzes
  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS summary_id UUID REFERENCES public.workspace_summaries(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_quizzes_user_workspace
  ON public.quizzes (user_id, workspace_id, created_at DESC);

ALTER TABLE public.flashcard_sets
  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS subject TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS last_reviewed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_flashcard_sets_user_workspace
  ON public.flashcard_sets (user_id, workspace_id, updated_at DESC);

ALTER TABLE public.mind_maps
  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_mind_maps_user_workspace
  ON public.mind_maps (user_id, workspace_id, updated_at DESC);

ALTER TABLE public.planner_tasks
  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'Medium'
    CHECK (priority IN ('Low', 'Medium', 'High'));

CREATE INDEX IF NOT EXISTS idx_planner_tasks_user_workspace
  ON public.planner_tasks (user_id, workspace_id, due_date);

ALTER TABLE public.activities
  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS activity_type TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS resource_type TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS resource_id TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_activities_user_workspace
  ON public.activities (user_id, workspace_id, created_at DESC);

-- 5. Row Level Security (RLS) & Owner-Only Policies
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_study_sessions ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'workspaces',
    'workspace_summaries',
    'workspace_study_sessions',
    'notes',
    'quizzes',
    'flashcard_sets',
    'mind_maps',
    'planner_tasks',
    'activities'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS owner_select_%I ON public.%I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS owner_insert_%I ON public.%I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS owner_update_%I ON public.%I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS owner_delete_%I ON public.%I', tbl, tbl);

    EXECUTE format(
      'CREATE POLICY owner_select_%I ON public.%I FOR SELECT USING (auth.uid() = user_id)',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY owner_insert_%I ON public.%I FOR INSERT WITH CHECK (auth.uid() = user_id)',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY owner_update_%I ON public.%I FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY owner_delete_%I ON public.%I FOR DELETE USING (auth.uid() = user_id)',
      tbl, tbl
    );
  END LOOP;
END $$;

-- Service role grants for Next.js server-side API routes
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

NOTIFY pgrst, 'reload schema';
