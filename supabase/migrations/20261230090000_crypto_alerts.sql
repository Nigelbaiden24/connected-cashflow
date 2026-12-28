-- Crypto alerts, phase 1 (2026-12-28): prices, rules, alerts, who was told, and the health of the data.
-- Everything arrives switched off. The timed check runs only after an administrator switches it on, and pushes have a second switch.

CREATE TABLE IF NOT EXISTS public.crypto_assets (
  id text PRIMARY KEY CHECK (id ~ '^[a-z0-9-]{1,60}$'),
  symbol text NOT NULL, name text NOT NULL,
  coingecko_id text NOT NULL UNIQUE, cmc_id integer,
  enabled boolean NOT NULL DEFAULT true, position integer NOT NULL DEFAULT 100,
  average_volume numeric, history_at timestamptz
);
INSERT INTO public.crypto_assets (id, symbol, name, coingecko_id, cmc_id, enabled, position) VALUES
  ('bitcoin','BTC','Bitcoin','bitcoin',1,true,1), ('ethereum','ETH','Ethereum','ethereum',1027,true,2), ('solana','SOL','Solana','solana',5426,true,3)
ON CONFLICT (id) DO NOTHING;

-- One row a minute for each coin. Kept for 14 days, then thinned out by the timed check.
CREATE TABLE IF NOT EXISTS public.crypto_ticks (
  asset_id text NOT NULL REFERENCES public.crypto_assets(id), source_at timestamptz NOT NULL,
  usd numeric NOT NULL CHECK (usd > 0), gbp numeric, volume_24h numeric, market_cap numeric,
  provider text NOT NULL, retrieved_at timestamptz NOT NULL DEFAULT now(), quality text NOT NULL,
  PRIMARY KEY (asset_id, source_at)
);
CREATE INDEX IF NOT EXISTS crypto_ticks_age ON public.crypto_ticks (source_at);

CREATE TABLE IF NOT EXISTS public.crypto_ranges (
  asset_id text NOT NULL REFERENCES public.crypto_assets(id), window_minutes integer NOT NULL,
  high numeric NOT NULL, low numeric NOT NULL, provider text NOT NULL, fetched_at timestamptz NOT NULL,
  PRIMARY KEY (asset_id, window_minutes)
);

-- What the app shows: the latest reading and how far to trust it.
CREATE TABLE IF NOT EXISTS public.crypto_latest (
  asset_id text PRIMARY KEY REFERENCES public.crypto_assets(id),
  usd numeric, gbp numeric, volume_24h numeric, market_cap numeric, change_1h numeric, change_6h numeric, change_24h numeric,
  provider text, source_at timestamptz, retrieved_at timestamptz, quality text NOT NULL, checked_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.crypto_alert_rules (
  id text PRIMARY KEY, name text NOT NULL, description text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('move','high','low','volume')),
  window_minutes integer NOT NULL, threshold numeric CHECK (threshold > 0),
  severity integer NOT NULL CHECK (severity BETWEEN 1 AND 3),
  cooldown_minutes integer NOT NULL CHECK (cooldown_minutes BETWEEN 15 AND 2880),
  enabled boolean NOT NULL DEFAULT true, position integer NOT NULL DEFAULT 100, updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind IN ('high','low')) = (threshold IS NULL)),
  CHECK (kind <> 'move' OR window_minutes IN (60, 360, 1440)),
  CHECK (kind NOT IN ('high','low') OR window_minutes IN (1440, 10080, 43200, 129600, 525600))
);
INSERT INTO public.crypto_alert_rules (id, name, description, kind, window_minutes, threshold, severity, cooldown_minutes, position) VALUES
  ('move-1h-3','3% in 1 hour','Price up or down by this much against the price 1 hour earlier','move',60,3,1,120,1),
  ('move-6h-5','5% in 6 hours','Price up or down by this much against the price 6 hours earlier','move',360,5,2,360,2),
  ('move-24h-5','5% in 24 hours','Price up or down by this much against the price 24 hours earlier','move',1440,5,1,1440,3),
  ('move-24h-10','10% in 24 hours','Price up or down by this much against the price 24 hours earlier','move',1440,10,3,1440,4),
  ('high-24h','24-hour high','Highest price in 24 hours','high',1440,NULL,1,1440,10), ('low-24h','24-hour low','Lowest price in 24 hours','low',1440,NULL,1,1440,11),
  ('high-7d','7-day high','Highest price in 7 days','high',10080,NULL,1,1440,12), ('low-7d','7-day low','Lowest price in 7 days','low',10080,NULL,1,1440,13),
  ('high-30d','30-day high','Highest price in 30 days','high',43200,NULL,2,1440,14), ('low-30d','30-day low','Lowest price in 30 days','low',43200,NULL,2,1440,15),
  ('high-90d','90-day high','Highest price in 90 days','high',129600,NULL,2,1440,16), ('low-90d','90-day low','Lowest price in 90 days','low',129600,NULL,2,1440,17),
  ('high-52w','52-week high','Highest price in 52 weeks','high',525600,NULL,3,1440,18), ('low-52w','52-week low','Lowest price in 52 weeks','low',525600,NULL,3,1440,19),
  ('volume-2x','Volume 2 times average','Reported 24-hour volume against its 30-day average','volume',1440,2,1,1440,30),
  ('volume-3x','Volume 3 times average','Reported 24-hour volume against its 30-day average','volume',1440,3,2,1440,31)
