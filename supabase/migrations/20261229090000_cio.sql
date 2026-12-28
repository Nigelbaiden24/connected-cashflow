-- The CIO: its reviews of the investment agent's deals, and what those deals went on to make. Admins only. Nothing here is public,
-- timed or automatic. Reviews can't be changed or removed, so the record stays honest. Safe to run twice.
CREATE TABLE IF NOT EXISTS public.cio_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id uuid NOT NULL,  -- a row in pipeline_pending_items or opportunity_products
  title text NOT NULL,
  category text NOT NULL DEFAULT '',
  ruling text NOT NULL CHECK (ruling IN ('back', 'fix', 'decline')),
  confidence text NOT NULL CHECK (confidence IN ('High', 'Medium', 'Low')),
  review jsonb NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cio_reviews_deal_idx ON public.cio_reviews (deal_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.cio_outcomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id uuid NOT NULL UNIQUE,
  title text NOT NULL,
  category text NOT NULL DEFAULT '',
  ruling text NOT NULL CHECK (ruling IN ('back', 'fix', 'decline')),
  bought_gbp numeric NOT NULL CHECK (bought_gbp > 0),  -- everything paid
  sold_gbp numeric NOT NULL CHECK (sold_gbp >= 0),     -- everything received
  note text CHECK (note IS NULL OR length(note) <= 500),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $rights$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['cio_reviews', 'cio_outcomes'] LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT, INSERT ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "Admins read" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Admins read" ON public.%I FOR SELECT TO authenticated USING ((SELECT public.is_admin(auth.uid())))', t);
    EXECUTE format('DROP POLICY IF EXISTS "Admins add" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Admins add" ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_admin(auth.uid())))', t);
  END LOOP;
END $rights$;
-- A result typed wrongly can be put right.
GRANT UPDATE ON public.cio_outcomes TO authenticated;
DROP POLICY IF EXISTS "Admins correct" ON public.cio_outcomes;
CREATE POLICY "Admins correct" ON public.cio_outcomes FOR UPDATE TO authenticated USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));

-- Approving a scraped deal gives it a new id, so its latest review goes with it.
CREATE OR REPLACE FUNCTION public.carry_cio_review()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE new_id uuid;
BEGIN
  SELECT id INTO new_id FROM public.opportunity_products
   WHERE source = 'pipeline' AND title = NEW.title AND product_details->>'source_url' IS NOT DISTINCT FROM NEW.source_url
   ORDER BY created_at DESC LIMIT 1;
  IF new_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.cio_reviews WHERE deal_id = new_id) THEN
    INSERT INTO public.cio_reviews (deal_id, title, category, ruling, confidence, review, created_by, created_at)
      SELECT new_id, title, category, ruling, confidence, review, created_by, created_at FROM public.cio_reviews WHERE deal_id = NEW.id ORDER BY created_at DESC LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.carry_cio_review() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_carry_cio_review ON public.pipeline_pending_items;
CREATE TRIGGER trg_carry_cio_review AFTER UPDATE OF status ON public.pipeline_pending_items
  FOR EACH ROW WHEN (NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved') EXECUTE FUNCTION public.carry_cio_review();

-- Conversations with the CIO are saved like the others.
DO $mode$ DECLARE c text; BEGIN
  IF to_regclass('public.agent_conversations') IS NULL THEN RETURN; END IF;
  FOR c IN SELECT conname FROM pg_constraint WHERE conrelid = 'public.agent_conversations'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) ILIKE '%mode%' LOOP
    EXECUTE format('ALTER TABLE public.agent_conversations DROP CONSTRAINT %I', c);
  END LOOP;
  ALTER TABLE public.agent_conversations ADD CONSTRAINT agent_conversations_mode_check CHECK (mode IN ('investment', 'operations', 'cio'));
END $mode$;

DO $check$ BEGIN
  IF to_regclass('public.cio_reviews') IS NULL OR to_regclass('public.cio_outcomes') IS NULL THEN RAISE EXCEPTION 'The CIO tables were not created'; END IF;
END $check$;
NOTIFY pgrst, 'reload schema';
