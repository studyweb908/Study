-- ============================================================================
-- StudyMind AI — Supabase PostgreSQL Schema
-- Paste this entire script into Supabase Dashboard -> SQL Editor -> New Query
-- and click "Run".
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Auto-update updated_at column trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. Users
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT,
  google_id TEXT UNIQUE,
  avatar TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  preferences JSONB NOT NULL DEFAULT '{"language":"en","theme":"dark","aiResponseLength":"balanced"}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON public.users (LOWER(email));

DROP TRIGGER IF EXISTS trg_users_updated_at ON public.users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Notes
CREATE TABLE IF NOT EXISTS public.notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('PDF', 'Document', 'Image', 'Presentation')),
  file_url TEXT NOT NULL,
  page_count INTEGER NOT NULL DEFAULT 0,
  extracted_text TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notes_user_created ON public.notes (user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_notes_updated_at ON public.notes;
CREATE TRIGGER trg_notes_updated_at
  BEFORE UPDATE ON public.notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Quizzes
CREATE TABLE IF NOT EXISTS public.quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  note_id UUID REFERENCES public.notes(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'Medium' CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  attempts JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quizzes_user_created ON public.quizzes (user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_quizzes_updated_at ON public.quizzes;
CREATE TRIGGER trg_quizzes_updated_at
  BEFORE UPDATE ON public.quizzes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Flashcard Sets
CREATE TABLE IF NOT EXISTS public.flashcard_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  note_id UUID REFERENCES public.notes(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  cards JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_flashcard_sets_user_created ON public.flashcard_sets (user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_flashcard_sets_updated_at ON public.flashcard_sets;
CREATE TRIGGER trg_flashcard_sets_updated_at
  BEFORE UPDATE ON public.flashcard_sets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Mind Maps
CREATE TABLE IF NOT EXISTS public.mind_maps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  note_id UUID REFERENCES public.notes(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  nodes JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mind_maps_user_created ON public.mind_maps (user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_mind_maps_updated_at ON public.mind_maps;
CREATE TRIGGER trg_mind_maps_updated_at
  BEFORE UPDATE ON public.mind_maps
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Planner Tasks
CREATE TABLE IF NOT EXISTS public.planner_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Done')),
  scheduled_time TEXT NOT NULL DEFAULT '09:00 AM',
  due_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_planner_tasks_user_due ON public.planner_tasks (user_id, due_date);
CREATE INDEX IF NOT EXISTS idx_planner_tasks_reminder ON public.planner_tasks (status, reminder_sent, due_date);

DROP TRIGGER IF EXISTS trg_planner_tasks_updated_at ON public.planner_tasks;
CREATE TRIGGER trg_planner_tasks_updated_at
  BEFORE UPDATE ON public.planner_tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Study Groups
CREATE TABLE IF NOT EXISTS public.study_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  invite_code TEXT NOT NULL UNIQUE,
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  member_roles JSONB NOT NULL DEFAULT '[]'::jsonb,
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  announcements JSONB NOT NULL DEFAULT '[]'::jsonb,
  files JSONB NOT NULL DEFAULT '[]'::jsonb,
  tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
  planner_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  quiz_scores JSONB NOT NULL DEFAULT '[]'::jsonb,
  activities JSONB NOT NULL DEFAULT '[]'::jsonb,
  live_session JSONB NOT NULL DEFAULT '{"mode":"focus","status":"idle","durationMinutes":25,"startedAt":null,"targetEndMs":null,"remainingSecondsOnPause":null,"startedByUserId":null,"startedByName":null,"participantIds":[]}'::jsonb,
  presence JSONB NOT NULL DEFAULT '[]'::jsonb,
  challenges JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.study_groups
  ADD COLUMN IF NOT EXISTS live_session JSONB NOT NULL DEFAULT '{"mode":"focus","status":"idle","durationMinutes":25,"startedAt":null,"targetEndMs":null,"remainingSecondsOnPause":null,"startedByUserId":null,"startedByName":null,"participantIds":[]}'::jsonb,
  ADD COLUMN IF NOT EXISTS presence JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS challenges JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_study_groups_invite_code ON public.study_groups (invite_code);
CREATE INDEX IF NOT EXISTS idx_study_groups_updated ON public.study_groups (updated_at DESC);

DROP TRIGGER IF EXISTS trg_study_groups_updated_at ON public.study_groups;
CREATE TRIGGER trg_study_groups_updated_at
  BEFORE UPDATE ON public.study_groups
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Activities
CREATE TABLE IF NOT EXISTS public.activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  subject TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activities_user_created ON public.activities (user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_activities_updated_at ON public.activities;
CREATE TRIGGER trg_activities_updated_at
  BEFORE UPDATE ON public.activities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. Workspaces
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

CREATE INDEX IF NOT EXISTS idx_workspaces_user_updated ON public.workspaces (user_id, archived, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_workspaces_user_accessed ON public.workspaces (user_id, last_accessed_at DESC);

DROP TRIGGER IF EXISTS trg_workspaces_updated_at ON public.workspaces;
CREATE TRIGGER trg_workspaces_updated_at
  BEFORE UPDATE ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 10. Workspace Summaries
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

CREATE INDEX IF NOT EXISTS idx_workspace_summaries_ws_updated ON public.workspace_summaries (user_id, workspace_id, updated_at DESC);

DROP TRIGGER IF EXISTS trg_workspace_summaries_updated_at ON public.workspace_summaries;
CREATE TRIGGER trg_workspace_summaries_updated_at
  BEFORE UPDATE ON public.workspace_summaries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 11. Workspace Study Sessions
CREATE TABLE IF NOT EXISTS public.workspace_study_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL DEFAULT 'study',
  duration_minutes INTEGER NOT NULL DEFAULT 10,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workspace_sessions_ws_created ON public.workspace_study_sessions (user_id, workspace_id, created_at DESC);

-- Workspace relational linkages & metadata columns on existing learning tables
ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS content TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS pinned BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS favorite BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS is_rich_note BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_notes_user_workspace ON public.notes (user_id, workspace_id, updated_at DESC);

ALTER TABLE public.quizzes
  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS summary_id UUID REFERENCES public.workspace_summaries(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_quizzes_user_workspace ON public.quizzes (user_id, workspace_id, created_at DESC);

ALTER TABLE public.flashcard_sets
  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS subject TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS last_reviewed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_flashcard_sets_user_workspace ON public.flashcard_sets (user_id, workspace_id, updated_at DESC);

ALTER TABLE public.mind_maps
  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_mind_maps_user_workspace ON public.mind_maps (user_id, workspace_id, updated_at DESC);

ALTER TABLE public.planner_tasks
  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'Medium'
    CHECK (priority IN ('Low', 'Medium', 'High'));

CREATE INDEX IF NOT EXISTS idx_planner_tasks_user_workspace ON public.planner_tasks (user_id, workspace_id, due_date);

ALTER TABLE public.activities
  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS activity_type TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS resource_type TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS resource_id TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_activities_user_workspace ON public.activities (user_id, workspace_id, created_at DESC);

-- ============================================================================
-- Row Level Security (RLS)
-- Locks down direct browser access via the public anon key and enforces
-- per-user owner-only policies. The server-side backend uses
-- SUPABASE_SERVICE_ROLE_KEY after verifying the user's JWT and ownership.
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcard_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mind_maps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planner_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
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

-- Ensure server-side service_role has full table/sequence privileges
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;

-- Refresh PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';
