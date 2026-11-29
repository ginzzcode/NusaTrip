-- ==============================================================================
-- NUSATRIP — KATALOG DESTINASI YANG DAPAT DITAMBAHKAN DARI PANEL ADMIN
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.site_destinations (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.site_destinations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read site_destinations" ON public.site_destinations;
CREATE POLICY "Public can read site_destinations"
  ON public.site_destinations FOR SELECT
  USING (true);

-- Penulisan hanya lewat Edge Function `admin` yang memakai service role.
REVOKE INSERT, UPDATE, DELETE ON public.site_destinations FROM anon, authenticated;

CREATE INDEX IF NOT EXISTS idx_site_destinations_created_at ON public.site_destinations(created_at DESC);
