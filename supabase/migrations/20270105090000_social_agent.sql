-- The social media agent (2026-12-30): drafts, approvals, comments, and automatic switches that are all stored OFF.
-- Nothing is published without an administrator approving that exact text and those exact pictures. Safe to run twice.
CREATE TABLE IF NOT EXISTS public.social_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id), brand jsonb NOT NULL DEFAULT '{}', ideas jsonb NOT NULL DEFAULT '[]', chat jsonb NOT NULL DEFAULT '[]',
  auto_post boolean NOT NULL DEFAULT false, auto_draft boolean NOT NULL DEFAULT false, auto_comments boolean NOT NULL DEFAULT false,
  draft_days integer[] NOT NULL DEFAULT '{1,3,5}' CHECK (draft_days <@ '{1,2,3,4,5,6,7}'::integer[]), draft_channels text[] NOT NULL DEFAULT '{linkedin}',
  drafted_on date, comments_at timestamptz, switched_by uuid, updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.social_settings (id) VALUES (true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS public.social_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  channel text NOT NULL CHECK (channel IN ('linkedin','facebook','instagram','x','tiktok','youtube')), format text NOT NULL DEFAULT 'post', kind text NOT NULL DEFAULT 'education',
  title text NOT NULL, body text NOT NULL, cards jsonb NOT NULL DEFAULT '[]', images text[] NOT NULL DEFAULT '{}', alt_text text, notes jsonb NOT NULL DEFAULT '{}', sources jsonb NOT NULL DEFAULT '[]',
  problems text[] NOT NULL DEFAULT '{}', warnings text[] NOT NULL DEFAULT '{}', is_offer boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','posting','posted','failed','declined')),
  post_at timestamptz, approved_by uuid, approved_at timestamptz, approved_mark text, cleared_by text, started_at timestamptz, posted_at timestamptz, external_id text, external_url text, error text, results jsonb
);
CREATE INDEX IF NOT EXISTS social_posts_recent ON public.social_posts (status, created_at DESC);
CREATE TABLE IF NOT EXISTS public.social_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(), channel text NOT NULL, post_id uuid REFERENCES public.social_posts(id) ON DELETE SET NULL,
  external_id text, thread jsonb NOT NULL DEFAULT '{}', author text, body text NOT NULL, said_at timestamptz, kind text, advice text, reply text, problems text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','drafted','approved','sending','sent','ignored','failed')), approved_by uuid, approved_at timestamptz, approved_mark text, sent_at timestamptz, error text,
  UNIQUE (channel, external_id)
);
REVOKE ALL ON public.social_settings, public.social_posts, public.social_comments FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.social_settings, public.social_posts, public.social_comments TO service_role;
GRANT SELECT ON public.social_settings, public.social_posts, public.social_comments TO authenticated;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['social_settings','social_posts','social_comments'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t); EXECUTE format('DROP POLICY IF EXISTS "Admins read" ON public.%I', t);
  EXECUTE format('CREATE POLICY "Admins read" ON public.%I FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())))', t); END LOOP; END $$;

-- A fingerprint of exactly what was approved. A later change of words or pictures no longer matches, so it can't go out.
CREATE OR REPLACE FUNCTION public.social_mark(_p public.social_posts) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT md5(jsonb_build_array(_p.channel, _p.body, _p.cards, _p.images, _p.alt_text)::text) $$;

