-- ============================================================================
-- StudyMind AI — Reset Public Schema (Deletes ALL tables & data in public)
-- Paste into Supabase Dashboard -> SQL Editor -> New Query and click "Run".
-- WARNING: This permanently deletes every table and row in your public schema.
-- ============================================================================

DO $$
DECLARE
  r RECORD;
BEGIN
  -- Drop all tables in public schema (cascades constraints, indexes, triggers, policies)
  FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
    EXECUTE 'DROP TABLE IF EXISTS public.' || quote_ident(r.tablename) || ' CASCADE';
  END LOOP;

  -- Drop helper trigger function if present
  DROP FUNCTION IF EXISTS public.set_updated_at() CASCADE;
END $$;
