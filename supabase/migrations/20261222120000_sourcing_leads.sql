-- Leads the FlowPulse Agent finds in news and official notices: not deals, just stories worth following up.
-- Read and changed by admins only; the agent writes them with the admin's own sign-in.
CREATE TABLE IF NOT EXISTS public.sourcing_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  url text NOT NULL UNIQUE,
  headline text,
  signal text NOT NULL DEFAULT 'news',
  category text,
  asset text,
  region text,
  why text,
  next_step text,
  source_date date,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'working', 'deal', 'dismissed')),
  notes text,
  found_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sourcing_leads_status_idx ON public.sourcing_leads (status, created_at DESC);

ALTER TABLE public.sourcing_leads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sourcing_leads FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sourcing_leads TO authenticated;

DROP POLICY IF EXISTS "Admins read leads" ON public.sourcing_leads;
CREATE POLICY "Admins read leads" ON public.sourcing_leads FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins add leads" ON public.sourcing_leads;
CREATE POLICY "Admins add leads" ON public.sourcing_leads FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins change leads" ON public.sourcing_leads;
CREATE POLICY "Admins change leads" ON public.sourcing_leads FOR UPDATE TO authenticated USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins remove leads" ON public.sourcing_leads;
CREATE POLICY "Admins remove leads" ON public.sourcing_leads FOR DELETE TO authenticated USING ((SELECT public.is_admin(auth.uid())));
