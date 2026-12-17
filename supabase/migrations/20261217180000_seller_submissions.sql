-- Pieces that owners offer through the Stanford Berkswell "Sell with us" form, with their photos and papers.
-- Only the seller-submission function writes new rows; only admins can read them. Nothing here is ever published.
CREATE TABLE IF NOT EXISTS public.seller_submissions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference       text NOT NULL UNIQUE,
  status          text NOT NULL DEFAULT 'uploading' CHECK (status IN ('uploading','new','reviewing','contacted','accepted','declined')),
  asset_class     text NOT NULL,
  title           text NOT NULL,
  details         jsonb NOT NULL DEFAULT '[]'::jsonb,
  price_expectation text,
  timescale       text,
  seller_name     text NOT NULL,
  seller_email    text NOT NULL,
  seller_phone    text NOT NULL,
  seller_type     text NOT NULL,
  seller_company  text,
  seller_location text NOT NULL,
  contact_preference text,
  confirmed_at    timestamptz NOT NULL DEFAULT now(),
  files           jsonb NOT NULL DEFAULT '[]'::jsonb,
  admin_notes     text,
  upload_token    uuid NOT NULL DEFAULT gen_random_uuid(),
  ip_hash         text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS seller_submissions_created_idx ON public.seller_submissions (created_at DESC);
CREATE INDEX IF NOT EXISTS seller_submissions_ip_idx ON public.seller_submissions (ip_hash, created_at DESC);
ALTER TABLE public.seller_submissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.seller_submissions FROM anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.seller_submissions TO authenticated;
GRANT ALL ON public.seller_submissions TO service_role;
DROP POLICY IF EXISTS "Admins read seller submissions" ON public.seller_submissions;
CREATE POLICY "Admins read seller submissions" ON public.seller_submissions FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins update seller submissions" ON public.seller_submissions;
CREATE POLICY "Admins update seller submissions" ON public.seller_submissions FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins delete seller submissions" ON public.seller_submissions;
CREATE POLICY "Admins delete seller submissions" ON public.seller_submissions FOR DELETE TO authenticated USING ((SELECT public.is_admin(auth.uid())));

-- Private file store. Sellers upload with a one-time link from the function; there is no public write policy.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('seller-submissions', 'seller-submissions', false, 15728640,
  ARRAY['image/jpeg','image/png','image/webp','application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;
DROP POLICY IF EXISTS "Admins read seller files" ON storage.objects;
CREATE POLICY "Admins read seller files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'seller-submissions' AND (SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins delete seller files" ON storage.objects;
CREATE POLICY "Admins delete seller files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'seller-submissions' AND (SELECT public.is_admin(auth.uid())));
