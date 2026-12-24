-- The opportunity desk: researched opportunities waiting for the administrator, and dated checks on the ones being followed.
-- The research is fixed once written: later events are added beside it, so results are always measured against what was
-- believed at the time. Admins only. Nothing here is public, scheduled or automatic. Safe to run twice.
CREATE TABLE IF NOT EXISTS public.opportunity_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_type text NOT NULL CHECK (asset_type IN ('stock', 'crypto', 'tangible')),
  name text NOT NULL,
  code text NOT NULL,
  category text NOT NULL,
  market text,
  score integer NOT NULL CHECK (score BETWEEN 0 AND 100),
  tier text NOT NULL CHECK (tier IN ('A', 'B', 'C', 'D')),
  confidence text NOT NULL CHECK (confidence IN ('High', 'Medium', 'Low')),
  horizon_months integer NOT NULL DEFAULT 12,
  price numeric,
  price_currency text,
  benchmark_code text,
  benchmark_price numeric,
  research jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved', 'rejected', 'more_research', 'watchlist', 'superseded')),
  decision_note text,
  decided_by uuid,
  decided_at timestamptz,
  price_at_decision numeric,
  benchmark_at_decision numeric,
  packaged_at timestamptz,
  deal_id uuid,
  supersedes uuid REFERENCES public.opportunity_candidates(id),
  conversation_id uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS opportunity_candidates_status_idx ON public.opportunity_candidates (status, score DESC);
CREATE INDEX IF NOT EXISTS opportunity_candidates_code_idx ON public.opportunity_candidates (asset_type, code);

CREATE TABLE IF NOT EXISTS public.opportunity_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id uuid NOT NULL REFERENCES public.opportunity_candidates(id),
  flag text NOT NULL CHECK (flag IN ('thesis_strengthened', 'thesis_weakened', 'thesis_invalidated', 'new_catalyst', 'new_risk', 'no_change')),
  note text NOT NULL,
  price numeric,
  benchmark_price numeric,
  source_url text,
  made_by text NOT NULL DEFAULT 'agent' CHECK (made_by IN ('agent', 'price_check')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS opportunity_reviews_idx ON public.opportunity_reviews (opportunity_id, created_at DESC);

REVOKE ALL ON public.opportunity_candidates FROM anon, authenticated;
REVOKE ALL ON public.opportunity_reviews FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.opportunity_candidates TO authenticated;
GRANT SELECT, INSERT ON public.opportunity_reviews TO authenticated;
GRANT ALL ON public.opportunity_candidates TO service_role;
GRANT ALL ON public.opportunity_reviews TO service_role;
ALTER TABLE public.opportunity_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunity_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read candidates" ON public.opportunity_candidates;
CREATE POLICY "Admins read candidates" ON public.opportunity_candidates FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins add candidates" ON public.opportunity_candidates;
CREATE POLICY "Admins add candidates" ON public.opportunity_candidates FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins decide candidates" ON public.opportunity_candidates;
CREATE POLICY "Admins decide candidates" ON public.opportunity_candidates FOR UPDATE TO authenticated USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins read reviews" ON public.opportunity_reviews;
CREATE POLICY "Admins read reviews" ON public.opportunity_reviews FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Admins add reviews" ON public.opportunity_reviews;
CREATE POLICY "Admins add reviews" ON public.opportunity_reviews FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_admin(auth.uid())));

CREATE OR REPLACE FUNCTION public.guard_opportunity_candidate() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $guard$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status NOT IN ('pending_review', 'rejected') OR (NEW.tier = 'D' AND NEW.status <> 'rejected') THEN
      RAISE EXCEPTION 'A new opportunity waits for the administrator';
    END IF;
    RETURN NEW;
  END IF;
  IF (NEW.id, NEW.asset_type, NEW.name, NEW.code, NEW.category, NEW.market, NEW.score, NEW.tier, NEW.confidence, NEW.horizon_months, NEW.price, NEW.price_currency, NEW.benchmark_code, NEW.benchmark_price, NEW.research, NEW.supersedes, NEW.created_by, NEW.created_at)
    IS DISTINCT FROM (OLD.id, OLD.asset_type, OLD.name, OLD.code, OLD.category, OLD.market, OLD.score, OLD.tier, OLD.confidence, OLD.horizon_months, OLD.price, OLD.price_currency, OLD.benchmark_code, OLD.benchmark_price, OLD.research, OLD.supersedes, OLD.created_by, OLD.created_at) THEN
    RAISE EXCEPTION 'The original research cannot be changed. Record a review or a new study instead';
  END IF;
  IF NEW.status = 'approved' AND OLD.tier = 'D' THEN
    RAISE EXCEPTION 'A rejected opportunity cannot be approved without new research';
  END IF;
  RETURN NEW;
END $guard$;
DROP TRIGGER IF EXISTS guard_opportunity_candidate ON public.opportunity_candidates;
CREATE TRIGGER guard_opportunity_candidate BEFORE INSERT OR UPDATE ON public.opportunity_candidates FOR EACH ROW EXECUTE FUNCTION public.guard_opportunity_candidate();

DO $check$ BEGIN
  IF to_regclass('public.opportunity_candidates') IS NULL OR to_regclass('public.opportunity_reviews') IS NULL THEN RAISE EXCEPTION 'The opportunity desk tables were not created'; END IF;
END $check$;
