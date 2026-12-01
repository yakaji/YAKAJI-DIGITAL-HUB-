-- Final User Features Migration (Supabase Auth + Properties + Property Likes)
-- Note: Leaves public.inquiries completely unchanged.

-- 1. Properties listed by authenticated users (linked to Supabase Auth user_id)
CREATE TABLE IF NOT EXISTS public.properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_email TEXT NOT NULL DEFAULT '',
  owner_name TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 160),
  description TEXT NOT NULL CHECK (char_length(trim(description)) BETWEEN 10 AND 4000),
  listing_type TEXT NOT NULL DEFAULT 'sale'
    CHECK (listing_type IN ('sale', 'rent', 'short_let', 'lease')),
  property_type TEXT NOT NULL DEFAULT 'house'
    CHECK (property_type IN ('house', 'apartment', 'duplex', 'land', 'commercial', 'office')),
  price DOUBLE PRECISION NOT NULL CHECK (price >= 0),
  location TEXT NOT NULL CHECK (char_length(trim(location)) BETWEEN 2 AND 200),
  bedrooms INTEGER NOT NULL DEFAULT 0 CHECK (bedrooms >= 0 AND bedrooms <= 50),
  bathrooms INTEGER NOT NULL DEFAULT 0 CHECK (bathrooms >= 0 AND bathrooms <= 50),
  area_sqm DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (area_sqm >= 0),
  image_url TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'sold', 'rented', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS properties_user_idx ON public.properties (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS properties_listing_type_idx ON public.properties (listing_type, created_at DESC);

CREATE OR REPLACE FUNCTION public.set_properties_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_properties_updated_at ON public.properties;
CREATE TRIGGER trg_properties_updated_at
  BEFORE UPDATE ON public.properties
  FOR EACH ROW
  EXECUTE FUNCTION public.set_properties_updated_at();

ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view listed properties" ON public.properties;
CREATE POLICY "Public can view listed properties"
  ON public.properties FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Logged-in users can list properties" ON public.properties;
CREATE POLICY "Logged-in users can list properties"
  ON public.properties FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Owners can update their own properties" ON public.properties;
CREATE POLICY "Owners can update their own properties"
  ON public.properties FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Owners can delete their own properties" ON public.properties;
CREATE POLICY "Owners can delete their own properties"
  ON public.properties FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 2. Liked / saved properties linked to Supabase Auth user_id
CREATE TABLE IF NOT EXISTS public.property_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, property_id)
);

CREATE INDEX IF NOT EXISTS property_likes_user_idx ON public.property_likes (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS property_likes_property_idx ON public.property_likes (property_id);

ALTER TABLE public.property_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own liked properties" ON public.property_likes;
CREATE POLICY "Users can view their own liked properties"
  ON public.property_likes FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Logged-in users can like properties" ON public.property_likes;
CREATE POLICY "Logged-in users can like properties"
  ON public.property_likes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can unlike their own liked properties" ON public.property_likes;
CREATE POLICY "Users can unlike their own liked properties"
  ON public.property_likes FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
