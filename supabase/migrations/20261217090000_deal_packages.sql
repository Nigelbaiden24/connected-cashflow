-- Deal packages: a folder of documents (PDF, Word, Excel) for each sourced deal.
--   * By hand: Admin > Opportunities > Manage > folder button (works whether or not the switch is on).
--   * Automatically: the switchboard job 'deal-packages-tick', saved here switched OFF. While it is off
--     the trigger queues nothing and no timer exists, so nothing runs and no credits are spent.
-- Files are private. Investors see only the shareable ones, and only after an admin releases the folder.

CREATE TABLE IF NOT EXISTS public.deal_packages (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id uuid NOT NULL UNIQUE REFERENCES public.opportunity_products(id) ON DELETE CASCADE,
  status         text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','building','ready','failed')),
  trigger_kind   text NOT NULL DEFAULT 'manual' CHECK (trigger_kind IN ('manual','auto')),
  version        integer NOT NULL DEFAULT 0,
  attempts       integer NOT NULL DEFAULT 0,
  warnings       jsonb NOT NULL DEFAULT '[]'::jsonb,
  error          text,
  released       boolean NOT NULL DEFAULT false,
  released_at    timestamptz,
  built_at       timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS deal_packages_queue_idx ON public.deal_packages (status, created_at);

CREATE TABLE IF NOT EXISTS public.deal_package_files (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.deal_packages(id) ON DELETE CASCADE,
  version    integer NOT NULL,
  position   integer NOT NULL DEFAULT 0,
  name       text NOT NULL,
  kind       text NOT NULL,
  path       text NOT NULL UNIQUE,
  bytes      integer NOT NULL DEFAULT 0,
  shareable  boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS deal_package_files_package_idx ON public.deal_package_files (package_id, version);

-- True for a shareable file in the current version of a released folder whose deal is live.
CREATE OR REPLACE FUNCTION public.deal_file_released(_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.deal_package_files f
    JOIN public.deal_packages p ON p.id = f.package_id AND p.version = f.version
    JOIN public.opportunity_products o ON o.id = p.opportunity_id
    WHERE f.path = _path AND f.shareable AND p.released AND o.status = 'active'
  );
$$;
REVOKE ALL ON FUNCTION public.deal_file_released(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.deal_file_released(text) TO authenticated;

ALTER TABLE public.deal_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deal_package_files ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON public.deal_packages TO authenticated;
GRANT SELECT ON public.deal_package_files TO authenticated;
GRANT ALL ON public.deal_packages, public.deal_package_files TO service_role;

DROP POLICY IF EXISTS "Admins read deal packages" ON public.deal_packages;
CREATE POLICY "Admins read deal packages" ON public.deal_packages FOR SELECT TO authenticated
  USING ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins release deal packages" ON public.deal_packages;
CREATE POLICY "Admins release deal packages" ON public.deal_packages FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins read deal files" ON public.deal_package_files;
CREATE POLICY "Admins read deal files" ON public.deal_package_files FOR SELECT TO authenticated
  USING ((SELECT public.is_admin(auth.uid())));

-- The investor's deal page asks for a deal's released files through this function only.
CREATE OR REPLACE FUNCTION public.released_deal_files(_opportunity_id uuid)
RETURNS TABLE (name text, kind text, path text, bytes integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT f.name, f.kind, f.path, f.bytes
  FROM public.deal_package_files f
  JOIN public.deal_packages p ON p.id = f.package_id AND p.version = f.version
  JOIN public.opportunity_products o ON o.id = p.opportunity_id
  WHERE p.opportunity_id = _opportunity_id AND f.shareable AND p.released AND o.status = 'active'
  ORDER BY f.position;
$$;
REVOKE ALL ON FUNCTION public.released_deal_files(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.released_deal_files(uuid) TO authenticated;

-- Private file store. Only the server writes to it.
INSERT INTO storage.buckets (id, name, public) VALUES ('deal-packages', 'deal-packages', false)
ON CONFLICT (id) DO UPDATE SET public = false;
DROP POLICY IF EXISTS "Read deal package files" ON storage.objects;
CREATE POLICY "Read deal package files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'deal-packages' AND ((SELECT public.is_admin(auth.uid())) OR public.deal_file_released(name)));
DROP POLICY IF EXISTS "Admins delete deal package files" ON storage.objects;
CREATE POLICY "Admins delete deal package files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'deal-packages' AND (SELECT public.is_admin(auth.uid())));

-- The switch: one more job on the automation switchboard, OFF, with no timer created.
INSERT INTO public.automation_jobs (jobname, label, description, schedule, command, uses_ai, enabled)
VALUES (
  'deal-packages-tick', 'Deal document folders',
  'Creates a folder of PDF, Word and Excel documents for each new sourced deal.',
  '*/5 * * * *',
  $job$
    select net.http_post(
      url := 'https://wlsmdcdfyudtvbnbqfmn.supabase.co/functions/v1/deal-package',
      headers := '{"Content-Type":"application/json","apikey":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Indsc21kY2RmeXVkdHZibmJxZm1uIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTgzOTEyMTYsImV4cCI6MjA3Mzk2NzIxNn0.EChqxdjqS0FmjSoC65x557HdB2sY9AFiAsN5fXH-AmU"}'::jsonb,
      body := jsonb_build_object('triggered_by', 'cron')
    );
  $job$,
  true, false
)
ON CONFLICT (jobname) DO UPDATE SET label = EXCLUDED.label, description = EXCLUDED.description, command = EXCLUDED.command;

-- Queues a folder for each newly sourced deal, only while the switch is on. Never blocks the deal itself.
CREATE OR REPLACE FUNCTION public.queue_deal_package()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF coalesce(NEW.status, '') <> 'archived'
     AND (NEW.source = 'pipeline' OR coalesce(NEW.product_details, '{}'::jsonb) ?| ARRAY['promoted_via','pipeline_source','source_url'])
     AND EXISTS (SELECT 1 FROM public.automation_jobs WHERE jobname = 'deal-packages-tick' AND enabled) THEN
    INSERT INTO public.deal_packages (opportunity_id, trigger_kind) VALUES (NEW.id, 'auto')
    ON CONFLICT (opportunity_id) DO NOTHING;
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'queue_deal_package: %', SQLERRM;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_queue_deal_package ON public.opportunity_products;
CREATE TRIGGER trg_queue_deal_package AFTER INSERT ON public.opportunity_products
  FOR EACH ROW EXECUTE FUNCTION public.queue_deal_package();
