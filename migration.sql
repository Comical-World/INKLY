-- SQL Migration to support the Complete Diary Experience

-- 1. Add new columns to the existing public.diary_entries table
ALTER TABLE public.diary_entries
  ADD COLUMN IF NOT EXISTS title TEXT,
  ADD COLUMN IF NOT EXISTS is_draft BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_favourite BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS word_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now());

-- 2. Add validation constraint to ensure word_count is never negative
ALTER TABLE public.diary_entries
  DROP CONSTRAINT IF EXISTS diary_entries_word_count_check,
  ADD CONSTRAINT diary_entries_word_count_check CHECK (word_count >= 0);

-- 3. Create or replace a function to automatically update the updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Create trigger on public.diary_entries to refresh updated_at on updates
DROP TRIGGER IF EXISTS on_diary_entries_update ON public.diary_entries;
CREATE TRIGGER on_diary_entries_update
  BEFORE UPDATE ON public.diary_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_update_timestamp();

-- 5. Enable RLS (Row Level Security) - already enabled, but let's make sure
ALTER TABLE public.diary_entries ENABLE ROW LEVEL SECURITY;

-- 6. Recreate complete and explicit RLS policies for select, insert, update, and delete
DROP POLICY IF EXISTS "Users can perform all actions on own diary entries" ON public.diary_entries;
DROP POLICY IF EXISTS "Users can select own diary entries" ON public.diary_entries;
DROP POLICY IF EXISTS "Users can insert own diary entries" ON public.diary_entries;
DROP POLICY IF EXISTS "Users can update own diary entries" ON public.diary_entries;
DROP POLICY IF EXISTS "Users can delete own diary entries" ON public.diary_entries;

CREATE POLICY "Users can select own diary entries" ON public.diary_entries
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own diary entries" ON public.diary_entries
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own diary entries" ON public.diary_entries
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own diary entries" ON public.diary_entries
  FOR DELETE USING (auth.uid() = user_id);

-- 7. Add performance indexes for rapid querying
CREATE INDEX IF NOT EXISTS diary_entries_user_id_idx ON public.diary_entries (user_id);
CREATE INDEX IF NOT EXISTS diary_entries_entry_date_idx ON public.diary_entries (entry_date);
CREATE INDEX IF NOT EXISTS diary_entries_user_id_entry_date_idx ON public.diary_entries (user_id, entry_date);
CREATE INDEX IF NOT EXISTS diary_entries_is_draft_idx ON public.diary_entries (is_draft);

-- 8. Add performance indexes for public.moments table
CREATE INDEX IF NOT EXISTS moments_user_id_idx ON public.moments (user_id);
CREATE INDEX IF NOT EXISTS moments_taken_at_idx ON public.moments (taken_at);
CREATE INDEX IF NOT EXISTS moments_user_id_taken_at_idx ON public.moments (user_id, taken_at);

-- 9. Add username and email columns to profiles if they don't exist
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username TEXT,
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT;
