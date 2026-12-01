-- Yakaji Digital Hub Marketplace - Supabase PostgreSQL Schema & RLS Policies
-- Run this script in your Supabase Dashboard -> SQL Editor for project: cuukgglvqwzdapyjnira

CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  canonical_email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer',
  password_hash TEXT,
  account_status TEXT NOT NULL DEFAULT 'active',
  last_login_at TEXT,
  last_password_reset_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS users_email_idx ON public.users (email);
CREATE INDEX IF NOT EXISTS users_canonical_email_idx ON public.users (canonical_email);

CREATE TABLE IF NOT EXISTS public.profiles (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL DEFAULT '',
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  whatsapp TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'Nigeria',
  avatar_path TEXT NOT NULL DEFAULT '',
  last_seen_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT '',
  extra JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS profiles_email_idx ON public.profiles (email);

CREATE TABLE IF NOT EXISTS public.email_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.password_resets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.vendors (
  id TEXT PRIMARY KEY,
  shop_name TEXT NOT NULL,
  owner_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  reviewed_at TEXT,
  created_at TEXT NOT NULL,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS vendors_email_idx ON public.vendors (email);

CREATE TABLE IF NOT EXISTS public.affiliates (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT '',
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  whatsapp TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '',
  social_handle TEXT NOT NULL DEFAULT '',
  promotion_method TEXT NOT NULL DEFAULT '',
  referral_code TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  registration_payment_status TEXT NOT NULL DEFAULT 'pending',
  registration_payment_method TEXT NOT NULL DEFAULT '',
  registration_fee DOUBLE PRECISION NOT NULL DEFAULT 0,
  reviewed_at TEXT,
  reviewed_by TEXT,
  created_at TEXT NOT NULL,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS affiliates_email_idx ON public.affiliates (email);
CREATE INDEX IF NOT EXISTS affiliates_referral_idx ON public.affiliates (referral_code);

CREATE TABLE IF NOT EXISTS public.wallet_accounts (
  id TEXT PRIMARY KEY,
  balance DOUBLE PRECISION NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  amount DOUBLE PRECISION NOT NULL,
  type TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  reference TEXT NOT NULL DEFAULT '',
  actor_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS wallet_tx_user_idx ON public.wallet_transactions (user_id);

CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price DOUBLE PRECISION NOT NULL DEFAULT 0,
  discount_price DOUBLE PRECISION NOT NULL DEFAULT 0,
  discount_percent DOUBLE PRECISION NOT NULL DEFAULT 0,
  discount_start_at TEXT,
  discount_end_at TEXT,
  description TEXT NOT NULL DEFAULT '',
  stock INTEGER NOT NULL DEFAULT 0,
  tag TEXT NOT NULL DEFAULT '',
  affiliate_commission_percent DOUBLE PRECISION NOT NULL DEFAULT 0,
  marketplace_commission_percent DOUBLE PRECISION,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  videos JSONB NOT NULL DEFAULT '[]'::jsonb,
  vendor_id TEXT NOT NULL,
  vendor_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  updated_at TEXT,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS products_vendor_idx ON public.products (vendor_id);

CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL,
  customer_user_id TEXT,
  customer_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL DEFAULT '',
  payment_status TEXT NOT NULL DEFAULT 'pending',
  status TEXT NOT NULL DEFAULT 'New',
  subtotal DOUBLE PRECISION,
  coupon_code TEXT,
  coupon_discount DOUBLE PRECISION,
  transfer_fee DOUBLE PRECISION,
  total DOUBLE PRECISION NOT NULL DEFAULT 0,
  payment_gateway_fee DOUBLE PRECISION,
  affiliate_id TEXT,
  affiliate_referral_code TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  tracking_number TEXT,
  courier TEXT,
  admin_note TEXT,
  paystack_reference TEXT,
  payment_reference TEXT,
  payment_completed_at TEXT,
  payment_notification_sent_at TEXT,
  refund_status TEXT,
  refunded_at TEXT,
  cancelled_at TEXT,
  cancelled_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS orders_customer_idx ON public.orders (customer_user_id);
CREATE INDEX IF NOT EXISTS orders_email_idx ON public.orders (email);
CREATE INDEX IF NOT EXISTS orders_number_idx ON public.orders (order_number);

CREATE TABLE IF NOT EXISTS public.marketplace_records (
  id TEXT PRIMARY KEY,
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  data JSONB NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS marketplace_records_table_idx ON public.marketplace_records (table_name);

CREATE TABLE IF NOT EXISTS public.media_assets (
  path TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  data_base64 TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.db_backups (
  id TEXT PRIMARY KEY,
  backup_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'verified',
  verified BOOLEAN NOT NULL DEFAULT true,
  checksum_sha256 TEXT NOT NULL,
  record_count INTEGER NOT NULL DEFAULT 0,
  table_counts JSONB NOT NULL DEFAULT '{}'::jsonb,
  snapshot JSONB NOT NULL,
  retention_days INTEGER NOT NULL DEFAULT 30,
  created_at TEXT NOT NULL
);

-- Enable Row Level Security across all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_resets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.db_backups ENABLE ROW LEVEL SECURITY;

-- Public catalog read policies (only approved products and approved shops are readable by anon key)
DROP POLICY IF EXISTS "Public can read approved products" ON public.products;
CREATE POLICY "Public can read approved products"
  ON public.products FOR SELECT
  USING (status = 'approved');

DROP POLICY IF EXISTS "Public can read approved vendors" ON public.vendors;
CREATE POLICY "Public can read approved vendors"
  ON public.vendors FOR SELECT
  USING (status = 'approved');

DROP POLICY IF EXISTS "Public can read public reviews" ON public.marketplace_records;
CREATE POLICY "Public can read public reviews"
  ON public.marketplace_records FOR SELECT
  USING (table_name IN ('product_reviews', 'vendor_reviews'));

-- Inquiry form submissions table
CREATE TABLE IF NOT EXISTS public.inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  marketplace_user_id TEXT,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 120),
  email TEXT NOT NULL CHECK (char_length(trim(email)) BETWEEN 5 AND 254),
  phone TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'general'
    CHECK (category IN ('general', 'order', 'payment', 'vendor', 'affiliate', 'technical')),
  subject TEXT NOT NULL CHECK (char_length(trim(subject)) BETWEEN 2 AND 200),
  message TEXT NOT NULL CHECK (char_length(trim(message)) BETWEEN 5 AND 5000),
  order_number TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'in_progress', 'resolved', 'closed')),
  admin_note TEXT NOT NULL DEFAULT '',
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS inquiries_email_idx ON public.inquiries (email);
CREATE INDEX IF NOT EXISTS inquiries_status_created_idx ON public.inquiries (status, created_at DESC);
CREATE INDEX IF NOT EXISTS inquiries_auth_user_idx ON public.inquiries (auth_user_id);

CREATE OR REPLACE FUNCTION public.set_inquiries_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_inquiries_updated_at ON public.inquiries;
CREATE TRIGGER trg_inquiries_updated_at
  BEFORE UPDATE ON public.inquiries
  FOR EACH ROW
  EXECUTE FUNCTION public.set_inquiries_updated_at();

ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can submit an inquiry" ON public.inquiries;
CREATE POLICY "Anyone can submit an inquiry"
  ON public.inquiries FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'new'
    AND (auth_user_id IS NULL OR auth_user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Users can view their own inquiries" ON public.inquiries;
CREATE POLICY "Users can view their own inquiries"
  ON public.inquiries FOR SELECT
  TO authenticated
  USING (auth.uid() = auth_user_id);

-- Properties listed by authenticated users (linked to Supabase Auth user_id)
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

-- Liked / saved properties linked to Supabase Auth user_id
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
