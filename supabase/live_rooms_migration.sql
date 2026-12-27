-- ============================================================================
-- StudyWeb Live Group Study Rooms & Shared Quiz Challenges Migration
-- Safe & idempotent: run anytime in Supabase SQL Editor if upgrading an older DB.
-- ============================================================================

ALTER TABLE public.study_groups
  ADD COLUMN IF NOT EXISTS live_session JSONB NOT NULL DEFAULT '{"mode":"focus","status":"idle","durationMinutes":25,"startedAt":null,"targetEndMs":null,"remainingSecondsOnPause":null,"startedByUserId":null,"startedByName":null,"participantIds":[]}'::jsonb,
  ADD COLUMN IF NOT EXISTS presence JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS challenges JSONB NOT NULL DEFAULT '[]'::jsonb;

NOTIFY pgrst, 'reload schema';
