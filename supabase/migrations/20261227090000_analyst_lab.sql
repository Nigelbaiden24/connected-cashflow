-- The analyst's memory: confirmed prices from around the world, saved X-rays with their later rechecks, and exam results.
-- Admins only. Nothing here is public, scheduled or automatic: rows are added only while an administrator's request runs.
-- Prices hold facts and a link, never a page's text or photographs. Safe to run twice.
CREATE TABLE IF NOT EXISTS public.price_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  item text NOT NULL,
  model text,
  condition text,
  country text,
  size numeric CHECK (size IS NULL OR size > 0),
  price numeric NOT NULL CHECK (price > 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  price_gbp numeric NOT NULL CHECK (price_gbp > 0),
  basis text NOT NULL CHECK (basis IN ('sold', 'hammer', 'dealer', 'asking')),
  priced_on text,
  source_url text NOT NULL,
  source_host text NOT NULL,
  fingerprint text NOT NULL UNIQUE,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS price_records_category_idx ON public.price_records (category, created_at DESC);
CREATE INDEX IF NOT EXISTS price_records_model_idx ON public.price_records (lower(model));

CREATE TABLE IF NOT EXISTS public.xray_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL CHECK (subject IN ('company', 'asset')),
  code text NOT NULL,
  name text NOT NULL,
  category text NOT NULL,
  kind text NOT NULL DEFAULT 'study' CHECK (kind IN ('study', 'recheck')),
  follows uuid REFERENCES public.xray_records(id),
  result jsonb NOT NULL,
  view jsonb NOT NULL DEFAULT '{}'::jsonb,
  document_id uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS xray_records_code_idx ON public.xray_records (lower(code), created_at DESC);

CREATE TABLE IF NOT EXISTS public.agent_exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL,
  case_id text NOT NULL,
  version integer NOT NULL,
  model text NOT NULL,
  right_ruling boolean NOT NULL,
  found_fault boolean,
  answer jsonb NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, case_id)
);

DO $rights$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['price_records', 'xray_records', 'agent_exams'] LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT, INSERT ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "Admins read" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Admins read" ON public.%I FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())))', t);
    EXECUTE format('DROP POLICY IF EXISTS "Admins add" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Admins add" ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_admin(auth.uid())))', t);
  END LOOP;
END $rights$;
-- A wrong price can be taken out. X-rays and exam results can't be changed, so the record stays honest.
GRANT DELETE ON public.price_records TO authenticated;
DROP POLICY IF EXISTS "Admins remove" ON public.price_records;
CREATE POLICY "Admins remove" ON public.price_records FOR DELETE TO authenticated USING ((SELECT public.is_admin(auth.uid())));

DO $check$ BEGIN
  IF to_regclass('public.price_records') IS NULL OR to_regclass('public.xray_records') IS NULL OR to_regclass('public.agent_exams') IS NULL THEN RAISE EXCEPTION 'The analyst tables were not created'; END IF;
END $check$;
