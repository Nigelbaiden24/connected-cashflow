-- Automatic mode for market alerts and research reports (2026-12-30). It is stored switched OFF, and only an administrator can switch it on.
-- When on, a timed check lets the agent find, write, check and send on its own. Everything it sends meets the same rules as a send approved
-- by hand, and stricter ones: a higher mark from the CIO, limits on how many go out, and only for coins whose holdings have been declared.
-- Safe to run twice: running it again changes no setting and starts nothing.

CREATE TABLE IF NOT EXISTS public.autopilot (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  alerts boolean NOT NULL DEFAULT false, reports boolean NOT NULL DEFAULT false,
  alerts_a_day integer NOT NULL DEFAULT 3 CHECK (alerts_a_day BETWEEN 1 AND 8), reports_a_week integer NOT NULL DEFAULT 2 CHECK (reports_a_week BETWEEN 1 AND 7),
  held text[] NOT NULL DEFAULT '{}', held_at timestamptz,       -- coins the owner or the business holds, and when that was last confirmed
  switched_by uuid, switched_at timestamptz, agreed text,       -- who switched it on and the statement they agreed to
  running_since timestamptz, last_run_at timestamptz, last_said text, paused_reason text
);
INSERT INTO public.autopilot (id) VALUES (true) ON CONFLICT DO NOTHING;

-- What it did, one line for each alert, report or switch.
CREATE TABLE IF NOT EXISTS public.autopilot_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL CHECK (kind IN ('alert','report','switch')), item uuid UNIQUE, subject text NOT NULL DEFAULT '',
  state text NOT NULL CHECK (state IN ('started','sent','held','stopped','on','off')), said text
);
CREATE INDEX IF NOT EXISTS autopilot_log_recent ON public.autopilot_log (kind, at DESC);

REVOKE ALL ON public.autopilot, public.autopilot_log FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.autopilot, public.autopilot_log TO service_role;
GRANT SELECT ON public.autopilot, public.autopilot_log TO authenticated;
ALTER TABLE public.autopilot ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.autopilot_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read" ON public.autopilot;
CREATE POLICY "Admins read" ON public.autopilot FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins read" ON public.autopilot_log;
CREATE POLICY "Admins read" ON public.autopilot_log FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));