ON CONFLICT (id) DO NOTHING;

-- The permanent record. What was measured can't be edited or deleted by anyone, including the server.
CREATE TABLE IF NOT EXISTS public.crypto_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
  asset_id text NOT NULL REFERENCES public.crypto_assets(id), level text NOT NULL DEFAULT 'market' CHECK (level IN ('market','intelligence')),
  rule_id text NOT NULL, kind text NOT NULL, direction text NOT NULL CHECK (direction IN ('up','down')), severity integer NOT NULL,
  title text NOT NULL, body text NOT NULL, unknown text NOT NULL,
  facts jsonb NOT NULL, families jsonb NOT NULL, escalates uuid REFERENCES public.crypto_alerts(id),
  usd numeric NOT NULL, gbp numeric, provider text NOT NULL, checked_with text, quality text NOT NULL,
  source_at timestamptz NOT NULL, retrieved_at timestamptz NOT NULL,
  hidden boolean NOT NULL DEFAULT false, hidden_reason text, hidden_by uuid, hidden_at timestamptz
);
CREATE INDEX IF NOT EXISTS crypto_alerts_recent ON public.crypto_alerts (created_at DESC);
CREATE INDEX IF NOT EXISTS crypto_alerts_asset ON public.crypto_alerts (asset_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.crypto_alerts_keep() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE hid text[] := ARRAY['hidden','hidden_reason','hidden_by','hidden_at'];
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Alerts are kept permanently'; END IF;
  IF (to_jsonb(NEW) - hid) IS DISTINCT FROM (to_jsonb(OLD) - hid) THEN RAISE EXCEPTION 'What an alert recorded can''t be changed'; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS crypto_alerts_keep ON public.crypto_alerts;
CREATE TRIGGER crypto_alerts_keep BEFORE UPDATE OR DELETE ON public.crypto_alerts FOR EACH ROW EXECUTE FUNCTION public.crypto_alerts_keep();

CREATE TABLE IF NOT EXISTS public.crypto_watchlist (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE, asset_id text NOT NULL REFERENCES public.crypto_assets(id),
  created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (user_id, asset_id)
);
CREATE INDEX IF NOT EXISTS crypto_watchlist_asset ON public.crypto_watchlist (asset_id);

CREATE TABLE IF NOT EXISTS public.crypto_alert_preferences (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  push boolean NOT NULL DEFAULT false,
  kinds text[] NOT NULL DEFAULT '{move,high,low,volume}' CHECK (kinds <@ ARRAY['move','high','low','volume']),
  min_move_pct numeric NOT NULL DEFAULT 3 CHECK (min_move_pct BETWEEN 1 AND 50), min_severity integer NOT NULL DEFAULT 1 CHECK (min_severity BETWEEN 1 AND 3),
  max_per_day integer NOT NULL DEFAULT 10 CHECK (max_per_day BETWEEN 1 AND 50),
  quiet_from time, quiet_to time, timezone text NOT NULL DEFAULT 'Europe/London' CHECK (length(timezone) < 60), updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.crypto_alert_deliveries (
  alert_id uuid NOT NULL REFERENCES public.crypto_alerts(id), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL, error text, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (alert_id, user_id)
);
CREATE INDEX IF NOT EXISTS crypto_deliveries_user ON public.crypto_alert_deliveries (user_id, at DESC);

-- Only trouble is logged here: a price that was missing, old, or disagreed with, or a provider that didn't answer.
CREATE TABLE IF NOT EXISTS public.crypto_feed_problems (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), asset_id text, provider text, problem text NOT NULL, detail text
);
CREATE INDEX IF NOT EXISTS crypto_feed_problems_at ON public.crypto_feed_problems (at DESC);

CREATE TABLE IF NOT EXISTS public.crypto_engine (
  id boolean PRIMARY KEY DEFAULT true CHECK (id), push_enabled boolean NOT NULL DEFAULT false,
  max_age_seconds integer NOT NULL DEFAULT 300 CHECK (max_age_seconds BETWEEN 60 AND 1800),
  conflict_pct numeric NOT NULL DEFAULT 2 CHECK (conflict_pct BETWEEN 0.1 AND 20), jump_pct numeric NOT NULL DEFAULT 20 CHECK (jump_pct BETWEEN 5 AND 90),
  running_since timestamptz, last_run_at timestamptz, last_ok_at timestamptz, last_error text
);
INSERT INTO public.crypto_engine (id) VALUES (true) ON CONFLICT DO NOTHING;
-- The password the timed check uses. No policy lets anyone read it through the API.
CREATE TABLE IF NOT EXISTS public.crypto_engine_key (id boolean PRIMARY KEY DEFAULT true CHECK (id), key text NOT NULL DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
INSERT INTO public.crypto_engine_key (id) VALUES (true) ON CONFLICT DO NOTHING;

-- The homepage strip: one shared copy, so visitors never cause more than one request every five minutes.
CREATE TABLE IF NOT EXISTS public.crypto_ticker (id boolean PRIMARY KEY DEFAULT true CHECK (id), coins jsonb NOT NULL DEFAULT '[]', fetched_at timestamptz, trying_since timestamptz);
INSERT INTO public.crypto_ticker (id) VALUES (true) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.crypto_settings_log (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), by_user uuid, item text NOT NULL, before jsonb, after jsonb);
CREATE OR REPLACE FUNCTION public.crypto_log_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE run text[] := ARRAY['running_since','last_run_at','last_ok_at','last_error','average_volume','history_at','updated_at'];
BEGIN
  IF (to_jsonb(NEW) - run) IS DISTINCT FROM (to_jsonb(OLD) - run) THEN
    INSERT INTO public.crypto_settings_log (by_user, item, before, after) VALUES (auth.uid(), TG_TABLE_NAME || ':' || (to_jsonb(NEW)->>'id'), to_jsonb(OLD) - run, to_jsonb(NEW) - run);
  END IF;
  RETURN NEW;
END $$;
DO $t$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['crypto_alert_rules','crypto_assets','crypto_engine'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS crypto_log_change ON public.%I', t);
    EXECUTE format('CREATE TRIGGER crypto_log_change AFTER UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.crypto_log_change()', t);
  END LOOP;
END $t$;

-- ── Who can see and change what ─────────────────────────────────────────────
-- Permissions come before row security, because Lovable refuses files written the other way round.
REVOKE ALL ON public.crypto_assets FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.crypto_assets TO service_role;
REVOKE ALL ON public.crypto_ticks FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.crypto_ticks TO service_role;
REVOKE ALL ON public.crypto_ranges FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.crypto_ranges TO service_role;
REVOKE ALL ON public.crypto_latest FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.crypto_latest TO service_role;
REVOKE ALL ON public.crypto_alert_rules FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.crypto_alert_rules TO service_role;
REVOKE ALL ON public.crypto_alerts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.crypto_alerts TO service_role;
REVOKE ALL ON public.crypto_watchlist FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.crypto_watchlist TO service_role;
REVOKE ALL ON public.crypto_alert_preferences FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.crypto_alert_preferences TO service_role;
REVOKE ALL ON public.crypto_alert_deliveries FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.crypto_alert_deliveries TO service_role;
REVOKE ALL ON public.crypto_feed_problems FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.crypto_feed_problems TO service_role;
REVOKE ALL ON public.crypto_engine FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.crypto_engine TO service_role;
REVOKE ALL ON public.crypto_engine_key FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.crypto_engine_key TO service_role;
REVOKE ALL ON public.crypto_ticker FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.crypto_ticker TO service_role;
REVOKE ALL ON public.crypto_settings_log FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.crypto_settings_log TO service_role;
GRANT SELECT ON public.crypto_assets TO authenticated;
GRANT SELECT ON public.crypto_latest TO authenticated;
GRANT SELECT ON public.crypto_alert_rules TO authenticated;
GRANT SELECT ON public.crypto_feed_problems TO authenticated;
GRANT SELECT ON public.crypto_engine TO authenticated;
GRANT SELECT ON public.crypto_settings_log TO authenticated;
GRANT UPDATE (threshold, severity, cooldown_minutes, enabled, updated_at) ON public.crypto_alert_rules TO authenticated;
GRANT UPDATE (enabled, position) ON public.crypto_assets TO authenticated;
GRANT UPDATE (push_enabled, max_age_seconds, conflict_pct, jump_pct) ON public.crypto_engine TO authenticated;
GRANT SELECT ON public.crypto_alerts TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.crypto_watchlist TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.crypto_alert_preferences TO authenticated;
GRANT SELECT ON public.crypto_alert_deliveries TO authenticated;
ALTER TABLE public.crypto_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crypto_ticks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crypto_ranges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crypto_latest ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crypto_alert_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crypto_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crypto_watchlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crypto_alert_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crypto_alert_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crypto_feed_problems ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crypto_engine ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crypto_engine_key ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crypto_ticker ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crypto_settings_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Members read" ON public.crypto_assets;
CREATE POLICY "Members read" ON public.crypto_assets FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Members read" ON public.crypto_latest;
CREATE POLICY "Members read" ON public.crypto_latest FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Members read" ON public.crypto_alert_rules;
CREATE POLICY "Members read" ON public.crypto_alert_rules FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Admins read" ON public.crypto_feed_problems;
CREATE POLICY "Admins read" ON public.crypto_feed_problems FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins read" ON public.crypto_engine;
CREATE POLICY "Admins read" ON public.crypto_engine FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins read" ON public.crypto_settings_log;
CREATE POLICY "Admins read" ON public.crypto_settings_log FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins change" ON public.crypto_alert_rules;
CREATE POLICY "Admins change" ON public.crypto_alert_rules FOR UPDATE TO authenticated USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins change" ON public.crypto_assets;
CREATE POLICY "Admins change" ON public.crypto_assets FOR UPDATE TO authenticated USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins change" ON public.crypto_engine;
CREATE POLICY "Admins change" ON public.crypto_engine FOR UPDATE TO authenticated USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Members read alerts" ON public.crypto_alerts;
CREATE POLICY "Members read alerts" ON public.crypto_alerts FOR SELECT TO authenticated USING (NOT hidden OR (SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Own watchlist" ON public.crypto_watchlist;
CREATE POLICY "Own watchlist" ON public.crypto_watchlist FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Own preferences" ON public.crypto_alert_preferences;
CREATE POLICY "Own preferences" ON public.crypto_alert_preferences FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Own deliveries" ON public.crypto_alert_deliveries;
CREATE POLICY "Own deliveries" ON public.crypto_alert_deliveries FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR (SELECT public.is_admin(auth.uid())));

-- ── Functions ───────────────────────────────────────────────────────────────
-- Chart points for members: the last price in each step, at most about 300 of them.
CREATE OR REPLACE FUNCTION public.crypto_series(_asset text, _hours integer DEFAULT 24) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('at', source_at, 'usd', usd, 'gbp', gbp) ORDER BY source_at), '[]') FROM (
    SELECT DISTINCT ON (floor(extract(epoch FROM source_at) / (least(greatest(_hours, 1), 336) * 12))) source_at, usd, gbp
    FROM public.crypto_ticks WHERE auth.uid() IS NOT NULL AND asset_id = _asset AND source_at > now() - make_interval(hours => least(greatest(_hours, 1), 336)) AND quality IN ('ok','single_source','history')
    ORDER BY floor(extract(epoch FROM source_at) / (least(greatest(_hours, 1), 336) * 12)), source_at DESC) x $$;

-- For the server: a day of good prices, and everyone watching a coin with their settings.
CREATE OR REPLACE FUNCTION public.crypto_recent_ticks(_asset text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('usd', usd, 'at', source_at) ORDER BY source_at), '[]') FROM public.crypto_ticks
  WHERE asset_id = _asset AND source_at > now() - interval '25 hours' AND quality IN ('ok','single_source','history') $$;
