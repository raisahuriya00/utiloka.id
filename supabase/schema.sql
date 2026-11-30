-- Utiloka MVP Database Schema
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- PROFILES (extends Supabase auth.users)
-- =============================================
CREATE TABLE IF NOT EXISTS public.profiles (
  user_id    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name VARCHAR(100),
  avatar_url   TEXT,
  bio          TEXT,
  campus       VARCHAR(200),
  general_location VARCHAR(200),
  role         VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_suspended BOOLEAN NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- CATEGORIES
-- =============================================
CREATE TABLE IF NOT EXISTS public.categories (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name       VARCHAR(100) NOT NULL,
  slug       VARCHAR(100) NOT NULL UNIQUE,
  icon       VARCHAR(10),
  is_active  BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER DEFAULT 0
);

-- Seed categories
INSERT INTO public.categories (name, slug, icon, sort_order) VALUES
  ('Lab Essentials',   'lab-essentials',   '🧪', 1),
  ('Study Supplies',   'study-supplies',   '📚', 2),
  ('Tech & Gadgets',   'tech-gadgets',     '💻', 3),
  ('Creative Tools',   'creative-tools',   '🎨', 4),
  ('Daily Essentials', 'daily-essentials', '🏠', 5),
  ('Books & Notes',    'books-notes',      '📖', 6),
  ('Pre-loved Finds',  'pre-loved-finds',  '♻️', 7)
ON CONFLICT (slug) DO NOTHING;

-- =============================================
-- LISTINGS
-- =============================================
CREATE TABLE IF NOT EXISTS public.listings (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id      UUID REFERENCES public.categories(id),
  title            VARCHAR(200) NOT NULL,
  description      TEXT NOT NULL,
  condition        VARCHAR(20) NOT NULL CHECK (condition IN ('NEW','LIKE_NEW','GOOD','FAIR')),
  general_location VARCHAR(200) NOT NULL,
  status           VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT','PUBLISHED','PAUSED','ARCHIVED')),
  view_count       INTEGER NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- LISTING IMAGES
-- =============================================
CREATE TABLE IF NOT EXISTS public.listing_images (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id  UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  image_url   TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- LISTING OFFERS (Borrow / Rent / Buy terms)
-- =============================================
CREATE TABLE IF NOT EXISTS public.listing_offers (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id        UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  type              VARCHAR(10) NOT NULL CHECK (type IN ('BORROW','RENT','BUY')),
  price             NUMERIC(14,2),
  price_unit        VARCHAR(50),
  deposit_amount    NUMERIC(14,2),
  availability_note TEXT,
  terms             TEXT,
  is_active         BOOLEAN NOT NULL DEFAULT true,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- TRANSACTIONS
-- =============================================
CREATE TABLE IF NOT EXISTS public.transactions (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  offer_id      UUID NOT NULL REFERENCES public.listing_offers(id),
  requester_id  UUID NOT NULL REFERENCES auth.users(id),
  owner_id      UUID NOT NULL REFERENCES auth.users(id),
  start_date    DATE,
  end_date      DATE,
  total_amount  NUMERIC(14,2),
  status        VARCHAR(30) NOT NULL DEFAULT 'PENDING_OWNER'
                CHECK (status IN ('PENDING_OWNER','REJECTED','ACCEPTED','HANDOVER_CONFIRMED','RETURN_PENDING','COMPLETED','CANCELLED','DISPUTED')),
  note          TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- TRANSACTION EVENTS (status history)
-- =============================================
CREATE TABLE IF NOT EXISTS public.transaction_events (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_id  UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  actor_id        UUID NOT NULL REFERENCES auth.users(id),
  status          VARCHAR(30) NOT NULL,
  note            TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- WISHLIST
-- =============================================
CREATE TABLE IF NOT EXISTS public.wishlist (
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, listing_id)
);

-- =============================================
-- REVIEWS
-- =============================================
CREATE TABLE IF NOT EXISTS public.reviews (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_id  UUID NOT NULL REFERENCES public.transactions(id),
  reviewer_id     UUID NOT NULL REFERENCES auth.users(id),
  reviewee_id     UUID NOT NULL REFERENCES auth.users(id),
  rating          INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment         TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (transaction_id, reviewer_id)
);

-- =============================================
-- NOTIFICATIONS
-- =============================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type        VARCHAR(50) NOT NULL,
  message     TEXT NOT NULL,
  link        TEXT,
  read_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- REPORTS
-- =============================================
CREATE TABLE IF NOT EXISTS public.reports (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reporter_id  UUID NOT NULL REFERENCES auth.users(id),
  target_type  VARCHAR(20) NOT NULL CHECK (target_type IN ('listing','user')),
  target_id    UUID NOT NULL,
  reason       TEXT NOT NULL,
  status       VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','REVIEWED','DISMISSED','ACTIONED')),
  admin_note   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- TRIGGERS: auto-update updated_at
-- =============================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER handle_listings_updated_at BEFORE UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER handle_transactions_updated_at BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER handle_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- =============================================
-- TRIGGER: auto-create profile on signup
-- =============================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================
-- ROW LEVEL SECURITY
-- =============================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- Helper: check if user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER;

-- PROFILES policies
CREATE POLICY "Anyone can view profiles" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);

-- CATEGORIES policies
CREATE POLICY "Anyone can view categories" ON public.categories FOR SELECT USING (true);
CREATE POLICY "Admins can manage categories" ON public.categories FOR ALL USING (public.is_admin());

-- LISTINGS policies
CREATE POLICY "Anyone can view published listings" ON public.listings
  FOR SELECT USING (status = 'PUBLISHED' OR auth.uid() = owner_id OR public.is_admin());
CREATE POLICY "Authenticated users can create listings" ON public.listings
  FOR INSERT WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Owners can update own listings" ON public.listings
  FOR UPDATE USING (auth.uid() = owner_id OR public.is_admin());
CREATE POLICY "Owners can delete own listings" ON public.listings
  FOR DELETE USING (auth.uid() = owner_id OR public.is_admin());

-- LISTING IMAGES policies
CREATE POLICY "Anyone can view listing images" ON public.listing_images FOR SELECT USING (true);
CREATE POLICY "Owners can manage listing images" ON public.listing_images
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.listings WHERE id = listing_id AND owner_id = auth.uid())
    OR public.is_admin()
  );

-- LISTING OFFERS policies
CREATE POLICY "Anyone can view active offers" ON public.listing_offers FOR SELECT USING (true);
CREATE POLICY "Owners can manage offers" ON public.listing_offers
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.listings WHERE id = listing_id AND owner_id = auth.uid())
    OR public.is_admin()
  );

-- TRANSACTIONS policies
CREATE POLICY "Participants can view transactions" ON public.transactions
  FOR SELECT USING (
    auth.uid() = requester_id OR auth.uid() = owner_id OR public.is_admin()
  );
CREATE POLICY "Authenticated users can create transactions" ON public.transactions
  FOR INSERT WITH CHECK (auth.uid() = requester_id);
CREATE POLICY "Participants can update transactions" ON public.transactions
  FOR UPDATE USING (
    auth.uid() = requester_id OR auth.uid() = owner_id OR public.is_admin()
  );

-- TRANSACTION EVENTS policies
CREATE POLICY "Participants can view events" ON public.transaction_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.transactions t
      WHERE t.id = transaction_id
        AND (t.requester_id = auth.uid() OR t.owner_id = auth.uid() OR public.is_admin())
    )
  );
