-- Migration: 20261206_trust_safety_marketplace.sql
-- Incremental migration for existing Utiloka Supabase deployments.
-- Note: supabase/schema.sql already includes all of these statements idempotently.

-- 1. Profiles trust fields & private user details
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS completed_transactions_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.user_private_details (
  user_id    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone      VARCHAR(40),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Listings condition details & media_type
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS damage_notes TEXT;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS included_accessories TEXT;
ALTER TABLE public.listing_images ADD COLUMN IF NOT EXISTS media_type VARCHAR(10) NOT NULL DEFAULT 'image';

-- 3. Transactions handover, delivery, confirmations, and expanded status set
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

-- 4. Agreements, payments, evidence, shipments
CREATE TABLE IF NOT EXISTS public.transaction_agreements (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_id        UUID NOT NULL UNIQUE REFERENCES public.transactions(id) ON DELETE CASCADE,
  snapshot              JSONB NOT NULL,
  owner_approved_at     TIMESTAMPTZ,
  requester_approved_at TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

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

-- 5. Reports enhancements
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS category VARCHAR(40) NOT NULL DEFAULT 'OTHER';
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS evidence_urls JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS resolution_outcome TEXT;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS resolved_by UUID REFERENCES auth.users(id);
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;
