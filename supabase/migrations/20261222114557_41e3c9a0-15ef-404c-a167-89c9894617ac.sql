-- 1. Admin audit log: a record of every change that matters (approvals, deletions, roles, API access, prices, pushes,
--    settings). Written only by the triggers below, never by people or pages, so it can't be edited or forged.
--    Admins can read it. Nothing is ever deleted from it automatically.
-- 2. API keys: keep the first characters of each key so a key can be recognised, and allow an expiry date.
--    Keys have been stored as a hash since 20260423200332; this adds nothing that would let a key be read back.
-- Safe to run twice. Nothing here runs on its own: the triggers only react to changes someone makes.

CREATE TABLE IF NOT EXISTS public.admin_audit (
  id          bigserial PRIMARY KEY,
  at          timestamptz NOT NULL DEFAULT now(),
  actor_id    uuid,                -- the signed-in person; empty when a function (the agent, a scraper) made the change
  actor_email text,
  table_name  text NOT NULL,
  action      text NOT NULL,       -- insert, update, delete
  row_id      text,
  summary     text,                -- a title or name from the row, to say which one it was
  changes     jsonb                -- for an update: {column: [before, after]}; for insert/delete: the main fields
);
GRANT SELECT ON public.admin_audit TO authenticated;
GRANT ALL ON public.admin_audit TO service_role;
CREATE INDEX IF NOT EXISTS admin_audit_at_idx ON public.admin_audit (at DESC);
CREATE INDEX IF NOT EXISTS admin_audit_table_idx ON public.admin_audit (table_name, at DESC);

ALTER TABLE public.admin_audit ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read the audit log" ON public.admin_audit;
CREATE POLICY "Admins read the audit log" ON public.admin_audit FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));
-- No insert, update or delete policy: only the trigger function (security definer) writes rows.
REVOKE INSERT, UPDATE, DELETE ON public.admin_audit FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.write_admin_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  before_row jsonb := CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) END;
  after_row  jsonb := CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) END;
  r          jsonb := coalesce(after_row, before_row);
  diff       jsonb := '{}'::jsonb;
  k          text;
  skip       text[] := ARRAY['updated_at', 'created_at', 'api_key', 'api_key_hash', 'secret', 'secret_hash', 'content', 'files', 'details', 'product_details', 'gallery_images'];
  uid        uuid := auth.uid();
BEGIN
  IF TG_OP = 'UPDATE' THEN
    FOR k IN SELECT jsonb_object_keys(after_row) LOOP
      IF NOT k = ANY(skip) AND (before_row -> k) IS DISTINCT FROM (after_row -> k) THEN
        diff := diff || jsonb_build_object(k, jsonb_build_array(left((before_row ->> k), 300), left((after_row ->> k), 300)));
      END IF;
    END LOOP;
    IF diff = '{}'::jsonb THEN RETURN NEW; END IF;  -- saved with nothing changed: not worth a line
  ELSE
    FOR k IN SELECT jsonb_object_keys(r) LOOP
      IF k IN ('status', 'platform', 'role', 'price', 'price_pence', 'featured', 'enabled', 'plan', 'endpoint_name', 'access_level', 'key', 'title', 'company_name', 'email', 'visitor_email', 'seller_email') THEN
        diff := diff || jsonb_build_object(k, left(r ->> k, 300));
      END IF;
    END LOOP;
  END IF;

  INSERT INTO public.admin_audit (actor_id, actor_email, table_name, action, row_id, summary, changes)
  VALUES (
    uid,
    (SELECT email FROM auth.users WHERE id = uid),
    TG_TABLE_NAME,
    lower(TG_OP),
    coalesce(r ->> 'id', r ->> 'key', r ->> 'user_id'),
    left(coalesce(r ->> 'title', r ->> 'company_name', r ->> 'reference', r ->> 'name', r ->> 'visitor_name', r ->> 'email', r ->> 'key', r ->> 'role', r ->> 'endpoint_name'), 200),
    diff
  );
  RETURN coalesce(NEW, OLD);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.write_admin_audit() FROM anon, authenticated, public;

