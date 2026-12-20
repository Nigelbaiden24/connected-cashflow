-- Strategy analysis of sourced deals. Kept apart from the deal itself, because active deals can be read by the public and
-- this is for administrators only. Safe to run twice. Nothing here runs on its own.
CREATE TABLE IF NOT EXISTS public.deal_strategies (
  deal_id    uuid PRIMARY KEY,  -- a row in pipeline_pending_items or opportunity_products
  rating     text NOT NULL CHECK (rating IN ('above','average','below','unproven')),
  analysis   jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.deal_strategies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.deal_strategies FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.deal_strategies TO authenticated;
GRANT ALL ON public.deal_strategies TO service_role;
DROP POLICY IF EXISTS "Admins manage deal strategies" ON public.deal_strategies;
CREATE POLICY "Admins manage deal strategies" ON public.deal_strategies FOR ALL TO authenticated
  USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));

-- Approving a deal gives it a new id, so its analysis is copied across.
CREATE OR REPLACE FUNCTION public.carry_deal_strategy()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE new_id uuid;
BEGIN
  SELECT id INTO new_id FROM public.opportunity_products
   WHERE source = 'pipeline' AND title = NEW.title AND product_details->>'source_url' IS NOT DISTINCT FROM NEW.source_url
   ORDER BY created_at DESC LIMIT 1;
  IF new_id IS NOT NULL THEN
    INSERT INTO public.deal_strategies (deal_id, rating, analysis)
      SELECT new_id, rating, analysis FROM public.deal_strategies WHERE deal_id = NEW.id
      ON CONFLICT (deal_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.carry_deal_strategy() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_carry_deal_strategy ON public.pipeline_pending_items;
CREATE TRIGGER trg_carry_deal_strategy AFTER UPDATE OF status ON public.pipeline_pending_items
  FOR EACH ROW WHEN (NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved') EXECUTE FUNCTION public.carry_deal_strategy();
