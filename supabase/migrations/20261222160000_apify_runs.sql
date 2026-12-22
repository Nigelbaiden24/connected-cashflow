-- Apify as an extra source for the FlowPulse Agent (2026-12-22). Every Apify run is written here before it starts and
-- finished when it ends: which actor, what it was asked, how many rows came back, what it cost and who asked. The edge
-- functions write with the service role; admins can read. Daily limits are counted from this table, so Apify refuses to
-- run until it exists.
-- Settings live in platform_config under the key 'apify' and start switched off:
--   { "enabled": false, "linkedin": false, "daily_runs": 30, "daily_usd": 5 }
CREATE TABLE IF NOT EXISTS public.apify_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor text NOT NULL,
  actor_id text NOT NULL,
  purpose text,
  input_summary text,
  status text NOT NULL DEFAULT 'running',
  items integer NOT NULL DEFAULT 0 CHECK (items >= 0),
  max_usd numeric(8,2),
  usd numeric(10,4),
  run_id text,
  ms integer,
  error text,
  function_name text,
  requested_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX IF NOT EXISTS apify_runs_day_idx ON public.apify_runs (created_at DESC);

ALTER TABLE public.apify_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.apify_runs FROM anon;
GRANT SELECT ON public.apify_runs TO authenticated;
DROP POLICY IF EXISTS "Admins read Apify runs" ON public.apify_runs;
CREATE POLICY "Admins read Apify runs" ON public.apify_runs FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));

INSERT INTO public.platform_config (key, value)
VALUES ('apify', '{"enabled": false, "linkedin": false, "daily_runs": 30, "daily_usd": 5}'::jsonb)
ON CONFLICT (key) DO NOTHING;