-- Which changes are recorded. Busy tables record only the columns that mean a decision, so scraper refreshes don't flood the log.
DO $$
DECLARE
  t record;
BEGIN
  FOR t IN SELECT * FROM (VALUES
    ('opportunity_products',       'INSERT OR DELETE OR UPDATE OF status, platform, featured, price'),
    ('user_roles',                 'INSERT OR DELETE OR UPDATE'),
    ('api_clients',                'INSERT OR DELETE OR UPDATE'),
    ('api_permissions',            'INSERT OR DELETE OR UPDATE'),
    ('premium_reports',            'INSERT OR DELETE OR UPDATE OF status, price_pence, subscriber_discount_percent'),
    ('premium_report_orders',      'UPDATE OF status'),
    ('seller_submissions',         'DELETE OR UPDATE OF status'),
    ('site_chat_sessions',         'DELETE'),
    ('contact_submissions',        'DELETE OR UPDATE OF status'),
    ('platform_config',            'INSERT OR DELETE OR UPDATE'),
    ('push_notification_logs',     'INSERT'),
    ('research_scraper_schedules', 'INSERT OR DELETE OR UPDATE OF enabled, frequency_hours, topic'),
    ('generated_research_reports', 'DELETE OR UPDATE OF status'),
    ('newsletters',                'INSERT OR DELETE')
  ) AS v(tbl, events) LOOP
    IF to_regclass('public.' || t.tbl) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS trg_admin_audit ON public.%I', t.tbl);
      EXECUTE format('CREATE TRIGGER trg_admin_audit AFTER %s ON public.%I FOR EACH ROW EXECUTE FUNCTION public.write_admin_audit()', t.events, t.tbl);
    END IF;
  END LOOP;
END $$;

-- 2. API keys
ALTER TABLE public.api_clients ADD COLUMN IF NOT EXISTS key_prefix text;
ALTER TABLE public.api_clients ADD COLUMN IF NOT EXISTS expires_at timestamptz;
-- A new client gets no key from the database: the admin page makes the key, shows it once and sends it here to be hashed.
ALTER TABLE public.api_clients ALTER COLUMN api_key DROP DEFAULT;
ALTER TABLE public.api_clients ALTER COLUMN api_key DROP NOT NULL;

CREATE OR REPLACE FUNCTION public.validate_api_key(_api_key text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  client_record RECORD;
  usage_count_minute int;
  usage_count_day int;
  key_hash text;
BEGIN
  key_hash := encode(extensions.digest(_api_key, 'sha256'), 'hex');

  SELECT * INTO client_record
  FROM public.api_clients
  WHERE api_key_hash = key_hash AND status = 'active';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Invalid or inactive API key');
  END IF;

  IF client_record.expires_at IS NOT NULL AND client_record.expires_at <= now() THEN
    RETURN jsonb_build_object('valid', false, 'error', 'API key has expired', 'client_id', client_record.id);
  END IF;

  SELECT count(*) INTO usage_count_minute FROM public.api_usage_logs
  WHERE api_client_id = client_record.id AND created_at > now() - interval '1 minute';

  SELECT count(*) INTO usage_count_day FROM public.api_usage_logs
  WHERE api_client_id = client_record.id AND created_at > now() - interval '1 day';

  IF usage_count_minute >= client_record.rate_limit_per_minute THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Rate limit exceeded (per minute)', 'client_id', client_record.id);
  END IF;

  IF usage_count_day >= client_record.rate_limit_per_day THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Rate limit exceeded (per day)', 'client_id', client_record.id);
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'client_id', client_record.id,
    'company_name', client_record.company_name,
    'plan', client_record.plan,
    'rate_limit_per_minute', client_record.rate_limit_per_minute,
    'rate_limit_per_day', client_record.rate_limit_per_day
  );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.validate_api_key(text) FROM anon, authenticated, public;

-- 3. Personal data no longer goes out through the API: the investors, clients and crm-contacts endpoints are removed from
--    the api-gateway function, so any access to them that was granted is withdrawn here too.
DELETE FROM public.api_permissions WHERE endpoint_name IN ('investors', 'clients', 'crm-contacts');