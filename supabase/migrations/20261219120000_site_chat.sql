-- The Stanford Berkswell website assistant: one row for each conversation, and one for everything that happens in it.
-- Only the sb-concierge function writes conversations. Only admins can read them. Visitors never read these tables directly.
CREATE TABLE IF NOT EXISTS public.site_chat_sessions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token          uuid NOT NULL DEFAULT gen_random_uuid(),
  status         text NOT NULL DEFAULT 'new' CHECK (status IN ('new','reviewing','contacted','closed')),
  side           text CHECK (side IN ('buying','selling','both')),
  asset_classes  text[] NOT NULL DEFAULT '{}',
  wants          text,
  budget         text,
  timescale      text,
  experience     text,
  summary        text,
  score          integer NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 100),
  visitor_name   text,
  visitor_email  text,
  visitor_phone  text,
  contact_consent_at timestamptz,
  message_count  integer NOT NULL DEFAULT 0,
  first_page     text,
  referrer       text,
  device         text,
  ip_hash        text,
  admin_notes    text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  last_at        timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.site_chat_messages (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id  uuid NOT NULL REFERENCES public.site_chat_sessions(id) ON DELETE CASCADE,
  role        text NOT NULL CHECK (role IN ('visitor','assistant','event')),
  content     text NOT NULL,
  page        text,
  meta        jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS site_chat_sessions_last_idx ON public.site_chat_sessions (last_at DESC);
CREATE INDEX IF NOT EXISTS site_chat_sessions_ip_idx ON public.site_chat_sessions (ip_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS site_chat_messages_session_idx ON public.site_chat_messages (session_id, id);
CREATE INDEX IF NOT EXISTS site_chat_messages_created_idx ON public.site_chat_messages (created_at DESC);

ALTER TABLE public.site_chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_chat_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_chat_sessions, public.site_chat_messages FROM anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.site_chat_sessions TO authenticated;
GRANT SELECT ON public.site_chat_messages TO authenticated;
GRANT ALL ON public.site_chat_sessions, public.site_chat_messages TO service_role;
DROP POLICY IF EXISTS "Admins read site chats" ON public.site_chat_sessions;
CREATE POLICY "Admins read site chats" ON public.site_chat_sessions FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins update site chats" ON public.site_chat_sessions;
CREATE POLICY "Admins update site chats" ON public.site_chat_sessions FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins delete site chats" ON public.site_chat_sessions;
CREATE POLICY "Admins delete site chats" ON public.site_chat_sessions FOR DELETE TO authenticated USING ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins read site chat messages" ON public.site_chat_messages;
CREATE POLICY "Admins read site chat messages" ON public.site_chat_messages FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));
