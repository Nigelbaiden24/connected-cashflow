-- Market alerts: studied, drafted and revised by the agent, checked by the CIO, approved or declined by an administrator, then
-- sent to paying members in the app and, for those who asked, by email and text (2026-12-29).
-- Nothing here writes or sends an alert on its own. Safe to run twice.

CREATE TABLE IF NOT EXISTS public.market_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), created_by uuid,
  asset_id text NOT NULL CHECK (asset_id ~ '^[a-z0-9-]{1,60}$'),
  status text NOT NULL DEFAULT 'working' CHECK (status IN ('working','ready','held','approved','declined')),
  stage text NOT NULL DEFAULT 'draft' CHECK (stage IN ('draft','revise','check','revise_again','check_again','done')),
  study jsonb NOT NULL, draft jsonb, faults jsonb NOT NULL DEFAULT '[]', alert jsonb, cio jsonb, reported jsonb NOT NULL DEFAULT '[]',
  versions jsonb NOT NULL DEFAULT '[]',          -- every draft and ruling, kept as the record
  note text, expires_at timestamptz NOT NULL,
  holding text CHECK (holding IN ('none','held')), decided_by uuid, decided_at timestamptz, send_id uuid REFERENCES public.member_sends(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS market_alerts_recent ON public.market_alerts (created_at DESC);
CREATE INDEX IF NOT EXISTS market_alerts_coin ON public.market_alerts (asset_id, created_at DESC);
REVOKE ALL ON public.market_alerts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.market_alerts TO service_role;
GRANT SELECT ON public.market_alerts TO authenticated;
ALTER TABLE public.market_alerts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read" ON public.market_alerts;
CREATE POLICY "Admins read" ON public.market_alerts FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));
CREATE OR REPLACE FUNCTION public.market_alert_touched() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
DROP TRIGGER IF EXISTS market_alert_touched ON public.market_alerts;
CREATE TRIGGER market_alert_touched BEFORE UPDATE ON public.market_alerts FOR EACH ROW EXECUTE FUNCTION public.market_alert_touched();

-- What a member receives, and how each way of sending it went.
ALTER TABLE public.member_sends ADD COLUMN IF NOT EXISTS alert jsonb;
ALTER TABLE public.member_sends ADD COLUMN IF NOT EXISTS holding text;
ALTER TABLE public.member_send_recipients ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE public.member_send_recipients ADD COLUMN IF NOT EXISTS text text;

-- Email and text are off until the member turns them on. The time and wording they agreed to are kept.
CREATE TABLE IF NOT EXISTS public.member_alert_channels (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email boolean NOT NULL DEFAULT false, email_agreed_at timestamptz,
  text boolean NOT NULL DEFAULT false, text_agreed_at timestamptz, phone text CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'), phone_checked_at timestamptz,
  agreed_wording text, stop_token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE, updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT text OR phone_checked_at IS NOT NULL)
);
REVOKE ALL ON public.member_alert_channels FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.member_alert_channels TO service_role;
GRANT SELECT (user_id, email, text, phone, phone_checked_at) ON public.member_alert_channels TO authenticated;
ALTER TABLE public.member_alert_channels ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Own" ON public.member_alert_channels;
CREATE POLICY "Own" ON public.member_alert_channels FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

