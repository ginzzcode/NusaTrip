-- ==============================================================================
-- NUSATRIP AI — ADMIN ANALYTICS, AI USAGE LOGS & EDITABLE ABOUT CONTENT
-- ==============================================================================

-- 1. Tambah kolom peran pada profil pengguna
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user';

-- 2. Tabel log penggunaan AI untuk pemantauan di Panel Admin
CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  feature TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'success',
  error_code TEXT,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_created_at ON public.ai_usage_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_feature_status ON public.ai_usage_logs(feature, status);

ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_usage_logs FROM anon, authenticated;

-- RPC aman agar Edge Function `ai` tetap dapat mencatat pemakaian per panggilan user login
CREATE OR REPLACE FUNCTION public.log_ai_usage(
  p_feature TEXT,
  p_status TEXT DEFAULT 'success',
  p_error_code TEXT DEFAULT NULL,
  p_duration_ms INTEGER DEFAULT 0,
  p_tokens INTEGER DEFAULT 0
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  caller UUID := auth.uid();
BEGIN
  IF caller IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.ai_usage_logs (
    user_id,
    feature,
    status,
    error_code,
    duration_ms,
    total_tokens
  ) VALUES (
    caller,
    LEFT(COALESCE(NULLIF(trim(p_feature), ''), 'unknown'), 60),
    CASE WHEN p_status IN ('success', 'error', 'rate_limited') THEN p_status ELSE 'error' END,
    CASE WHEN p_error_code IS NULL THEN NULL ELSE LEFT(trim(p_error_code), 60) END,
    GREATEST(0, COALESCE(p_duration_ms, 0)),
    GREATEST(0, COALESCE(p_tokens, 0))
  );
END;
$$;

REVOKE ALL ON FUNCTION public.log_ai_usage(TEXT, TEXT, TEXT, INTEGER, INTEGER) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.log_ai_usage(TEXT, TEXT, TEXT, INTEGER, INTEGER) TO authenticated;

-- 3. Konten "Tentang Kami / About Me" yang dapat disunting melalui Panel Admin
CREATE TABLE IF NOT EXISTS public.site_about (
  id TEXT PRIMARY KEY DEFAULT 'default',
  team_name TEXT NOT NULL DEFAULT '',
  introduction TEXT NOT NULL DEFAULT '',
  story TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  members JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.site_about ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read site_about" ON public.site_about;
CREATE POLICY "Public can read site_about"
  ON public.site_about FOR SELECT
  USING (true);

REVOKE INSERT, UPDATE, DELETE ON public.site_about FROM anon, authenticated;

INSERT INTO public.site_about (id, team_name, introduction, story, email, members)
VALUES (
  'default',
  '',
  '',
  '',
  '',
  '[{"id":"member-1","name":"","role":"","bio":"","photo":"","links":{"github":"","linkedin":"","portfolio":""}}]'::jsonb
)
ON CONFLICT (id) DO NOTHING;
