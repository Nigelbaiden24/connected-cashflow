-- What Marcus and Amara said about a coin when an administrator asked (2026-12-30). Kept so reading it again costs nothing.
-- Only the notify-event function writes here, and only when an administrator presses the button. No timer. Safe to run twice.
CREATE TABLE IF NOT EXISTS public.coin_opinions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(), created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  coin_id text NOT NULL CHECK (coin_id ~ '^[a-z0-9_.-]{1,100}$'), name text NOT NULL, price_gbp numeric,
  marcus jsonb NOT NULL, amara jsonb, sources jsonb NOT NULL DEFAULT '[]', missing jsonb NOT NULL DEFAULT '[]'
);
CREATE INDEX IF NOT EXISTS coin_opinions_recent ON public.coin_opinions (coin_id, created_at DESC);
REVOKE ALL ON public.coin_opinions FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.coin_opinions TO service_role;
GRANT SELECT ON public.coin_opinions TO authenticated;
ALTER TABLE public.coin_opinions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read coin opinions" ON public.coin_opinions;
CREATE POLICY "Admins read coin opinions" ON public.coin_opinions FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));
NOTIFY pgrst, 'reload schema';
