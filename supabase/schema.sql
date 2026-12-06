-- Utiloka Full Marketplace, Trust & Safety Database Schema
-- Safe to run on fresh or existing Supabase projects.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- PROFILES (extends Supabase auth.users)
-- =============================================
CREATE TABLE IF NOT EXISTS public.profiles (
  user_id                      UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name                 VARCHAR(100),
  avatar_url                   TEXT,
  bio                          TEXT,
  campus                       VARCHAR(200),
  general_location             VARCHAR(200),
  role                         VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_suspended                 BOOLEAN NOT NULL DEFAULT false,
  email_verified               BOOLEAN NOT NULL DEFAULT false,
  phone_verified               BOOLEAN NOT NULL DEFAULT false,
  completed_transactions_count INTEGER NOT NULL DEFAULT 0,
  created_at                   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                   TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS completed_transactions_count INTEGER NOT NULL DEFAULT 0;

-- =============================================
-- USER PRIVATE DETAILS (restricted phone / private contact info)
-- =============================================
CREATE TABLE IF NOT EXISTS public.user_private_details (
  user_id    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone      VARCHAR(40),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- CATEGORIES
-- =============================================
CREATE TABLE IF NOT EXISTS public.categories (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name       VARCHAR(100) NOT NULL,
  slug       VARCHAR(100) NOT NULL UNIQUE,
  icon       VARCHAR(30),
  is_active  BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER DEFAULT 0
);

INSERT INTO public.categories (name, slug, icon, sort_order) VALUES
  ('Lab Essentials',   'lab-essentials',   'flask',      1),
  ('Study Supplies',   'study-supplies',   'calculator', 2),
  ('Tech & Gadgets',   'tech-gadgets',     'laptop',     3),
  ('Creative Tools',   'creative-tools',   'camera',     4),
  ('Daily Essentials', 'daily-essentials', 'lamp',       5),
  ('Books & Notes',    'books-notes',      'book',       6),
  ('Pre-loved Finds',  'pre-loved-finds',  'bag',        7)
ON CONFLICT (slug) DO NOTHING;

-- =============================================
-- LISTINGS
-- =============================================
CREATE TABLE IF NOT EXISTS public.listings (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id          UUID REFERENCES public.categories(id),
  title                VARCHAR(200) NOT NULL,
  description          TEXT NOT NULL,
  condition            VARCHAR(20) NOT NULL CHECK (condition IN ('NEW','LIKE_NEW','GOOD','FAIR')),
  damage_notes         TEXT,
  included_accessories TEXT,
  general_location     VARCHAR(200) NOT NULL,
  status               VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT','PUBLISHED','PAUSED','ARCHIVED')),
  view_count           INTEGER NOT NULL DEFAULT 0,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS damage_notes TEXT;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS included_accessories TEXT;

-- =============================================
-- LISTING IMAGES & VIDEOS (reuses listing_images table)
-- =============================================
CREATE TABLE IF NOT EXISTS public.listing_images (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id  UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  image_url   TEXT NOT NULL,
  media_type  VARCHAR(10) NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.listing_images ADD COLUMN IF NOT EXISTS media_type VARCHAR(10) NOT NULL DEFAULT 'image';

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
  id                              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  offer_id                        UUID NOT NULL REFERENCES public.listing_offers(id),
  requester_id                    UUID NOT NULL REFERENCES auth.users(id),
  owner_id                        UUID NOT NULL REFERENCES auth.users(id),
  start_date                      DATE,
  end_date                        DATE,
  total_amount                    NUMERIC(14,2),
  delivery_fee                    NUMERIC(14,2) DEFAULT 0,
  handover_method                 VARCHAR(20) NOT NULL DEFAULT 'MEETUP' CHECK (handover_method IN ('MEETUP','SELF_PICKUP','DELIVERY')),
  courier_name                    VARCHAR(50),
  handover_location               VARCHAR(250),
  handover_time                   VARCHAR(120),
  status                          VARCHAR(30) NOT NULL DEFAULT 'PENDING_OWNER',
  note                            TEXT,
  owner_handover_confirmed_at     TIMESTAMPTZ,
  recipient_received_confirmed_at TIMESTAMPTZ,
  requester_return_confirmed_at   TIMESTAMPTZ,
  owner_return_confirmed_at       TIMESTAMPTZ,
  owner_completed_confirmed_at    TIMESTAMPTZ,
  requester_completed_confirmed_at TIMESTAMPTZ,
  overdue_at                      TIMESTAMPTZ,
  created_at                      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                      TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS delivery_fee NUMERIC(14,2) DEFAULT 0;
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS handover_method VARCHAR(20) NOT NULL DEFAULT 'MEETUP';
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS courier_name VARCHAR(50);
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS handover_location VARCHAR(250);
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS handover_time VARCHAR(120);
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS owner_handover_confirmed_at TIMESTAMPTZ;
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS recipient_received_confirmed_at TIMESTAMPTZ;
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS requester_return_confirmed_at TIMESTAMPTZ;
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS owner_return_confirmed_at TIMESTAMPTZ;
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS owner_completed_confirmed_at TIMESTAMPTZ;
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS requester_completed_confirmed_at TIMESTAMPTZ;
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS overdue_at TIMESTAMPTZ;

ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_status_check;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_status_check CHECK (
  status IN (
    'PENDING_OWNER','REJECTED','ACCEPTED','AGREEMENT_PENDING','PAYMENT_PENDING',
    'PAYMENT_REJECTED','HANDOVER_PENDING','SHIPPING_PENDING','HANDOVER_CONFIRMED',
    'ACTIVE','RECEIVED','RETURN_PENDING','OVERDUE','COMPLETED','CANCELLED','DISPUTED'
  )
);

-- =============================================
-- TRANSACTION AGREEMENTS (Immutable Snapshots + Two-Party Approval)
-- =============================================
CREATE TABLE IF NOT EXISTS public.transaction_agreements (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_id        UUID NOT NULL UNIQUE REFERENCES public.transactions(id) ON DELETE CASCADE,
  snapshot              JSONB NOT NULL,
  owner_approved_at     TIMESTAMPTZ,
  requester_approved_at TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- TRANSACTION PAYMENTS (Manual Payment Evidence & Confirmation)
-- =============================================
CREATE TABLE IF NOT EXISTS public.transaction_payments (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  payment_type   VARCHAR(30) NOT NULL CHECK (payment_type IN ('ITEM_PURCHASE','RENTAL_FEE','DEPOSIT','DELIVERY_FEE')),
  amount         NUMERIC(14,2) NOT NULL DEFAULT 0,
  paid_at        TIMESTAMPTZ,
  sender_id      UUID NOT NULL REFERENCES auth.users(id),
  recipient_id   UUID NOT NULL REFERENCES auth.users(id),
  notes          TEXT,
  proof_url      TEXT,
  status         VARCHAR(30) NOT NULL DEFAULT 'UNPAID'
                 CHECK (status IN ('UNPAID','PAYMENT_SUBMITTED','PAYMENT_CONFIRMED','PAYMENT_REJECTED','REFUNDED')),
  reviewed_by    UUID REFERENCES auth.users(id),
  reviewed_at    TIMESTAMPTZ,
  review_note    TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- TRANSACTION EVIDENCE (Before/After Handover & Return Documentation)
-- =============================================
CREATE TABLE IF NOT EXISTS public.transaction_evidence (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  stage          VARCHAR(30) NOT NULL CHECK (stage IN ('BEFORE_HANDOVER','AFTER_RECEIVING','BEFORE_RETURN','AFTER_RETURN')),
  actor_id       UUID NOT NULL REFERENCES auth.users(id),
  media_items    JSONB NOT NULL DEFAULT '[]'::jsonb,
  checklist      JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes          TEXT,
  condition_ok   BOOLEAN NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- TRANSACTION SHIPMENTS / HANDOVER DETAILS
-- =============================================
CREATE TABLE IF NOT EXISTS public.transaction_shipments (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_id    UUID NOT NULL UNIQUE REFERENCES public.transactions(id) ON DELETE CASCADE,
  handover_method   VARCHAR(20) NOT NULL CHECK (handover_method IN ('MEETUP','SELF_PICKUP','DELIVERY')),
  courier_name      VARCHAR(50),
  tracking_number   VARCHAR(120),
  delivery_fee      NUMERIC(14,2),
  pickup_location   VARCHAR(250),
  scheduled_time    VARCHAR(120),
  booking_proof_url TEXT,
  booking_note      TEXT,
  shipped_at        TIMESTAMPTZ,
  delivered_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- TRANSACTION EVENTS (chronological audit timeline)
-- =============================================
CREATE TABLE IF NOT EXISTS public.transaction_events (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_id  UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  actor_id        UUID NOT NULL REFERENCES auth.users(id),
  status          VARCHAR(40) NOT NULL,
  note            TEXT,
  metadata        JSONB,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.transaction_events ADD COLUMN IF NOT EXISTS metadata JSONB;
ALTER TABLE public.transaction_events ALTER COLUMN status TYPE VARCHAR(40);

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
-- REVIEWS (One per user per completed transaction)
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
-- REPORTS & DISPUTE CENTER
-- =============================================
CREATE TABLE IF NOT EXISTS public.reports (
  id                 UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reporter_id        UUID NOT NULL REFERENCES auth.users(id),
  target_type        VARCHAR(20) NOT NULL CHECK (target_type IN ('listing','user','transaction')),
  target_id          UUID NOT NULL,
  transaction_id     UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  category           VARCHAR(40) NOT NULL DEFAULT 'OTHER',
  reason             TEXT NOT NULL,
  evidence_urls      JSONB NOT NULL DEFAULT '[]'::jsonb,
  status             VARCHAR(20) NOT NULL DEFAULT 'OPEN'
                     CHECK (status IN ('OPEN','UNDER_REVIEW','REVIEWED','DISMISSED','ACTIONED','RESOLVED')),
  admin_note         TEXT,
  resolution_outcome TEXT,
  resolved_by        UUID REFERENCES auth.users(id),
  resolved_at        TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS category VARCHAR(40) NOT NULL DEFAULT 'OTHER';
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS evidence_urls JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS resolution_outcome TEXT;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS resolved_by UUID REFERENCES auth.users(id);
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;
ALTER TABLE public.reports DROP CONSTRAINT IF EXISTS reports_target_type_check;
ALTER TABLE public.reports ADD CONSTRAINT reports_target_type_check CHECK (target_type IN ('listing','user','transaction'));
ALTER TABLE public.reports DROP CONSTRAINT IF EXISTS reports_status_check;
ALTER TABLE public.reports ADD CONSTRAINT reports_status_check CHECK (status IN ('OPEN','UNDER_REVIEW','REVIEWED','DISMISSED','ACTIONED','RESOLVED'));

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

DROP TRIGGER IF EXISTS handle_listings_updated_at ON public.listings;
CREATE TRIGGER handle_listings_updated_at BEFORE UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS handle_transactions_updated_at ON public.transactions;
CREATE TRIGGER handle_transactions_updated_at BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS handle_profiles_updated_at ON public.profiles;
CREATE TRIGGER handle_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS handle_agreements_updated_at ON public.transaction_agreements;
CREATE TRIGGER handle_agreements_updated_at BEFORE UPDATE ON public.transaction_agreements
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS handle_payments_updated_at ON public.transaction_payments;
CREATE TRIGGER handle_payments_updated_at BEFORE UPDATE ON public.transaction_payments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS handle_shipments_updated_at ON public.transaction_shipments;
CREATE TRIGGER handle_shipments_updated_at BEFORE UPDATE ON public.transaction_shipments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- =============================================
-- TRIGGER: auto-create profile on signup
-- =============================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name, campus, email_verified)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'campus',
    (NEW.email_confirmed_at IS NOT NULL)
  )
  ON CONFLICT (user_id) DO UPDATE
    SET email_verified = (NEW.email_confirmed_at IS NOT NULL);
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
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_private_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_tx_participant(tx_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.transactions
    WHERE id = tx_id AND (requester_id = auth.uid() OR owner_id = auth.uid())
  );
$$ LANGUAGE sql SECURITY DEFINER;

-- PROFILES policies
DROP POLICY IF EXISTS "Anyone can view profiles" ON public.profiles;
CREATE POLICY "Anyone can view profiles" ON public.profiles FOR SELECT USING (true);
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);

-- USER PRIVATE DETAILS policies (restricted to owner & admin)
DROP POLICY IF EXISTS "Users view own private details" ON public.user_private_details;
CREATE POLICY "Users view own private details" ON public.user_private_details
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "Users manage own private details" ON public.user_private_details;
CREATE POLICY "Users manage own private details" ON public.user_private_details
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- CATEGORIES policies
DROP POLICY IF EXISTS "Anyone can view categories" ON public.categories;
CREATE POLICY "Anyone can view categories" ON public.categories FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admins can manage categories" ON public.categories;
CREATE POLICY "Admins can manage categories" ON public.categories FOR ALL USING (public.is_admin());

-- LISTINGS policies
DROP POLICY IF EXISTS "Anyone can view published listings" ON public.listings;
CREATE POLICY "Anyone can view published listings" ON public.listings
  FOR SELECT USING (status = 'PUBLISHED' OR auth.uid() = owner_id OR public.is_admin());
DROP POLICY IF EXISTS "Authenticated users can create listings" ON public.listings;
CREATE POLICY "Authenticated users can create listings" ON public.listings
  FOR INSERT WITH CHECK (auth.uid() = owner_id);
DROP POLICY IF EXISTS "Owners can update own listings" ON public.listings;
CREATE POLICY "Owners can update own listings" ON public.listings
  FOR UPDATE USING (auth.uid() = owner_id OR public.is_admin());
DROP POLICY IF EXISTS "Owners can delete own listings" ON public.listings;
CREATE POLICY "Owners can delete own listings" ON public.listings
  FOR DELETE USING (auth.uid() = owner_id OR public.is_admin());

-- LISTING IMAGES policies
DROP POLICY IF EXISTS "Anyone can view listing images" ON public.listing_images;
CREATE POLICY "Anyone can view listing images" ON public.listing_images FOR SELECT USING (true);
DROP POLICY IF EXISTS "Owners can manage listing images" ON public.listing_images;
CREATE POLICY "Owners can manage listing images" ON public.listing_images
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.listings WHERE id = listing_id AND owner_id = auth.uid())
    OR public.is_admin()
  );

-- LISTING OFFERS policies
DROP POLICY IF EXISTS "Anyone can view active offers" ON public.listing_offers;
CREATE POLICY "Anyone can view active offers" ON public.listing_offers FOR SELECT USING (true);
DROP POLICY IF EXISTS "Owners can manage offers" ON public.listing_offers;
CREATE POLICY "Owners can manage offers" ON public.listing_offers
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.listings WHERE id = listing_id AND owner_id = auth.uid())
    OR public.is_admin()
  );

-- TRANSACTIONS policies
DROP POLICY IF EXISTS "Participants can view transactions" ON public.transactions;
CREATE POLICY "Participants can view transactions" ON public.transactions
  FOR SELECT USING (auth.uid() = requester_id OR auth.uid() = owner_id OR public.is_admin());
DROP POLICY IF EXISTS "Authenticated users can create transactions" ON public.transactions;
CREATE POLICY "Authenticated users can create transactions" ON public.transactions
  FOR INSERT WITH CHECK (auth.uid() = requester_id);
DROP POLICY IF EXISTS "Participants can update transactions" ON public.transactions;
CREATE POLICY "Participants can update transactions" ON public.transactions
  FOR UPDATE USING (auth.uid() = requester_id OR auth.uid() = owner_id OR public.is_admin());

-- TRANSACTION AGREEMENTS policies
DROP POLICY IF EXISTS "Participants can view agreements" ON public.transaction_agreements;
CREATE POLICY "Participants can view agreements" ON public.transaction_agreements
  FOR SELECT USING (public.is_tx_participant(transaction_id) OR public.is_admin());
DROP POLICY IF EXISTS "Participants can create agreements" ON public.transaction_agreements;
CREATE POLICY "Participants can create agreements" ON public.transaction_agreements
  FOR INSERT WITH CHECK (public.is_tx_participant(transaction_id) OR public.is_admin());
DROP POLICY IF EXISTS "Participants can update agreements" ON public.transaction_agreements;
CREATE POLICY "Participants can update agreements" ON public.transaction_agreements
  FOR UPDATE USING (public.is_tx_participant(transaction_id) OR public.is_admin());

-- TRANSACTION PAYMENTS policies (private to participants & admin)
DROP POLICY IF EXISTS "Participants can view payments" ON public.transaction_payments;
CREATE POLICY "Participants can view payments" ON public.transaction_payments
  FOR SELECT USING (public.is_tx_participant(transaction_id) OR public.is_admin());
DROP POLICY IF EXISTS "Participants can insert payments" ON public.transaction_payments;
CREATE POLICY "Participants can insert payments" ON public.transaction_payments
  FOR INSERT WITH CHECK (public.is_tx_participant(transaction_id));
DROP POLICY IF EXISTS "Participants can update payments" ON public.transaction_payments;
CREATE POLICY "Participants can update payments" ON public.transaction_payments
  FOR UPDATE USING (public.is_tx_participant(transaction_id) OR public.is_admin());

-- TRANSACTION EVIDENCE policies (private to participants & admin)
DROP POLICY IF EXISTS "Participants can view evidence" ON public.transaction_evidence;
CREATE POLICY "Participants can view evidence" ON public.transaction_evidence
  FOR SELECT USING (public.is_tx_participant(transaction_id) OR public.is_admin());
DROP POLICY IF EXISTS "Participants can submit evidence" ON public.transaction_evidence;
CREATE POLICY "Participants can submit evidence" ON public.transaction_evidence
  FOR INSERT WITH CHECK (auth.uid() = actor_id AND public.is_tx_participant(transaction_id));

-- TRANSACTION SHIPMENTS policies
DROP POLICY IF EXISTS "Participants can view shipments" ON public.transaction_shipments;
CREATE POLICY "Participants can view shipments" ON public.transaction_shipments
  FOR SELECT USING (public.is_tx_participant(transaction_id) OR public.is_admin());
DROP POLICY IF EXISTS "Participants can insert shipments" ON public.transaction_shipments;
CREATE POLICY "Participants can insert shipments" ON public.transaction_shipments
  FOR INSERT WITH CHECK (public.is_tx_participant(transaction_id) OR public.is_admin());
DROP POLICY IF EXISTS "Participants can update shipments" ON public.transaction_shipments;
CREATE POLICY "Participants can update shipments" ON public.transaction_shipments
  FOR UPDATE USING (public.is_tx_participant(transaction_id) OR public.is_admin());

-- TRANSACTION EVENTS policies
DROP POLICY IF EXISTS "Participants can view events" ON public.transaction_events;
CREATE POLICY "Participants can view events" ON public.transaction_events
  FOR SELECT USING (public.is_tx_participant(transaction_id) OR public.is_admin());
DROP POLICY IF EXISTS "Participants can insert events" ON public.transaction_events;
CREATE POLICY "Participants can insert events" ON public.transaction_events
  FOR INSERT WITH CHECK (auth.uid() = actor_id AND public.is_tx_participant(transaction_id));

-- WISHLIST policies
DROP POLICY IF EXISTS "Users can manage own wishlist" ON public.wishlist;
CREATE POLICY "Users can manage own wishlist" ON public.wishlist
  FOR ALL USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can view own wishlist" ON public.wishlist;
CREATE POLICY "Users can view own wishlist" ON public.wishlist
  FOR SELECT USING (auth.uid() = user_id);

-- REVIEWS policies (completed transactions only)
DROP POLICY IF EXISTS "Anyone can view reviews" ON public.reviews;
CREATE POLICY "Anyone can view reviews" ON public.reviews FOR SELECT USING (true);
DROP POLICY IF EXISTS "Participants can write reviews" ON public.reviews;
CREATE POLICY "Participants can write reviews" ON public.reviews
  FOR INSERT WITH CHECK (
    auth.uid() = reviewer_id AND EXISTS (
      SELECT 1 FROM public.transactions t
      WHERE t.id = transaction_id
        AND t.status = 'COMPLETED'
        AND (t.requester_id = auth.uid() OR t.owner_id = auth.uid())
    )
  );

-- NOTIFICATIONS policies
DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
CREATE POLICY "Users can view own notifications" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
CREATE POLICY "Users can update own notifications" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id);

-- REPORTS policies
DROP POLICY IF EXISTS "Users can submit reports" ON public.reports;
CREATE POLICY "Users can submit reports" ON public.reports
  FOR INSERT WITH CHECK (auth.uid() = reporter_id);
DROP POLICY IF EXISTS "Users can view own reports" ON public.reports;
CREATE POLICY "Users can view own reports" ON public.reports
  FOR SELECT USING (
    auth.uid() = reporter_id
    OR (transaction_id IS NOT NULL AND public.is_tx_participant(transaction_id))
    OR public.is_admin()
  );
DROP POLICY IF EXISTS "Admins can manage reports" ON public.reports;
CREATE POLICY "Admins can manage reports" ON public.reports
  FOR ALL USING (public.is_admin());

-- =============================================
-- STORAGE BUCKETS & POLICIES
-- =============================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('listing-images', 'listing-images', true, 26214400, ARRAY['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime']),
  ('avatars', 'avatars', true, 2097152, ARRAY['image/jpeg','image/png','image/webp']),
  ('transaction-evidence', 'transaction-evidence', false, 26214400, ARRAY['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime']),
  ('dispute-evidence', 'dispute-evidence', false, 26214400, ARRAY['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime'])
ON CONFLICT (id) DO NOTHING;

-- Storage RLS for public listing-images
DROP POLICY IF EXISTS "Public view listing media" ON storage.objects;
CREATE POLICY "Public view listing media" ON storage.objects
  FOR SELECT USING (bucket_id IN ('listing-images', 'avatars'));

DROP POLICY IF EXISTS "Auth upload listing media" ON storage.objects;
CREATE POLICY "Auth upload listing media" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id IN ('listing-images', 'avatars') AND auth.role() = 'authenticated');

-- Private storage for transaction-evidence (path format: {transaction_id}/{filename})
DROP POLICY IF EXISTS "Tx participants view evidence files" ON storage.objects;
CREATE POLICY "Tx participants view evidence files" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'transaction-evidence' AND (
      public.is_admin() OR EXISTS (
        SELECT 1 FROM public.transactions t
        WHERE t.id::text = (storage.foldername(name))[1]
          AND (t.requester_id = auth.uid() OR t.owner_id = auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Tx participants upload evidence files" ON storage.objects;
CREATE POLICY "Tx participants upload evidence files" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'transaction-evidence' AND (
      public.is_admin() OR EXISTS (
        SELECT 1 FROM public.transactions t
        WHERE t.id::text = (storage.foldername(name))[1]
          AND (t.requester_id = auth.uid() OR t.owner_id = auth.uid())
      )
    )
  );

-- Private storage for dispute-evidence (path format: {user_id}/{filename})
DROP POLICY IF EXISTS "Reporter or admin view dispute files" ON storage.objects;
CREATE POLICY "Reporter or admin view dispute files" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'dispute-evidence' AND (
      public.is_admin() OR auth.uid()::text = (storage.foldername(name))[1]
    )
  );

DROP POLICY IF EXISTS "Auth upload dispute files" ON storage.objects;
CREATE POLICY "Auth upload dispute files" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'dispute-evidence' AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- =============================================
-- INDEXES
-- =============================================
CREATE INDEX IF NOT EXISTS idx_listings_owner ON public.listings(owner_id);
CREATE INDEX IF NOT EXISTS idx_listings_status ON public.listings(status);
CREATE INDEX IF NOT EXISTS idx_listings_category ON public.listings(category_id);
CREATE INDEX IF NOT EXISTS idx_listing_offers_listing ON public.listing_offers(listing_id);
CREATE INDEX IF NOT EXISTS idx_transactions_requester ON public.transactions(requester_id);
CREATE INDEX IF NOT EXISTS idx_transactions_owner ON public.transactions(owner_id);
CREATE INDEX IF NOT EXISTS idx_transactions_offer ON public.transactions(offer_id);
CREATE INDEX IF NOT EXISTS idx_tx_payments_tx ON public.transaction_payments(transaction_id);
CREATE INDEX IF NOT EXISTS idx_tx_evidence_tx ON public.transaction_evidence(transaction_id);
CREATE INDEX IF NOT EXISTS idx_tx_events_tx ON public.transaction_events(transaction_id);
CREATE INDEX IF NOT EXISTS idx_reports_tx ON public.reports(transaction_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_user ON public.wishlist(user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_reviewee ON public.reviews(reviewee_id);