CREATE OR REPLACE FUNCTION public.social_approve(_id uuid, _at timestamptz DEFAULT NULL, _checked boolean DEFAULT false, _cleared_by text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.social_posts;
BEGIN
  IF NOT coalesce(public.is_admin(auth.uid()), false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO p FROM public.social_posts WHERE id = _id FOR UPDATE;
  IF p.id IS NULL THEN RAISE EXCEPTION 'That post no longer exists.'; END IF;
  IF p.status NOT IN ('draft','approved') THEN RAISE EXCEPTION 'That post is %, so it can''t be approved.', p.status; END IF;
  IF cardinality(p.problems) > 0 THEN RAISE EXCEPTION 'Fix this first: %', p.problems[1]; END IF;
  IF cardinality(p.warnings) > 0 AND NOT coalesce(_checked, false) THEN RAISE EXCEPTION 'Tick that you have checked the points listed.'; END IF;
  IF p.is_offer AND length(trim(coalesce(_cleared_by, ''))) < 3 THEN RAISE EXCEPTION 'This post promotes a crypto service. Name the solicitor or authorised firm that cleared it.'; END IF;
  IF _at IS NOT NULL AND _at < now() - interval '2 minutes' THEN RAISE EXCEPTION 'Choose a time that hasn''t passed.'; END IF;
  UPDATE public.social_posts SET status = 'approved', post_at = _at, approved_by = auth.uid(), approved_at = now(), approved_mark = public.social_mark(p), cleared_by = nullif(trim(_cleared_by), ''), error = NULL, updated_at = now() WHERE id = _id;
END $$;

-- Takes one approved post to publish: a named one the owner pressed, or the next one due while automatic posting is on.
CREATE OR REPLACE FUNCTION public.social_claim(_id uuid DEFAULT NULL) RETURNS SETOF public.social_posts LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.social_posts SET status = 'posting', started_at = now(), updated_at = now() WHERE id = (
    SELECT p.id FROM public.social_posts p WHERE p.status = 'approved' AND p.approved_by IS NOT NULL AND public.is_admin(p.approved_by) AND p.approved_mark = public.social_mark(p) AND cardinality(p.problems) = 0
      AND CASE WHEN _id IS NOT NULL THEN p.id = _id
        ELSE p.post_at <= now() AND p.post_at > now() - interval '6 hours' AND p.channel IN ('linkedin','facebook','instagram','x') AND (SELECT s.auto_post FROM public.social_settings s) END
    ORDER BY p.post_at LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING * $$;

CREATE OR REPLACE FUNCTION public.social_approve_reply(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.social_comments;
BEGIN
  IF NOT coalesce(public.is_admin(auth.uid()), false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO c FROM public.social_comments WHERE id = _id FOR UPDATE;
  IF c.id IS NULL OR c.status NOT IN ('drafted','approved','failed') OR coalesce(trim(c.reply), '') = '' THEN RAISE EXCEPTION 'There is no reply waiting.'; END IF;
  IF cardinality(c.problems) > 0 THEN RAISE EXCEPTION 'Fix this first: %', c.problems[1]; END IF;
  UPDATE public.social_comments SET status = 'approved', approved_by = auth.uid(), approved_at = now(), approved_mark = md5(reply), error = NULL WHERE id = _id;
END $$;
CREATE OR REPLACE FUNCTION public.social_claim_reply(_id uuid) RETURNS SETOF public.social_comments LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.social_comments SET status = 'sending' WHERE id = _id AND status = 'approved' AND approved_mark = md5(reply) AND public.is_admin(approved_by) RETURNING * $$;

-- The three switches. The timer exists only while at least one is on.
CREATE OR REPLACE FUNCTION public.set_social_automatic(_post boolean, _draft boolean, _comments boolean, _days integer[], _channels text[]) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE any_on boolean := _post OR _draft OR _comments;
  cmd text := $c$select net.http_post(url := 'https://wlsmdcdfyudtvbnbqfmn.supabase.co/functions/v1/text-to-speech?do=social', headers := jsonb_build_object('Content-Type','application/json','x-engine-key',(select key from public.crypto_engine_key limit 1)), body := '{"action":"tick"}'::jsonb, timeout_milliseconds := 50000)$c$;
BEGIN
  IF NOT coalesce(public.is_admin(auth.uid()), false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  IF any_on IS NULL THEN RAISE EXCEPTION 'Say whether each part is on or off.'; END IF;
  IF NOT coalesce(_channels <@ ARRAY['linkedin','facebook','instagram','x','tiktok','youtube'], false) OR (_draft AND (coalesce(cardinality(_channels), 0) = 0 OR coalesce(cardinality(_days), 0) = 0)) THEN RAISE EXCEPTION 'Choose the days and channels to draft for.'; END IF;
  UPDATE public.social_settings SET auto_post = _post, auto_draft = _draft, auto_comments = _comments, draft_days = coalesce(_days, draft_days), draft_channels = _channels, switched_by = auth.uid(), updated_at = now() WHERE id;
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'social-agent';
  IF any_on THEN PERFORM cron.schedule('social-agent', '*/10 * * * *', cmd); END IF;
  IF to_regclass('public.automation_jobs') IS NOT NULL THEN
    INSERT INTO public.automation_jobs (jobname, schedule, command, label, description, uses_ai, enabled, updated_by)
    VALUES ('social-agent', '*/10 * * * *', cmd, 'Social media agent', 'Publishes approved posts at their time, and drafts posts and replies for approval, whichever are switched on.', true, any_on, auth.uid())
    ON CONFLICT (jobname) DO UPDATE SET schedule = EXCLUDED.schedule, command = EXCLUDED.command, enabled = EXCLUDED.enabled, updated_at = now(), updated_by = EXCLUDED.updated_by;
  END IF;
END $$;

-- What is due now: at most one drafting session a day (from 7am, London) and one look at comments an hour.
CREATE OR REPLACE FUNCTION public.social_due() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.social_settings; h timestamp := now() AT TIME ZONE 'Europe/London'; d boolean; c boolean;
BEGIN
  SELECT * INTO s FROM public.social_settings WHERE id FOR UPDATE;
  d := s.auto_draft AND h::time >= '07:00' AND extract(isodow FROM h)::integer = ANY (s.draft_days) AND s.drafted_on IS DISTINCT FROM h::date;
  c := s.auto_comments AND (s.comments_at IS NULL OR s.comments_at < now() - interval '55 minutes');
  UPDATE public.social_settings SET drafted_on = CASE WHEN d THEN h::date ELSE drafted_on END, comments_at = CASE WHEN c THEN now() ELSE comments_at END WHERE id;
  RETURN jsonb_build_object('post', s.auto_post, 'draft', d, 'comments', c, 'channels', s.draft_channels);
END $$;

REVOKE ALL ON FUNCTION public.social_mark(public.social_posts), public.social_approve(uuid, timestamptz, boolean, text), public.social_claim(uuid), public.social_approve_reply(uuid), public.social_claim_reply(uuid),
  public.set_social_automatic(boolean, boolean, boolean, integer[], text[]), public.social_due() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.social_approve(uuid, timestamptz, boolean, text), public.social_approve_reply(uuid), public.set_social_automatic(boolean, boolean, boolean, integer[], text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.social_mark(public.social_posts), public.social_claim(uuid), public.social_claim_reply(uuid), public.social_due() TO service_role;

-- Pictures for posts. The platforms collect them from a web address, so anyone with the address can see them; only administrators can add or remove them.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('social-media', 'social-media', true, 5242880, ARRAY['image/jpeg']) ON CONFLICT (id) DO NOTHING;
DROP POLICY IF EXISTS "Admins add social pictures" ON storage.objects;
CREATE POLICY "Admins add social pictures" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'social-media' AND (SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins remove social pictures" ON storage.objects;
CREATE POLICY "Admins remove social pictures" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'social-media' AND (SELECT public.is_admin(auth.uid())));
NOTIFY pgrst, 'reload schema';
