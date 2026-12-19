-- 1. Premium reports: sold one at a time, separate from the subscription. The admin sets the price and the subscriber discount.
--    The files are private. Only the premium-reports function hands out links, to people who have paid.
-- 2. The report library rules: how many research reports are on show and how many new ones are written. No report is deleted.
CREATE TABLE IF NOT EXISTS public.premium_reports (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title         text NOT NULL CHECK (length(btrim(title)) > 0),
  summary       text NOT NULL DEFAULT '',
  contents      text[] NOT NULL DEFAULT '{}',
  category      text,
  author_name   text,
  page_count    integer CHECK (page_count > 0),
  report_date   date,
  price_pence   integer NOT NULL CHECK (price_pence BETWEEN 100 AND 10000000),
  subscriber_discount_percent integer NOT NULL CHECK (subscriber_discount_percent BETWEEN 1 AND 90),
  status        text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','withdrawn')),
  file_path     text NOT NULL,
  cover_path    text,
  created_by    uuid DEFAULT auth.uid(),
  published_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
-- A report that has been ordered can't be deleted, only withdrawn, so buyers keep what they paid for.
CREATE TABLE IF NOT EXISTS public.premium_report_orders (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id          uuid NOT NULL REFERENCES public.premium_reports(id) ON DELETE RESTRICT,
  user_id            uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email              text,
  stripe_session_id  text NOT NULL UNIQUE,
  list_price_pence   integer NOT NULL,
  discount_percent   integer NOT NULL DEFAULT 0,
  amount_pence       integer NOT NULL,
  status             text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','expired','refunded')),
  access_agreed_at   timestamptz NOT NULL,
  paid_at            timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS premium_report_orders_user_idx ON public.premium_report_orders (user_id, status);
CREATE INDEX IF NOT EXISTS premium_report_orders_report_idx ON public.premium_report_orders (report_id, status);

ALTER TABLE public.premium_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.premium_report_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.premium_reports, public.premium_report_orders FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.premium_reports TO authenticated;
GRANT SELECT, UPDATE (status) ON public.premium_report_orders TO authenticated;
GRANT ALL ON public.premium_reports, public.premium_report_orders TO service_role;
DROP POLICY IF EXISTS "Admins manage premium reports" ON public.premium_reports;
CREATE POLICY "Admins manage premium reports" ON public.premium_reports FOR ALL TO authenticated
  USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins read premium report orders" ON public.premium_report_orders;
CREATE POLICY "Admins read premium report orders" ON public.premium_report_orders FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins update premium report orders" ON public.premium_report_orders;
CREATE POLICY "Admins update premium report orders" ON public.premium_report_orders FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('premium-reports', 'premium-reports', false, 52428800, ARRAY['application/pdf','image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;
DROP POLICY IF EXISTS "Admins manage premium report files" ON storage.objects;
CREATE POLICY "Admins manage premium report files" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'premium-reports' AND (SELECT public.is_admin(auth.uid())))
  WITH CHECK (bucket_id = 'premium-reports' AND (SELECT public.is_admin(auth.uid())));
-- Older policies on storage.objects may be wider than one bucket, so this keeps everyone but admins out of these files.
DROP POLICY IF EXISTS "Premium report files are for admins only" ON storage.objects;
CREATE POLICY "Premium report files are for admins only" ON storage.objects AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (bucket_id <> 'premium-reports' OR (SELECT public.is_admin(auth.uid())))
  WITH CHECK (bucket_id <> 'premium-reports' OR (SELECT public.is_admin(auth.uid())));

INSERT INTO public.platform_config (key, value)
VALUES ('report_library', '{"stock":12,"crypto":8,"min_score":4,"max_age_days":365,"new_per_month":4,"pinned":[],"hidden":[]}'::jsonb)
ON CONFLICT (key) DO NOTHING;