CREATE OR REPLACE FUNCTION public.crypto_watchers(_asset text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(p) || jsonb_build_object('sent_today', (SELECT count(*) FROM public.crypto_alert_deliveries d WHERE d.user_id = p.user_id AND d.status = 'sent' AND d.at > now() - interval '24 hours'))), '[]')
  FROM public.crypto_watchlist w JOIN public.crypto_alert_preferences p USING (user_id) WHERE w.asset_id = _asset $$;
-- One check at a time. A check that died is forgotten after two minutes.
CREATE OR REPLACE FUNCTION public.crypto_engine_claim() RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH c AS (UPDATE public.crypto_engine SET running_since = now(), last_run_at = now() WHERE running_since IS NULL OR running_since < now() - interval '2 minutes' RETURNING 1) SELECT EXISTS (SELECT 1 FROM c) $$;
CREATE OR REPLACE FUNCTION public.crypto_ticker_claim() RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH c AS (UPDATE public.crypto_ticker SET trying_since = now() WHERE (fetched_at IS NULL OR fetched_at < now() - interval '5 minutes') AND (trying_since IS NULL OR trying_since < now() - interval '5 minutes') RETURNING 1) SELECT EXISTS (SELECT 1 FROM c) $$;

CREATE OR REPLACE FUNCTION public.hide_crypto_alert(_id uuid, _hidden boolean, _reason text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT coalesce(public.is_admin(auth.uid()), false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  IF _hidden AND coalesce(trim(_reason), '') = '' THEN RAISE EXCEPTION 'Please give a reason'; END IF;
  UPDATE public.crypto_alerts SET hidden = _hidden, hidden_reason = CASE WHEN _hidden THEN left(trim(_reason), 500) END, hidden_by = auth.uid(), hidden_at = now() WHERE id = _id;
END $$;

-- The on/off switch for the timed check. The schedule itself is the truth, so the admin always sees what is really running.
CREATE OR REPLACE FUNCTION public.crypto_alerts_running() RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE is_on boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  IF to_regclass('cron.job') IS NOT NULL THEN EXECUTE $q$SELECT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'crypto-alerts-tick' AND active)$q$ INTO is_on; END IF;
  RETURN is_on;
END $$;
CREATE OR REPLACE FUNCTION public.set_crypto_alerts(_on boolean) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cmd text := $c$select net.http_post(url := 'https://wlsmdcdfyudtvbnbqfmn.supabase.co/functions/v1/crypto-alerts', headers := jsonb_build_object('Content-Type','application/json','x-engine-key',(select key from public.crypto_engine_key)), body := '{"action":"tick"}'::jsonb, timeout_milliseconds := 50000)$c$;
BEGIN
  IF NOT coalesce(public.is_admin(auth.uid()), false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'crypto-alerts-tick';
  IF _on THEN PERFORM cron.schedule('crypto-alerts-tick', '* * * * *', cmd); END IF;
  IF to_regclass('public.automation_jobs') IS NOT NULL THEN
    INSERT INTO public.automation_jobs (jobname, schedule, command, label, description, uses_ai, enabled, updated_by)
    VALUES ('crypto-alerts-tick', '* * * * *', cmd, 'Crypto alerts', 'Reads prices every minute and raises alerts. Uses the crypto data plan, not AI.', false, _on, auth.uid())
    ON CONFLICT (jobname) DO UPDATE SET schedule = EXCLUDED.schedule, command = EXCLUDED.command, enabled = EXCLUDED.enabled, updated_at = now(), updated_by = EXCLUDED.updated_by;
  END IF;
  INSERT INTO public.crypto_settings_log (by_user, item, after) VALUES (auth.uid(), 'timed check', jsonb_build_object('on', _on));
  RETURN _on;
END $$;

REVOKE ALL ON FUNCTION public.crypto_series(text, integer), public.crypto_recent_ticks(text), public.crypto_watchers(text), public.crypto_engine_claim(), public.crypto_ticker_claim(), public.hide_crypto_alert(uuid, boolean, text), public.crypto_alerts_running(), public.set_crypto_alerts(boolean), public.crypto_log_change(), public.crypto_alerts_keep() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.crypto_series(text, integer), public.hide_crypto_alert(uuid, boolean, text), public.crypto_alerts_running(), public.set_crypto_alerts(boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.crypto_recent_ticks(text), public.crypto_watchers(text), public.crypto_engine_claim(), public.crypto_ticker_claim() TO service_role;
