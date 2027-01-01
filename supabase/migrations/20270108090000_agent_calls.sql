-- The investment agent's private scorebook (2027-01-01): testable calls with odds, marked later against real prices, so its judgement
-- can be measured. For administrators only, never for clients. Only the admin-agent function writes here. No timer. Safe to run twice.
CREATE TABLE IF NOT EXISTS public.agent_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(), created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  coin_id text NOT NULL CHECK (coin_id ~ '^[a-z0-9-]{1,60}$'), name text NOT NULL,
  claim text NOT NULL CHECK (claim IN ('beats_bitcoin', 'lags_bitcoin', 'rises', 'falls')), days int NOT NULL CHECK (days IN (30, 90, 180)),
  probability int NOT NULL CHECK (probability BETWEEN 50 AND 95), reason text NOT NULL, signs text[] NOT NULL DEFAULT '{}',
  price_usd numeric NOT NULL CHECK (price_usd > 0), btc_usd numeric NOT NULL CHECK (btc_usd > 0), due_at timestamptz NOT NULL,
  happened boolean, score numeric, end_price_usd numeric, end_btc_usd numeric, marked_at timestamptz, note text
);
CREATE INDEX IF NOT EXISTS agent_calls_recent ON public.agent_calls (created_at DESC);
REVOKE ALL ON public.agent_calls FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.agent_calls TO service_role;
GRANT SELECT ON public.agent_calls TO authenticated;
ALTER TABLE public.agent_calls ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read agent calls" ON public.agent_calls;
CREATE POLICY "Admins read agent calls" ON public.agent_calls FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));
NOTIFY pgrst, 'reload schema';
