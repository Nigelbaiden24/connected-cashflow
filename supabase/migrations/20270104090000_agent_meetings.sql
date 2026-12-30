-- Live meetings with the two AI members of staff, and an optional reminder for a regular one (2026-12-30).
-- The reminder is stored switched OFF. It only tells the person it is time: no meeting starts and no AI is used until they join.
-- Safe to run twice.
CREATE TABLE IF NOT EXISTS public.agent_meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, created_at timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL DEFAULT 'now' CHECK (kind IN ('now','morning','clients')), brief jsonb NOT NULL DEFAULT '{}', turns jsonb NOT NULL DEFAULT '[]', minutes jsonb,
  started_at timestamptz, ended_at timestamptz
);
CREATE INDEX IF NOT EXISTS agent_meetings_recent ON public.agent_meetings (user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS public.agent_meeting_times (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, enabled boolean NOT NULL DEFAULT false,
  days integer[] NOT NULL DEFAULT '{1,2,3,4,5}' CHECK (days <@ '{1,2,3,4,5,6,7}'::integer[] AND cardinality(days) BETWEEN 1 AND 7), -- 1 is Monday
  at_time time NOT NULL DEFAULT '08:30', kind text NOT NULL DEFAULT 'morning' CHECK (kind IN ('now','morning','clients')), reminded_on date, updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.agent_meetings, public.agent_meeting_times FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.agent_meetings, public.agent_meeting_times TO service_role;
GRANT SELECT, DELETE ON public.agent_meetings TO authenticated;
GRANT SELECT ON public.agent_meeting_times TO authenticated;
ALTER TABLE public.agent_meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_meeting_times ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Own meetings" ON public.agent_meetings;
CREATE POLICY "Own meetings" ON public.agent_meetings FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) AND (SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Delete own meetings" ON public.agent_meetings;
CREATE POLICY "Delete own meetings" ON public.agent_meetings FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()) AND (SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Own meeting time" ON public.agent_meeting_times;
CREATE POLICY "Own meeting time" ON public.agent_meeting_times FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) AND (SELECT public.is_admin(auth.uid())));

-- Saves the regular meeting. The timer exists only while somebody has one switched on.
CREATE OR REPLACE FUNCTION public.set_agent_meeting_time(_on boolean, _days integer[], _at time, _kind text DEFAULT 'morning') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); here timestamp := now() AT TIME ZONE 'Europe/London'; any_on boolean;
  cmd text := $c$select net.http_post(url := 'https://wlsmdcdfyudtvbnbqfmn.supabase.co/functions/v1/notify-event?do=alerts', headers := jsonb_build_object('Content-Type','application/json','x-engine-key',(select key from public.crypto_engine_key limit 1)), body := '{"action":"meeting_reminder"}'::jsonb) where exists (select 1 from public.agent_meetings_due())$c$;
BEGIN
  IF NOT coalesce(public.is_admin(me), false) THEN RAISE EXCEPTION 'Admins only'; END IF;
  -- A time already gone today isn't reminded until the next day.
  INSERT INTO public.agent_meeting_times AS t (user_id, enabled, days, at_time, kind, reminded_on) VALUES (me, coalesce(_on, false), _days, _at, _kind, CASE WHEN here::time > _at THEN here::date END)
  ON CONFLICT (user_id) DO UPDATE SET enabled = EXCLUDED.enabled, days = EXCLUDED.days, at_time = EXCLUDED.at_time, kind = EXCLUDED.kind, reminded_on = EXCLUDED.reminded_on, updated_at = now();
  SELECT EXISTS (SELECT 1 FROM public.agent_meeting_times WHERE enabled) INTO any_on;
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'agent-meeting-reminder';
  IF any_on THEN PERFORM cron.schedule('agent-meeting-reminder', '*/5 * * * *', cmd); END IF;
  IF to_regclass('public.automation_jobs') IS NOT NULL THEN
    INSERT INTO public.automation_jobs (jobname, schedule, command, label, description, uses_ai, enabled, updated_by)
    VALUES ('agent-meeting-reminder', '*/5 * * * *', cmd, 'Meeting reminder', 'Sends the administrator a phone notification when their regular meeting with Marcus and Amara is due.', false, any_on, me)
    ON CONFLICT (jobname) DO UPDATE SET schedule = EXCLUDED.schedule, command = EXCLUDED.command, enabled = EXCLUDED.enabled, updated_at = now(), updated_by = EXCLUDED.updated_by;
  END IF;
END $$;

-- Whose meeting starts in the next five minutes, or started in the last fifteen, and hasn't been mentioned today.
CREATE OR REPLACE FUNCTION public.agent_meetings_due() RETURNS SETOF public.agent_meeting_times LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.* FROM public.agent_meeting_times t, (SELECT now() AT TIME ZONE 'Europe/London' AS n) h
  WHERE t.enabled AND public.is_admin(t.user_id) AND extract(isodow FROM h.n)::integer = ANY (t.days) AND t.reminded_on IS DISTINCT FROM h.n::date
    AND h.n >= h.n::date + t.at_time - interval '5 minutes' AND h.n < h.n::date + t.at_time + interval '15 minutes' $$;
-- Takes them, so that each is reminded once.
CREATE OR REPLACE FUNCTION public.agent_meetings_claim() RETURNS SETOF public.agent_meeting_times LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.agent_meeting_times t SET reminded_on = (now() AT TIME ZONE 'Europe/London')::date FROM public.agent_meetings_due() d WHERE d.user_id = t.user_id AND t.reminded_on IS NOT DISTINCT FROM d.reminded_on RETURNING t.* $$;

REVOKE ALL ON FUNCTION public.set_agent_meeting_time(boolean, integer[], time, text), public.agent_meetings_due(), public.agent_meetings_claim() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_agent_meeting_time(boolean, integer[], time, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.agent_meetings_due(), public.agent_meetings_claim() TO service_role;
NOTIFY pgrst, 'reload schema';
