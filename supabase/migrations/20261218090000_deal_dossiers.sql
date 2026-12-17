-- Full deal folders: 43 numbered documents, each deal with its own ID number, plus a place for the real certificates.
-- Run after 20261217090000_deal_packages.sql. Safe to run twice. Nothing here runs on its own or spends credits.

CREATE SEQUENCE IF NOT EXISTS public.deal_ref_seq;
CREATE OR REPLACE FUNCTION public.next_deal_ref()
RETURNS text LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public AS $$
  SELECT 'SBD-' || to_char(now() AT TIME ZONE 'Europe/London', 'YYYY') || '-' || lpad(nextval('public.deal_ref_seq')::text, 4, '0');
$$;
REVOKE ALL ON FUNCTION public.next_deal_ref() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.next_deal_ref() TO service_role;

ALTER TABLE public.deal_packages
  ADD COLUMN IF NOT EXISTS ref   text,
  ADD COLUMN IF NOT EXISTS terms jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS stage text,
  ADD COLUMN IF NOT EXISTS draft jsonb,
  ADD COLUMN IF NOT EXISTS build_id uuid;
UPDATE public.deal_packages SET ref = public.next_deal_ref() WHERE ref IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS deal_packages_ref_idx ON public.deal_packages (ref);

-- The number is set once and never changes, whoever creates the folder.
CREATE OR REPLACE FUNCTION public.set_deal_ref()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN NEW.ref := public.next_deal_ref(); ELSE NEW.ref := coalesce(OLD.ref, NEW.ref); END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_set_deal_ref ON public.deal_packages;
CREATE TRIGGER trg_set_deal_ref BEFORE INSERT OR UPDATE ON public.deal_packages FOR EACH ROW EXECUTE FUNCTION public.set_deal_ref();

ALTER TABLE public.deal_package_files
  ADD COLUMN IF NOT EXISTS doc_no   integer,
  ADD COLUMN IF NOT EXISTS section  text,
  ADD COLUMN IF NOT EXISTS audience text NOT NULL DEFAULT 'internal',
  ADD COLUMN IF NOT EXISTS state    text NOT NULL DEFAULT 'ready';
ALTER TABLE public.deal_package_files DROP CONSTRAINT IF EXISTS deal_package_files_audience_check;
ALTER TABLE public.deal_package_files ADD CONSTRAINT deal_package_files_audience_check CHECK (audience IN ('open','client','private','internal'));
-- Only a finished document meant for anyone may ever be shown on the investor's page.
ALTER TABLE public.deal_package_files DROP CONSTRAINT IF EXISTS deal_package_files_shareable_check;
UPDATE public.deal_package_files SET shareable = false WHERE shareable AND audience <> 'open';
ALTER TABLE public.deal_package_files ADD CONSTRAINT deal_package_files_shareable_check CHECK (NOT shareable OR (audience = 'open' AND state = 'ready'));

-- Real certificates, valuations and identity papers that an admin adds. They stay when the folder is created again.
CREATE TABLE IF NOT EXISTS public.deal_package_evidence (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.deal_packages(id) ON DELETE CASCADE,
  doc_no     integer NOT NULL CHECK (doc_no IN (6,11,12,13,14,15,16,39,42)),
  name       text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 160),
  kind       text NOT NULL CHECK (kind IN ('pdf','jpg','png','docx')),
  path       text NOT NULL UNIQUE CHECK (path LIKE 'evidence/%'),
  bytes      integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS deal_package_evidence_package_idx ON public.deal_package_evidence (package_id, doc_no);
ALTER TABLE public.deal_package_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.deal_package_evidence FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.deal_package_evidence TO authenticated;
GRANT ALL ON public.deal_package_evidence TO service_role;
DROP POLICY IF EXISTS "Admins manage deal evidence" ON public.deal_package_evidence;
CREATE POLICY "Admins manage deal evidence" ON public.deal_package_evidence FOR ALL TO authenticated
  USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));

DROP POLICY IF EXISTS "Admins add deal evidence files" ON storage.objects;
CREATE POLICY "Admins add deal evidence files" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'deal-packages' AND name LIKE 'evidence/%' AND (SELECT public.is_admin(auth.uid())));

UPDATE public.automation_jobs SET description = 'Creates a numbered folder of 43 documents for each new sourced deal. Uses about 14 searches and page reads and 2 AI calls per deal.'
WHERE jobname = 'deal-packages-tick';
