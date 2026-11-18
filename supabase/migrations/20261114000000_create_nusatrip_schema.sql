-- ==============================================================================
-- NUSATRIP AI — SUPABASE DATABASE MIGRATION
-- Schema: profiles, trips, trip_preferences, itinerary_items
-- Row Level Security (RLS) policies included
-- ==============================================================================

-- 1. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. TRIPS TABLE
CREATE TABLE IF NOT EXISTS public.trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  start_date DATE,
  end_date DATE,
  total_days INTEGER NOT NULL DEFAULT 1,
  budget NUMERIC(12, 2) DEFAULT 0,
  origin TEXT,
  destination_id TEXT,
  stops JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 3. TRIP PREFERENCES TABLE
CREATE TABLE IF NOT EXISTS public.trip_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  trip_id UUID REFERENCES public.trips(id) ON DELETE CASCADE,
  prompt_text TEXT,
  days INTEGER NOT NULL DEFAULT 3,
  budget NUMERIC(12, 2) DEFAULT 0,
  budget_basis TEXT NOT NULL DEFAULT 'total',
  travellers INTEGER NOT NULL DEFAULT 1,
  travel_group TEXT,
  origin TEXT,
  destination_id TEXT,
  interests TEXT[] NOT NULL DEFAULT '{}'::text[],
  travel_style TEXT,
  transport TEXT,
  accommodation TEXT,
  raw_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 4. ITINERARY ITEMS TABLE
CREATE TABLE IF NOT EXISTS public.itinerary_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL,
  sequence_order INTEGER NOT NULL,
  destination_id TEXT,
  activity_title TEXT NOT NULL,
  notes TEXT,
  cost NUMERIC(12, 2) DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- INDEXES
CREATE INDEX IF NOT EXISTS idx_trips_user_id ON public.trips(user_id);
CREATE INDEX IF NOT EXISTS idx_trips_created_at ON public.trips(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_trip_preferences_user_id ON public.trip_preferences(user_id);
CREATE INDEX IF NOT EXISTS idx_trip_preferences_trip_id ON public.trip_preferences(trip_id);
CREATE INDEX IF NOT EXISTS idx_itinerary_items_trip_id ON public.itinerary_items(trip_id);

-- ENABLE ROW LEVEL SECURITY
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itinerary_items ENABLE ROW LEVEL SECURITY;

-- POLICIES: PROFILES
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- POLICIES: TRIPS
DROP POLICY IF EXISTS "Users can read own trips" ON public.trips;
CREATE POLICY "Users can read own trips"
  ON public.trips FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own trips" ON public.trips;
CREATE POLICY "Users can create own trips"
  ON public.trips FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own trips" ON public.trips;
CREATE POLICY "Users can update own trips"
  ON public.trips FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own trips" ON public.trips;
CREATE POLICY "Users can delete own trips"
  ON public.trips FOR DELETE
  USING (auth.uid() = user_id);

-- POLICIES: TRIP PREFERENCES
DROP POLICY IF EXISTS "Users can read own preferences" ON public.trip_preferences;
CREATE POLICY "Users can read own preferences"
  ON public.trip_preferences FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own preferences" ON public.trip_preferences;
CREATE POLICY "Users can insert own preferences"
  ON public.trip_preferences FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own preferences" ON public.trip_preferences;
CREATE POLICY "Users can update own preferences"
  ON public.trip_preferences FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own preferences" ON public.trip_preferences;
CREATE POLICY "Users can delete own preferences"
  ON public.trip_preferences FOR DELETE
  USING (auth.uid() = user_id);

-- POLICIES: ITINERARY ITEMS
DROP POLICY IF EXISTS "Users can read own itinerary items" ON public.itinerary_items;
CREATE POLICY "Users can read own itinerary items"
  ON public.itinerary_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.trips
      WHERE public.trips.id = public.itinerary_items.trip_id
        AND public.trips.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can insert own itinerary items" ON public.itinerary_items;
CREATE POLICY "Users can insert own itinerary items"
  ON public.itinerary_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.trips
      WHERE public.trips.id = public.itinerary_items.trip_id
        AND public.trips.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can update own itinerary items" ON public.itinerary_items;
CREATE POLICY "Users can update own itinerary items"
  ON public.itinerary_items FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.trips
      WHERE public.trips.id = public.itinerary_items.trip_id
        AND public.trips.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can delete own itinerary items" ON public.itinerary_items;
CREATE POLICY "Users can delete own itinerary items"
  ON public.itinerary_items FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.trips
      WHERE public.trips.id = public.itinerary_items.trip_id
        AND public.trips.user_id = auth.uid()
    )
  );

-- TRIGGER: AUTO CREATE PROFILE ON USER SIGNUP
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture', NULL)
  )
  ON CONFLICT (id) DO UPDATE
  SET
    email = EXCLUDED.email,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url),
    updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT OR UPDATE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