-- The timer itself. It exists only while something is switched on.
CREATE OR REPLACE FUNCTION public.autopilot_timer(_on boolean, _by uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cmd text := $c$select net.http_post(url := 'https://wlsmdcdfyudtvbnbqfmn.supabase.co/functions/v1/notify-event?do=alerts', headers := jsonb_build_object('Content-Type','application/json','x-engine-key',(select key from public.crypto_engine_key)), body := '{"action":"tick"}'::jsonb, timeout_milliseconds := 50000)$c$;
BEGIN
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'autopilot-tick';
  IF _on THEN PERFORM cron.schedule('autopilot-tick', '*/10 * * * *', cmd); END IF;
  IF to_regclass('public.automation_jobs') IS NOT NULL THEN
    INSERT INTO public.automation_jobs (jobname, schedule, command, label, description, uses_ai, enabled, updated_by)
    VALUES ('autopilot-tick', '*/10 * * * *', cmd, 'Automatic alerts and reports', 'Looks at the market every ten minutes, and writes, checks and sends market alerts and research reports.', true, _on, _by)
    ON CONFLICT (jobname) DO UPDATE SET schedule = EXCLUDED.schedule, command = EXCLUDED.command, enabled = EXCLUDED.enabled, updated_at = now(), updated_by = EXCLUDED.updated_by;
  END IF;
END $$;

-- Saves the settings and switches either part on or off.
CREATE OR REPLACE FUNCTION public.set_autopilot(_alerts boolean, _reports boolean, _alerts_a_day integer, _reports_a_week integer, _held text[], _agreed text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); was public.autopilot; more boolean;
BEGIN
  IF NOT coalesce(public.is_admin(me), false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  IF _alerts IS NULL OR _reports IS NULL THEN RAISE EXCEPTION 'Say whether each part is on or off.'; END IF;
  SELECT * INTO was FROM public.autopilot WHERE id FOR UPDATE;
  more := (_alerts AND NOT was.alerts) OR (_reports AND NOT was.reports);
  IF more AND length(trim(coalesce(_agreed, ''))) < 20 THEN RAISE EXCEPTION 'Tick the statement before switching this on.'; END IF;
  IF _alerts AND NOT was.alerts AND _held IS NULL THEN RAISE EXCEPTION 'Say which coins you or the business hold. Members are told.'; END IF;
  IF EXISTS (SELECT 1 FROM unnest(coalesce(_held, '{}')) h WHERE h !~ '^[a-z0-9-]{1,60}$') THEN RAISE EXCEPTION 'One of those coins isn''t recognised.'; END IF;
  UPDATE public.autopilot SET alerts = _alerts, reports = _reports, alerts_a_day = coalesce(_alerts_a_day, was.alerts_a_day), reports_a_week = coalesce(_reports_a_week, was.reports_a_week),
    held = coalesce(_held, was.held), held_at = CASE WHEN _held IS NULL THEN was.held_at ELSE now() END, paused_reason = CASE WHEN more THEN NULL ELSE was.paused_reason END, running_since = NULL,
    switched_by = CASE WHEN _alerts OR _reports THEN me ELSE was.switched_by END, switched_at = CASE WHEN more THEN now() ELSE was.switched_at END, agreed = CASE WHEN more THEN left(trim(_agreed), 600) ELSE was.agreed END WHERE id;
  IF _alerts IS DISTINCT FROM was.alerts THEN INSERT INTO public.autopilot_log (kind, subject, state) VALUES ('switch', 'Market alerts', CASE WHEN _alerts THEN 'on' ELSE 'off' END); END IF;
  IF _reports IS DISTINCT FROM was.reports THEN INSERT INTO public.autopilot_log (kind, subject, state) VALUES ('switch', 'Research reports', CASE WHEN _reports THEN 'on' ELSE 'off' END); END IF;
  PERFORM public.autopilot_timer(_alerts OR _reports, me);
END $$;

-- What the admin screen shows. "timer" is what is really scheduled, whatever the settings say.
CREATE OR REPLACE FUNCTION public.autopilot_status() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE timer boolean := false; a public.autopilot;
BEGIN
  IF NOT coalesce(public.is_admin(auth.uid()), false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  IF to_regclass('cron.job') IS NOT NULL THEN EXECUTE $q$SELECT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'autopilot-tick' AND active)$q$ INTO timer; END IF;
  SELECT * INTO a FROM public.autopilot WHERE id;
  RETURN to_jsonb(a) - 'running_since' || jsonb_build_object('timer', timer, 'subscribers', (SELECT count(*) FROM public.autopilot_readers()),
    'log', (SELECT coalesce(jsonb_agg(to_jsonb(l) ORDER BY l.at DESC), '[]') FROM (SELECT * FROM public.autopilot_log ORDER BY at DESC LIMIT 30) l));
END $$;

-- Paying members, and never administrators.
CREATE OR REPLACE FUNCTION public.autopilot_readers() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.id FROM auth.users u WHERE u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until < now()) AND NOT public.is_admin(u.id) AND public.has_research_access(u.id) $$;

-- One check at a time, and none at all when both parts are off. A check that died is forgotten after five minutes.
CREATE OR REPLACE FUNCTION public.autopilot_claim() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.autopilot;
BEGIN
  -- If anything it sent has been taken back since it was switched on, it stops until the owner has looked.
  IF EXISTS (SELECT 1 FROM public.autopilot p JOIN public.autopilot_log l ON l.state = 'sent' AND l.at > p.switched_at JOIN public.member_sends m ON m.recalled_at > p.switched_at
      AND (m.report_id = l.item OR m.id = (SELECT q.send_id FROM public.market_alerts q WHERE q.id = l.item)) WHERE p.alerts OR p.reports) THEN
    PERFORM public.autopilot_pause('You took back something it had sent, so it switched itself off. Switch it on again when you are happy.'); RETURN NULL;
  END IF;
  UPDATE public.autopilot SET running_since = now(), last_run_at = now() WHERE id AND (alerts OR reports) AND (running_since IS NULL OR running_since < now() - interval '5 minutes') RETURNING * INTO a;
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN to_jsonb(a) || jsonb_build_object('subscribers', (SELECT count(*) FROM public.autopilot_readers()));
END $$;

-- Switches everything off and says why. Used when something goes wrong, so that it stops and does not try again and again.
CREATE OR REPLACE FUNCTION public.autopilot_pause(_why text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.autopilot SET alerts = false, reports = false, running_since = NULL, paused_reason = left(_why, 500) WHERE id AND (alerts OR reports);
  IF NOT FOUND THEN RETURN; END IF;
  INSERT INTO public.autopilot_log (kind, subject, state, said) VALUES ('switch', 'Automatic mode', 'off', left(_why, 500));
  PERFORM public.autopilot_timer(false, NULL);
END $$;

-- The one place an alert is checked and sent, whoever asks. (Moved here unchanged from approve_market_alert, with the person passed in.)
CREATE OR REPLACE FUNCTION public.send_market_alert(_id uuid, _holding text, _notify boolean, _test boolean, _dry boolean, _by uuid, _note text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.market_alerts; x jsonb; ids uuid[]; n integer; problem text; key uuid; own text;
BEGIN
  IF NOT coalesce(public.is_admin(_by), false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO a FROM public.market_alerts WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'That alert doesn''t exist.'; END IF;
  IF a.status = 'approved' THEN RETURN jsonb_build_object('id', a.send_id, 'title', a.alert->>'title', 'already_sent', true); END IF;
  IF a.status <> 'ready' OR a.alert IS NULL OR a.cio->>'ruling' IS DISTINCT FROM 'ready' THEN RAISE EXCEPTION 'Only an alert the CIO has passed can be sent.'; END IF;
  IF a.expires_at < now() THEN RAISE EXCEPTION 'This alert is too old to send. Ask for a new one.'; END IF;
  IF _holding IS NULL OR _holding NOT IN ('none','held') THEN RAISE EXCEPTION 'Say whether you or the business hold this coin.'; END IF;
  x := a.alert;
  -- Everything a member will read is judged again here, whatever wrote it.
  SELECT min(public.alert_wording_problem(v)) INTO problem FROM (
    SELECT x->>'title' UNION ALL SELECT x->>'push' UNION ALL SELECT x->'happened'->>'text' UNION ALL SELECT x->'unusual'->>'text' UNION ALL SELECT x->'together'->>'text' UNION ALL SELECT x->>'unknown'
    UNION ALL SELECT e->>'text' FROM jsonb_array_elements(coalesce(x->'demand', '[]') || coalesce(x->'pressure', '[]') || coalesce(x->'reported', '[]')) e) q(v);
  IF problem IS NOT NULL THEN RAISE EXCEPTION '% It can''t be sent.', problem; END IF;
  IF jsonb_array_length(coalesce(x->'demand', '[]')) = 0 OR jsonb_array_length(coalesce(x->'pressure', '[]')) = 0 OR coalesce(x->>'unknown', '') = '' OR jsonb_array_length(coalesce(x->'sources', '[]')) = 0 THEN RAISE EXCEPTION 'The alert is missing one side, its sources or what isn''t known.'; END IF;
  IF _test THEN ids := ARRAY[_by]; ELSE SELECT array_agg(r) INTO ids FROM public.autopilot_readers() r; END IF;
  n := coalesce(cardinality(ids), 0);
  IF n = 0 THEN RAISE EXCEPTION 'Nobody has a paid membership yet, so there is no one to send it to.'; END IF;
  IF _dry THEN RETURN jsonb_build_object('title', x->>'title', 'people', n,
    'email', (SELECT count(*) FROM public.member_alert_channels c WHERE c.user_id = ANY (ids) AND c.email), 'text', (SELECT count(*) FROM public.member_alert_channels c WHERE c.user_id = ANY (ids) AND c.text)); END IF;
  key := gen_random_uuid();
  own := CASE _holding WHEN 'held' THEN 'Stanford Berkswell or its owner holds ' ELSE 'Neither Stanford Berkswell nor its owner holds ' END || (a.study->'coin'->>'name') || '.';
  INSERT INTO public.member_sends (id, created_by, kind, title, body, asset, evidence, audience, notify, alert, holding)
  VALUES (key, _by, 'signal', left(x->>'title', 140), left(x->'happened'->>'text', 1500), (a.study->'coin') || jsonb_build_object('usd', a.study->'usd', 'gbp', a.study->'gbp', 'at', a.study->'at'),
    (SELECT jsonb_agg(jsonb_build_object('text', left(s->>'text', 400), 'url', s->>'url')) FROM jsonb_array_elements(x->'sources') s), CASE WHEN _test THEN 'people' ELSE 'members' END, coalesce(_notify, true), x, own);
  INSERT INTO public.member_send_recipients (send_id, user_id) SELECT key, unnest(ids);
  IF NOT _test THEN UPDATE public.market_alerts SET status = 'approved', holding = _holding, decided_by = _by, decided_at = now(), send_id = key, note = coalesce(_note, note) WHERE id = _id; END IF;
  RETURN jsonb_build_object('id', key, 'title', x->>'title', 'people', n);
END $$;
CREATE OR REPLACE FUNCTION public.approve_market_alert(_id uuid, _holding text, _notify boolean DEFAULT true, _test boolean DEFAULT false, _dry boolean DEFAULT true) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$ SELECT public.send_market_alert(_id, _holding, _notify, coalesce(_test, false), coalesce(_dry, true), auth.uid(), NULL) $$;

-- Sends an alert the automatic mode started. The limits are judged here, so nothing outside the database can go past them.
CREATE OR REPLACE FUNCTION public.auto_send_market_alert(_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.autopilot; a public.market_alerts; done jsonb;
BEGIN
  SELECT * INTO s FROM public.autopilot WHERE id FOR UPDATE;
  IF NOT s.alerts THEN RAISE EXCEPTION 'Automatic alerts are switched off.'; END IF;
  IF s.held_at IS NULL OR s.held_at < now() - interval '30 days' THEN RAISE EXCEPTION 'The list of coins you hold needs confirming again.'; END IF;
  SELECT * INTO a FROM public.market_alerts WHERE id = _id;
  IF NOT EXISTS (SELECT 1 FROM public.autopilot_log l WHERE l.item = _id AND l.kind = 'alert' AND l.state = 'started') THEN RAISE EXCEPTION 'That alert wasn''t started by the automatic mode.'; END IF;
  IF coalesce((a.cio->>'useful')::numeric, 0) < 8 THEN RAISE EXCEPTION 'The CIO passed it, but not with a high enough mark to go out by itself.'; END IF;
  IF (SELECT count(*) FROM public.autopilot_log l WHERE l.kind = 'alert' AND l.state = 'sent' AND l.updated_at > now() - interval '24 hours') >= s.alerts_a_day THEN RAISE EXCEPTION 'The daily limit has been reached.'; END IF;
  IF EXISTS (SELECT 1 FROM public.market_alerts o WHERE o.asset_id = a.asset_id AND o.id <> a.id AND o.status = 'approved' AND o.decided_at > now() - interval '12 hours') THEN RAISE EXCEPTION 'Members had an alert on this coin in the last 12 hours.'; END IF;
  done := public.send_market_alert(_id, CASE WHEN a.asset_id = ANY (s.held) THEN 'held' ELSE 'none' END, true, false, false, s.switched_by, 'Sent by the automatic mode');
  UPDATE public.autopilot_log SET state = 'sent', updated_at = now(), said = 'Sent to ' || (done->>'people') || ' people' WHERE item = _id;
  RETURN done;
END $$;

-- Publishes and sends a report the automatic mode started.
CREATE OR REPLACE FUNCTION public.auto_send_report(_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.autopilot; r record; ids uuid[]; key uuid := gen_random_uuid(); problem text;
BEGIN
  SELECT * INTO s FROM public.autopilot WHERE id FOR UPDATE;
  IF NOT s.reports THEN RAISE EXCEPTION 'Automatic reports are switched off.'; END IF;
  IF NOT coalesce(public.is_admin(s.switched_by), false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT g.id, g.title, g.excerpt, g.status, g.asset_type, g.quality_score, g.intelligence, g.created_at INTO r FROM public.generated_research_reports g WHERE g.id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'That report doesn''t exist.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.autopilot_log l WHERE l.item = _id AND l.kind = 'report' AND l.state = 'started') THEN RAISE EXCEPTION 'That report wasn''t started by the automatic mode.'; END IF;
  IF r.asset_type <> 'crypto' OR r.status <> 'draft' OR r.intelligence->'cio'->>'state' IS DISTINCT FROM 'passed' THEN RAISE EXCEPTION 'Only a crypto draft the CIO has passed can be sent.'; END IF;
  IF coalesce(r.quality_score, 0) < 85 OR coalesce((r.intelligence->'cio'->>'useful')::numeric, 0) < 8 THEN RAISE EXCEPTION 'The CIO passed it, but not with a high enough mark to go out by itself.'; END IF;
  IF r.created_at < now() - interval '2 days' THEN RAISE EXCEPTION 'Its figures are more than two days old.'; END IF;
  IF (SELECT count(*) FROM public.autopilot_log l WHERE l.kind = 'report' AND l.state = 'sent' AND l.updated_at > now() - interval '7 days') >= s.reports_a_week THEN RAISE EXCEPTION 'The weekly limit has been reached.'; END IF;
  problem := coalesce(public.member_wording_problem(r.title), public.member_wording_problem(r.excerpt)); IF problem IS NOT NULL THEN RAISE EXCEPTION '% It can''t be sent.', problem; END IF;
  SELECT array_agg(x) INTO ids FROM public.autopilot_readers() x; IF ids IS NULL THEN RAISE EXCEPTION 'Nobody has a paid membership yet, so there is no one to send it to.'; END IF;
  UPDATE public.generated_research_reports SET status = 'promoted', promoted_at = now(), promoted_by = s.switched_by WHERE id = _id;
  INSERT INTO public.member_sends (id, created_by, kind, title, body, report_id, audience, notify) VALUES (key, s.switched_by, 'report', left(r.title, 140), '', _id, 'members', true);
  INSERT INTO public.member_send_recipients (send_id, user_id) SELECT key, unnest(ids);
  UPDATE public.autopilot_log SET state = 'sent', updated_at = now(), said = 'Published as "' || left(r.title, 200) || '" and sent to ' || cardinality(ids) || ' people' WHERE item = _id;
  RETURN jsonb_build_object('id', key, 'title', r.title, 'people', cardinality(ids));
END $$;

REVOKE ALL ON FUNCTION public.autopilot_timer(boolean, uuid), public.set_autopilot(boolean, boolean, integer, integer, text[], text), public.autopilot_status(), public.autopilot_readers(), public.autopilot_claim(), public.autopilot_pause(text),
  public.send_market_alert(uuid, text, boolean, boolean, boolean, uuid, text), public.approve_market_alert(uuid, text, boolean, boolean, boolean), public.auto_send_market_alert(uuid), public.auto_send_report(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_autopilot(boolean, boolean, integer, integer, text[], text), public.autopilot_status(), public.approve_market_alert(uuid, text, boolean, boolean, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.autopilot_claim(), public.autopilot_pause(text), public.auto_send_market_alert(uuid), public.auto_send_report(uuid) TO service_role;
