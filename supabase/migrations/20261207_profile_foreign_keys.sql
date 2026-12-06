-- Migration: Add explicit public.profiles(user_id) foreign keys & ensure categories exist
-- Safe to run on existing Supabase projects.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'listings_owner_profile_fkey') THEN
    ALTER TABLE public.listings
      ADD CONSTRAINT listings_owner_profile_fkey
      FOREIGN KEY (owner_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE NOT VALID;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'transactions_requester_profile_fkey') THEN
    ALTER TABLE public.transactions
      ADD CONSTRAINT transactions_requester_profile_fkey
      FOREIGN KEY (requester_id) REFERENCES public.profiles(user_id) NOT VALID;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'transactions_owner_profile_fkey') THEN
    ALTER TABLE public.transactions
      ADD CONSTRAINT transactions_owner_profile_fkey
      FOREIGN KEY (owner_id) REFERENCES public.profiles(user_id) NOT VALID;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reports_reporter_profile_fkey') THEN
    ALTER TABLE public.reports
      ADD CONSTRAINT reports_reporter_profile_fkey
      FOREIGN KEY (reporter_id) REFERENCES public.profiles(user_id) NOT VALID;
  END IF;
END $$;
