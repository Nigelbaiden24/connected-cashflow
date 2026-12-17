-- The FlowPulse Agent and the scraper share one desk: saved conversations, the agent's verdict on each scraped deal, and
-- the documents it writes. Run after 20261218090000_deal_dossiers.sql. Safe to run twice. Nothing here runs on its own.

CREATE TABLE IF NOT EXISTS public.agent_conversations (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL DEFAULT auth.uid(),
  title      text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  mode       text NOT NULL DEFAULT 'investment' CHECK (mode IN ('investment','operations')),
  status     text NOT NULL DEFAULT 'idle' CHECK (status IN ('idle','working')),
  messages   jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(messages) = 'array'),
  progress   jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_conversations_user_idx ON public.agent_conversations (user_id, updated_at DESC);
ALTER TABLE public.agent_conversations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agent_conversations FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agent_conversations TO authenticated;
GRANT ALL ON public.agent_conversations TO service_role;
DROP POLICY IF EXISTS "Admins keep their own agent conversations" ON public.agent_conversations;
CREATE POLICY "Admins keep their own agent conversations" ON public.agent_conversations FOR ALL TO authenticated
  USING (user_id = auth.uid() AND (SELECT public.is_admin(auth.uid())))
  WITH CHECK (user_id = auth.uid() AND (SELECT public.is_admin(auth.uid())));

-- The agent's verdict sits on the scraped deal itself, so the queue and the agent always show the same thing.
ALTER TABLE public.pipeline_pending_items ADD COLUMN IF NOT EXISTS assessment jsonb;

CREATE TABLE IF NOT EXISTS public.agent_documents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL DEFAULT auth.uid(),
  conversation_id uuid REFERENCES public.agent_conversations(id) ON DELETE SET NULL,
  kind            text NOT NULL,
  title           text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  files           jsonb NOT NULL DEFAULT '[]'::jsonb,
  sources         integer NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_documents_created_idx ON public.agent_documents (created_at DESC);
ALTER TABLE public.agent_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agent_documents FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.agent_documents TO authenticated;
GRANT ALL ON public.agent_documents TO service_role;
DROP POLICY IF EXISTS "Admins manage agent documents" ON public.agent_documents;
CREATE POLICY "Admins manage agent documents" ON public.agent_documents FOR ALL TO authenticated
  USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));

-- Same private bucket as the deal folders. Only admins can read these: no investor rule covers agent/.
DROP POLICY IF EXISTS "Admins add agent documents" ON storage.objects;
CREATE POLICY "Admins add agent documents" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'deal-packages' AND name LIKE 'agent/%' AND (SELECT public.is_admin(auth.uid())));
