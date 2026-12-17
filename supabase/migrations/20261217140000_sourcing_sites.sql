-- Companies and sites the scraper has come across beyond its built-in platform list, with the checks made on each.
--   verified = passed every automatic check; trusted / blocked = decided by an admin; review = deals held until an admin decides.
CREATE TABLE IF NOT EXISTS public.sourcing_sites (
  site           text PRIMARY KEY CHECK (site = lower(site) AND site ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
  status         text NOT NULL DEFAULT 'review' CHECK (status IN ('review','verified','trusted','blocked')),
  company        text,
  company_number text,
  checks         jsonb NOT NULL DEFAULT '[]'::jsonb,
  categories     text[] NOT NULL DEFAULT '{}',
  example_url    text,
  checked_at     timestamptz NOT NULL DEFAULT now(),
  decided_by     uuid,
  decided_at     timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sourcing_sites_status_idx ON public.sourcing_sites (status, updated_at DESC);
ALTER TABLE public.sourcing_sites ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sourcing_sites TO authenticated;
GRANT ALL ON public.sourcing_sites TO service_role;
DROP POLICY IF EXISTS "Admins manage sourcing sites" ON public.sourcing_sites;
CREATE POLICY "Admins manage sourcing sites" ON public.sourcing_sites FOR ALL TO authenticated
  USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));
