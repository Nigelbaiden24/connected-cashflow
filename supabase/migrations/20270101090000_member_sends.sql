-- Sending signals and reports to members' accounts (2026-12-29).
-- An administrator sends, from the admin or by confirming the agent's proposal. Nothing here sends on its own.
-- A signal states facts with their sources. Wording that tells people to buy, sell or expect a price is refused here,
-- so the admin screen and the agent can't get round it. A report sent to a member opens in full for that member.
-- Safe to run twice.

CREATE TABLE IF NOT EXISTS public.member_sends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(), created_by uuid,
  kind text NOT NULL CHECK (kind IN ('signal','report')),
  title text NOT NULL, body text NOT NULL DEFAULT '',
  asset jsonb,                                   -- signal: the coin and its price when sent
  report_id uuid REFERENCES public.generated_research_reports(id) ON DELETE CASCADE,
  evidence jsonb NOT NULL DEFAULT '[]',          -- [{text, url}]
  audience text NOT NULL CHECK (audience IN ('everyone','members','watchers','people')),
  notify boolean NOT NULL DEFAULT false, notified_at timestamptz,
  recalled_at timestamptz, recalled_by uuid, recalled_reason text,
  CHECK ((kind = 'report') = (report_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS member_sends_recent ON public.member_sends (created_at DESC);
CREATE TABLE IF NOT EXISTS public.member_send_recipients (
  send_id uuid NOT NULL REFERENCES public.member_sends(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  opened_at timestamptz, notification text,      -- sent, failed, or why it wasn't sent
  PRIMARY KEY (send_id, user_id)
);
CREATE INDEX IF NOT EXISTS member_send_recipients_user ON public.member_send_recipients (user_id);

REVOKE ALL ON public.member_sends FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.member_send_recipients FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.member_sends TO service_role;
GRANT ALL ON public.member_send_recipients TO service_role;
GRANT SELECT ON public.member_sends TO authenticated;
GRANT SELECT ON public.member_send_recipients TO authenticated;
ALTER TABLE public.member_sends ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_send_recipients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Own or admin" ON public.member_send_recipients;
CREATE POLICY "Own or admin" ON public.member_send_recipients FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Sent to me or admin" ON public.member_sends;
CREATE POLICY "Sent to me or admin" ON public.member_sends FOR SELECT TO authenticated
  USING ((SELECT public.is_admin(auth.uid())) OR (recalled_at IS NULL AND EXISTS (
    SELECT 1 FROM public.member_send_recipients r WHERE r.send_id = id AND r.user_id = (SELECT auth.uid()))));

-- What a message may not say. Returns the reason, or nothing when the wording is fine.
CREATE OR REPLACE FUNCTION public.member_wording_problem(_text text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN t ~ '(^|[.!?:;\n]\s*)(strong |time to |now )?(buy|sell|hold|short|accumulate)\M(?!-)' OR t ~ '\m(buy|sell|short|accumulate)\s+(now|today|it|this|these|at|before|below|above|under|on|the dip|more|some|signal)\M'
      OR t ~ '\m(good|great|best|right|perfect|ideal)\s+(time|moment|price|place)\s+to\s+(buy|sell|enter|exit|get)\M'
      THEN 'It tells people to buy, sell or hold.'
    WHEN t ~ '\m(you|we|investors|members|clients|everyone)\s+(\w+\s+){0,3}(should|must|recommend|advise|need to|ought to)\M' OR t ~ '\m(we|i)\s+(would|are|am)\s+(buying|selling|buy|sell)\M'
      THEN 'It reads as advice on what to do.'
    WHEN t ~ '\m(price target|target price|take[ -]?profit|stop[ -]?loss|entry (price|point|zone|level)|exit (price|point|zone|level))\M'
      THEN 'It gives a price target or a trading level.'
    WHEN t ~ '\m(will|going to|set to|bound to|certain to|sure to|about to|poised to)\s+(\w+\s+){0,2}(rise|climb|soar|rally|surge|jump|double|triple|moon|explode|recover|fall|drop|crash|collapse|outperform|hit|reach)\M'
      THEN 'It predicts a price as if it were known.'
    WHEN t ~ '\m(guaranteed?|risk[ -]?free|can''?t lose|cannot lose|easy money|no risk|sure thing)\M'
      THEN 'It promises a result or says there is no risk.'
  END FROM (SELECT lower(replace(coalesce(_text, ''), '’', '''')) AS t) x
$$;

-- Everyone who can be sent something, for the admin's picker and the agent.
CREATE OR REPLACE FUNCTION public.member_audience() RETURNS TABLE (user_id uuid, name text, email text, full_access boolean, is_admin boolean, device boolean, watching text[], signal_notifications boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  IF NOT coalesce(public.is_admin(auth.uid()), false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY SELECT u.id, (SELECT p.full_name FROM public.user_profiles p WHERE p.user_id = u.id LIMIT 1)::text, u.email::text, public.has_research_access(u.id), public.is_admin(u.id),
    EXISTS (SELECT 1 FROM public.user_push_devices d WHERE d.user_id = u.id AND d.push_enabled),
    ARRAY(SELECT w.asset_id FROM public.crypto_watchlist w WHERE w.user_id = u.id ORDER BY 1),
    EXISTS (SELECT 1 FROM public.crypto_alert_preferences a WHERE a.user_id = u.id AND a.push)
  FROM auth.users u WHERE u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until < now()) ORDER BY u.email;
END $$;

-- The one way to send. With _dry it checks everything and says who it would reach, and saves nothing.
CREATE OR REPLACE FUNCTION public.send_to_members(
  _key uuid, _kind text, _audience text, _people uuid[] DEFAULT NULL, _title text DEFAULT NULL, _body text DEFAULT NULL,
  _asset text DEFAULT NULL, _report uuid DEFAULT NULL, _evidence jsonb DEFAULT '[]', _notify boolean DEFAULT false, _dry boolean DEFAULT true
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  me uuid := auth.uid(); ids uuid[]; r record; e jsonb; problem text; coin jsonb; kept jsonb := '[]'; done record; n integer;
  t text := regexp_replace(trim(coalesce(_title, '')), '\s+', ' ', 'g'); b text := trim(coalesce(_body, ''));
BEGIN
  IF NOT coalesce(public.is_admin(me), false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  IF _key IS NULL THEN RAISE EXCEPTION 'This send has no reference. Reload and try again.'; END IF;
  -- The same send twice (a double click, a repeated confirmation) reaches people once.
  SELECT s.*, (SELECT count(*) FROM public.member_send_recipients x WHERE x.send_id = s.id) AS people INTO done FROM public.member_sends s WHERE s.id = _key;
  IF FOUND THEN RETURN jsonb_build_object('id', done.id, 'title', done.title, 'people', done.people, 'already_sent', true); END IF;

  IF _kind = 'report' THEN
    SELECT g.id, g.title, g.ticker, g.status, g.quality_score INTO r FROM public.generated_research_reports g WHERE g.id = _report;
    IF NOT FOUND THEN RAISE EXCEPTION 'That report doesn''t exist.'; END IF;
    IF r.status = 'archived' THEN RAISE EXCEPTION 'That report is archived.'; END IF;
    IF r.status <> 'promoted' AND coalesce(r.quality_score, 0) < 75 THEN RAISE EXCEPTION 'That report is a draft that scored %. A draft needs 75 or more out of 100 to be sent.', coalesce(r.quality_score::text, 'nothing yet'); END IF;
    t := r.title;
  ELSIF _kind = 'signal' THEN
    IF length(t) < 8 THEN RAISE EXCEPTION 'Give the signal a heading.'; END IF;
    IF length(b) < 40 THEN RAISE EXCEPTION 'Explain what has happened in at least a sentence or two.'; END IF;
    IF jsonb_typeof(coalesce(_evidence, '[]')) <> 'array' THEN RAISE EXCEPTION 'The evidence isn''t a list.'; END IF;
    FOR e IN SELECT * FROM jsonb_array_elements(coalesce(_evidence, '[]')) LOOP
      CONTINUE WHEN coalesce(trim(e->>'text'), '') = '' AND coalesce(trim(e->>'url'), '') = '';
      IF length(trim(coalesce(e->>'text', ''))) < 8 THEN RAISE EXCEPTION 'Each piece of evidence needs a sentence saying what it shows.'; END IF;
      IF coalesce(trim(e->>'url'), '') !~* '^https://[a-z0-9.-]+\.[a-z]{2,}([/?#]\S*)?$' THEN RAISE EXCEPTION 'Each piece of evidence needs its source as an https link.'; END IF;
      kept := kept || jsonb_build_object('text', left(trim(e->>'text'), 400), 'url', left(trim(e->>'url'), 600));
    END LOOP;
    IF jsonb_array_length(kept) NOT BETWEEN 1 AND 8 THEN RAISE EXCEPTION 'A signal needs between 1 and 8 pieces of evidence.'; END IF;
    IF coalesce(_asset, '') <> '' THEN
      -- The price is the platform's own reading, never typed in. An old reading is left out and not passed off as current.
      SELECT jsonb_build_object('id', a.id, 'symbol', a.symbol, 'name', a.name) || CASE WHEN l.source_at > now() - interval '1 hour' AND l.quality IN ('ok','single_source') THEN jsonb_build_object('usd', l.usd, 'gbp', l.gbp, 'at', l.source_at) ELSE '{}' END
        INTO coin FROM public.crypto_assets a LEFT JOIN public.crypto_latest l ON l.asset_id = a.id WHERE a.id = _asset;
      IF coin IS NULL OR coin->'usd' IS NULL THEN
        SELECT jsonb_build_object('id', c->>'id', 'symbol', c->>'symbol', 'name', c->>'name') || CASE WHEN k.fetched_at > now() - interval '1 hour' THEN jsonb_build_object('usd', c->'usd', 'gbp', c->'gbp', 'at', k.fetched_at) ELSE '{}' END
          INTO e FROM public.crypto_ticker k, jsonb_array_elements(k.coins) c WHERE c->>'id' = _asset;
        coin := coalesce(e, coin);
      END IF;
      IF coin IS NULL THEN RAISE EXCEPTION 'FlowPulse doesn''t follow that coin.'; END IF;
    END IF;
  ELSE RAISE EXCEPTION 'Choose a signal or a report.'; END IF;
  t := left(t, 140); b := left(b, 1500);

  -- A report's own title was judged when it was written; everything typed for this send is judged now.
  problem := CASE WHEN _kind = 'signal' THEN public.member_wording_problem(t) END;
  problem := coalesce(problem, public.member_wording_problem(b), (SELECT min(public.member_wording_problem(x->>'text')) FROM jsonb_array_elements(kept) x));
  IF problem IS NOT NULL THEN RAISE EXCEPTION '% State what happened and leave the decision to the reader.', problem; END IF;

  -- Administrators receive something only when picked by name, so a test can go to one.
  SELECT array_agg(u.id) INTO ids FROM auth.users u WHERE u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until < now()) AND CASE _audience
    WHEN 'people' THEN u.id = ANY (coalesce(_people, '{}'))
    WHEN 'everyone' THEN NOT public.is_admin(u.id)
    WHEN 'members' THEN NOT public.is_admin(u.id) AND public.has_research_access(u.id)
    WHEN 'watchers' THEN NOT public.is_admin(u.id) AND EXISTS (SELECT 1 FROM public.crypto_watchlist w WHERE w.user_id = u.id AND w.asset_id = _asset)
    ELSE false END;
  n := coalesce(cardinality(ids), 0);
  IF _audience NOT IN ('people','everyone','members','watchers') THEN RAISE EXCEPTION 'Choose who it goes to.'; END IF;
  IF _audience = 'watchers' AND coin IS NULL THEN RAISE EXCEPTION 'Choose a coin to send to the people watching it.'; END IF;
  IF n = 0 THEN RAISE EXCEPTION 'Nobody is in that group yet, so there is no one to send it to.'; END IF;
  IF _audience = 'people' AND n < (SELECT count(DISTINCT x) FROM unnest(_people) x) THEN RAISE EXCEPTION 'One of the people chosen no longer has an account.'; END IF;
  IF _dry THEN RETURN jsonb_build_object('title', t, 'people', n, 'asset', coin); END IF;

  INSERT INTO public.member_sends (id, created_by, kind, title, body, asset, report_id, evidence, audience, notify)
  VALUES (_key, me, _kind, t, b, coin, CASE WHEN _kind = 'report' THEN _report END, kept, _audience, coalesce(_notify, false));
  INSERT INTO public.member_send_recipients (send_id, user_id) SELECT _key, unnest(ids);
  RETURN jsonb_build_object('id', _key, 'title', t, 'people', n, 'asset', coin);
END $$;

CREATE OR REPLACE FUNCTION public.recall_member_send(_id uuid, _reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT coalesce(public.is_admin(auth.uid()), false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  IF coalesce(trim(_reason), '') = '' THEN RAISE EXCEPTION 'Please give a reason'; END IF;
  UPDATE public.member_sends SET recalled_at = now(), recalled_by = auth.uid(), recalled_reason = left(trim(_reason), 500) WHERE id = _id AND recalled_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'That was already taken back.'; END IF;
END $$;

-- The member's app says which ones they have opened.
CREATE OR REPLACE FUNCTION public.open_member_sends(_ids uuid[]) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.member_send_recipients SET opened_at = now() WHERE user_id = auth.uid() AND send_id = ANY (_ids[1:100]) AND opened_at IS NULL $$;

-- Every send and every one taken back goes in the audit log.
DO $t$ BEGIN
  IF to_regprocedure('public.write_admin_audit()') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS admin_audit_trg ON public.member_sends;
    CREATE TRIGGER admin_audit_trg AFTER INSERT OR UPDATE OF recalled_at ON public.member_sends FOR EACH ROW EXECUTE FUNCTION public.write_admin_audit();
  END IF;
END $t$;

REVOKE ALL ON FUNCTION public.member_wording_problem(text), public.member_audience(), public.send_to_members(uuid, text, text, uuid[], text, text, text, uuid, jsonb, boolean, boolean), public.recall_member_send(uuid, text), public.open_member_sends(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.member_audience(), public.send_to_members(uuid, text, text, uuid[], text, text, text, uuid, jsonb, boolean, boolean), public.recall_member_send(uuid, text), public.open_member_sends(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.member_wording_problem(text) TO service_role;
