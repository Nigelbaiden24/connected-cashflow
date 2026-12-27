-- What visitors see of an opportunity's analysis (2026-12-28): figures, price history, predictions and points, in a copy with no names,
-- links or exact prices. The copy is made in the admin. deal_strategies and the real record stay closed. Needs 20261224150000. Safe to run twice.
ALTER TABLE public.opportunity_teasers ADD COLUMN IF NOT EXISTS analysis jsonb;
ALTER TABLE public.opportunity_teasers DROP CONSTRAINT IF EXISTS opportunity_teasers_analysis_safe;
-- A last line of defence: no web or email address can be saved in it.
ALTER TABLE public.opportunity_teasers ADD CONSTRAINT opportunity_teasers_analysis_safe
  CHECK (analysis IS NULL OR (jsonb_typeof(analysis) = 'object' AND pg_column_size(analysis) < 120000 AND analysis::text !~* '(https?:|www\.|@[a-z0-9-]+\.)'));

CREATE OR REPLACE FUNCTION public.public_opportunity_analysis(_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  -- Regulated kinds are explained with their history and risks, never with a predicted return.
  SELECT CASE WHEN lower(regexp_replace(trim(o.category), '[\s-]+', '_', 'g')) IN ('stocks','crypto','alternatives','esg','fractional_pe_vc','private_market_platforms','capital_protected_notes','thematics_packaged','copy_trading','royalties','mini_bonds','insurance_investments','entertainment_finance','sports_investments')
    THEN t.analysis || jsonb_build_object('routes', '[]'::jsonb, 'pros', '[]'::jsonb, 'headline', NULL, 'target', NULL, 'warnings', '[]'::jsonb) ELSE t.analysis END
  FROM public.opportunity_products o JOIN public.opportunity_teasers t ON t.opportunity_id = o.id
  WHERE o.id = _id AND o.status = 'active' AND t.analysis IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION public.public_opportunity_analysis(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_opportunity_analysis(uuid) TO anon, authenticated, service_role;