-- One code at a time for each number. Only the server can see this table, and it keeps a scrambled copy of the code.
CREATE TABLE IF NOT EXISTS public.member_phone_codes (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, phone text NOT NULL, code_hash text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(), tries integer NOT NULL DEFAULT 0, sent_today integer NOT NULL DEFAULT 1, day date NOT NULL DEFAULT current_date
);
REVOKE ALL ON public.member_phone_codes FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.member_phone_codes TO service_role;
ALTER TABLE public.member_phone_codes ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.set_alert_channel(_channel text, _on boolean, _wording text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid();
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Please sign in again.'; END IF;
  IF _channel NOT IN ('email','text') THEN RAISE EXCEPTION 'Choose email or text.'; END IF;
  INSERT INTO public.member_alert_channels (user_id) VALUES (me) ON CONFLICT DO NOTHING;
  IF _channel = 'email' THEN
    UPDATE public.member_alert_channels c SET email = _on, email_agreed_at = CASE WHEN _on THEN now() ELSE c.email_agreed_at END, agreed_wording = CASE WHEN _on THEN left(_wording, 400) ELSE c.agreed_wording END, updated_at = now() WHERE user_id = me;
  ELSE
    IF _on AND NOT EXISTS (SELECT 1 FROM public.member_alert_channels WHERE user_id = me AND phone_checked_at IS NOT NULL) THEN RAISE EXCEPTION 'Confirm your phone number first.'; END IF;
    UPDATE public.member_alert_channels c SET text = _on, text_agreed_at = CASE WHEN _on THEN now() ELSE c.text_agreed_at END, agreed_wording = CASE WHEN _on THEN left(_wording, 400) ELSE c.agreed_wording END, updated_at = now() WHERE user_id = me;
  END IF;
END $$;

-- Stricter than member_wording_problem, which it includes. Matches _shared/marketAlerts/wording.ts.
CREATE OR REPLACE FUNCTION public.alert_wording_problem(_text text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN t ~ '(^|[.!?:;\n]\s*)(strong |time to |now )?(buy|sell|hold|short|accumulate)\y(?!-)' THEN 'It tells people to buy, sell or hold.'
    WHEN t ~ '\y(buy|sell|short|accumulate)\s+(now|today|it|this|these|at|before|below|above|under|the dip|more|some|signal)\y' THEN 'It tells people to buy, sell or hold.'
    WHEN t ~ '\y(good|great|best|right|perfect|ideal|attractive)\s+(time|moment|price|place|level|entry)\y' THEN 'It tells people to buy, sell or hold.'
    WHEN t ~ '\y(you|we|investors|traders|members|clients|everyone|holders)\s+(\w+\s+){0,3}(should|must|recommend|advise|need to|ought to|may want to|might want to)\y' THEN 'It reads as advice on what to do.'
    WHEN t ~ '\y(we|i)\s+(would|are|am)\s+(buying|selling|buy|sell)\y' THEN 'It reads as advice on what to do.'
    WHEN t ~ '\y(consider|worth|think about|look at)\s+(buying|selling|adding|trimming|taking|getting|entering|exiting)\y' THEN 'It reads as advice on what to do.'
    WHEN t ~ '\y(price target|target price|take[ -]?profit|stop[ -]?loss|(entry|exit|buy|sell) (price|point|zone|level|signal))\y' THEN 'It gives a price target or a trading level.'
    WHEN t ~ '\y(will|going to|set to|bound to|certain to|sure to|about to|poised to|likely to|expected to|could soon|should)\s+(\w+\s+){0,2}(rise|climb|soar|rally|surge|jump|double|triple|moon|explode|recover|rebound|bounce|fall|drop|crash|collapse|outperform|hit|reach|break|continue)\y' THEN 'It predicts a price.'
    WHEN t ~ '\y(bullish|bearish|breakout|undervalued|overvalued|oversold|overbought|cheap|bargain|upside|downside|opportunity|opportunities|momentum|conviction|confidence level|don''?t miss|act fast|last chance|hurry|before it''?s too late)\y' THEN 'It uses trading-tip or sales language.'
    WHEN t ~ '\y(guaranteed?|risk[ -]?free|can''?t lose|cannot lose|easy money|no risk|sure thing|safe investment)\y' THEN 'It promises a result or says there is no risk.'
    WHEN t ~ '\y(because of|due to|caused by|driven by|triggered by|thanks to|as a result of|sparked by)\y' THEN 'It states a cause. Say what happened at the same time, and that the cause isn''t known.'
    ELSE public.member_wording_problem(_text)
  END FROM (SELECT lower(replace(replace(coalesce(_text, ''), '’', ''''), '‘', '''')) AS t) x
$$;

-- Approve and send, or with _dry only check. With _test it goes to the administrator alone and the alert stays waiting.
CREATE OR REPLACE FUNCTION public.approve_market_alert(_id uuid, _holding text, _notify boolean DEFAULT true, _test boolean DEFAULT false, _dry boolean DEFAULT true) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); a public.market_alerts; x jsonb; ids uuid[]; n integer; problem text; key uuid; own text;
BEGIN
  IF NOT coalesce(public.is_admin(me), false) THEN RAISE EXCEPTION 'Admins only'; END IF;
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
  SELECT array_agg(u.id) INTO ids FROM auth.users u WHERE u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until < now())
    AND CASE WHEN _test THEN u.id = me ELSE NOT public.is_admin(u.id) AND public.has_research_access(u.id) END;
  n := coalesce(cardinality(ids), 0);
  IF n = 0 THEN RAISE EXCEPTION 'Nobody has a paid membership yet, so there is no one to send it to.'; END IF;
  IF _dry THEN RETURN jsonb_build_object('title', x->>'title', 'people', n,
    'email', (SELECT count(*) FROM public.member_alert_channels c WHERE c.user_id = ANY (ids) AND c.email), 'text', (SELECT count(*) FROM public.member_alert_channels c WHERE c.user_id = ANY (ids) AND c.text)); END IF;

  key := gen_random_uuid();
  own := CASE _holding WHEN 'held' THEN 'Stanford Berkswell or its owner holds ' ELSE 'Neither Stanford Berkswell nor its owner holds ' END || (a.study->'coin'->>'name') || '.';
  INSERT INTO public.member_sends (id, created_by, kind, title, body, asset, evidence, audience, notify, alert, holding)
  VALUES (key, me, 'signal', left(x->>'title', 140), left(x->'happened'->>'text', 1500), (a.study->'coin') || jsonb_build_object('usd', a.study->'usd', 'gbp', a.study->'gbp', 'at', a.study->'at'),
    (SELECT jsonb_agg(jsonb_build_object('text', left(s->>'text', 400), 'url', s->>'url')) FROM jsonb_array_elements(x->'sources') s), CASE WHEN _test THEN 'people' ELSE 'members' END, coalesce(_notify, true), x, own);
  INSERT INTO public.member_send_recipients (send_id, user_id) SELECT key, unnest(ids);
  IF NOT _test THEN UPDATE public.market_alerts SET status = 'approved', holding = _holding, decided_by = me, decided_at = now(), send_id = key WHERE id = _id; END IF;
  RETURN jsonb_build_object('id', key, 'title', x->>'title', 'people', n);
END $$;

CREATE OR REPLACE FUNCTION public.decline_market_alert(_id uuid, _reason text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT coalesce(public.is_admin(auth.uid()), false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  UPDATE public.market_alerts SET status = 'declined', stage = 'done', note = coalesce(nullif(left(trim(_reason), 500), ''), note), decided_by = auth.uid(), decided_at = now() WHERE id = _id AND status IN ('working','ready','held');
  IF NOT FOUND THEN RAISE EXCEPTION 'That alert has already been decided.'; END IF;
END $$;

-- Takes the next people for one way of sending, so nobody is emailed or texted twice. Paid access and consent are checked at that moment.
CREATE OR REPLACE FUNCTION public.claim_alert_recipients(_send uuid, _way text, _limit integer) RETURNS TABLE (user_id uuid, address text, stop_token uuid, quiet_from time, quiet_to time, timezone text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  IF _way NOT IN ('email','text') THEN RAISE EXCEPTION 'Choose email or text.'; END IF;
  RETURN QUERY
  WITH next AS (
    SELECT r.user_id FROM public.member_send_recipients r JOIN public.member_sends s ON s.id = r.send_id JOIN public.member_alert_channels c ON c.user_id = r.user_id
    WHERE r.send_id = _send AND s.alert IS NOT NULL AND s.recalled_at IS NULL AND public.has_research_access(r.user_id)
      AND CASE _way WHEN 'email' THEN r.email IS NULL AND c.email ELSE r.text IS NULL AND c.text AND c.phone_checked_at IS NOT NULL END
    ORDER BY r.user_id LIMIT least(greatest(_limit, 1), 100) FOR UPDATE OF r SKIP LOCKED
  ), took AS (
    UPDATE public.member_send_recipients r SET email = CASE WHEN _way = 'email' THEN 'sending' ELSE r.email END, text = CASE WHEN _way = 'text' THEN 'sending' ELSE r.text END
    FROM next WHERE r.send_id = _send AND r.user_id = next.user_id RETURNING r.user_id
  )
  SELECT t.user_id, CASE _way WHEN 'email' THEN u.email::text ELSE c.phone END, c.stop_token, p.quiet_from::time, p.quiet_to::time, p.timezone::text
  FROM took t JOIN auth.users u ON u.id = t.user_id JOIN public.member_alert_channels c ON c.user_id = t.user_id LEFT JOIN public.crypto_alert_preferences p ON p.user_id = t.user_id ORDER BY 1;
END $$;

DO $t$ BEGIN
  IF to_regprocedure('public.write_admin_audit()') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS admin_audit_trg ON public.market_alerts;
    CREATE TRIGGER admin_audit_trg AFTER UPDATE OF decided_at ON public.market_alerts FOR EACH ROW EXECUTE FUNCTION public.write_admin_audit();
  END IF;
END $t$;

REVOKE ALL ON FUNCTION public.market_alert_touched(), public.set_alert_channel(text, boolean, text), public.alert_wording_problem(text), public.approve_market_alert(uuid, text, boolean, boolean, boolean), public.decline_market_alert(uuid, text), public.claim_alert_recipients(uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_alert_channel(text, boolean, text), public.approve_market_alert(uuid, text, boolean, boolean, boolean), public.decline_market_alert(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.alert_wording_problem(text), public.claim_alert_recipients(uuid, text, integer) TO service_role;