CREATE POLICY "Participants can insert events" ON public.transaction_events
  FOR INSERT WITH CHECK (
    auth.uid() = actor_id AND EXISTS (
      SELECT 1 FROM public.transactions t
      WHERE t.id = transaction_id
        AND (t.requester_id = auth.uid() OR t.owner_id = auth.uid())
    )
  );

-- WISHLIST policies
CREATE POLICY "Users can manage own wishlist" ON public.wishlist
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can view own wishlist" ON public.wishlist
  FOR SELECT USING (auth.uid() = user_id);

-- REVIEWS policies
CREATE POLICY "Anyone can view reviews" ON public.reviews FOR SELECT USING (true);
CREATE POLICY "Participants can write reviews" ON public.reviews
  FOR INSERT WITH CHECK (auth.uid() = reviewer_id);

-- NOTIFICATIONS policies
CREATE POLICY "Users can view own notifications" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update own notifications" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id);

-- REPORTS policies
CREATE POLICY "Users can submit reports" ON public.reports
  FOR INSERT WITH CHECK (auth.uid() = reporter_id);
CREATE POLICY "Users can view own reports" ON public.reports
  FOR SELECT USING (auth.uid() = reporter_id OR public.is_admin());
CREATE POLICY "Admins can manage reports" ON public.reports
  FOR ALL USING (public.is_admin());

-- =============================================
-- STORAGE BUCKETS (run separately if needed)
-- =============================================
-- Create storage buckets in Supabase Dashboard > Storage:
-- 1. "listing-images" (public)
-- 2. "avatars" (public)
-- Storage policies allow authenticated users to upload to their own path.

-- INDEXES for performance
CREATE INDEX IF NOT EXISTS idx_listings_owner ON public.listings(owner_id);
CREATE INDEX IF NOT EXISTS idx_listings_status ON public.listings(status);
CREATE INDEX IF NOT EXISTS idx_listings_category ON public.listings(category_id);
CREATE INDEX IF NOT EXISTS idx_listing_offers_listing ON public.listing_offers(listing_id);
CREATE INDEX IF NOT EXISTS idx_transactions_requester ON public.transactions(requester_id);
CREATE INDEX IF NOT EXISTS idx_transactions_owner ON public.transactions(owner_id);
CREATE INDEX IF NOT EXISTS idx_transactions_offer ON public.transactions(offer_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_user ON public.wishlist(user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_reviewee ON public.reviews(reviewee_id);
