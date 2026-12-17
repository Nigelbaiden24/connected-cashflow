-- Real prices only. Until now a trigger filled in a typical figure whenever a listing was saved without a price, so dozens
-- of deals showed exactly £250,000 or £600,000. From here a price needs a basis: stated on the source, worked out from
-- confirmed comparable prices, or entered by an administrator. Anything else is stored as "no confirmed price".
-- Removed prices are kept in product_details.price_removed, so nothing is lost. Safe to run more than once.

DROP TRIGGER IF EXISTS trg_estimate_price_op_products ON public.opportunity_products;
DROP FUNCTION IF EXISTS public.estimate_price_if_missing();
-- The same habit on investor opportunities: made-up minimum and maximum tickets.
DROP TRIGGER IF EXISTS trg_estimate_ticket_inv_finder ON public.investor_finder_opportunities;
DROP FUNCTION IF EXISTS public.estimate_ticket_if_missing();

CREATE OR REPLACE FUNCTION public.guard_opportunity_price()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  d jsonb := COALESCE(NEW.product_details, '{}'::jsonb);
  basis text := d->>'price_basis';
  verified boolean := COALESCE(basis IN ('source_stated', 'verified_comparables', 'admin_entered'), false);
  by_hand jsonb := jsonb_build_object('price_basis', 'admin_entered', 'price_estimate_basis', 'admin_entered', 'price_is_estimated', false,
    'price_rationale', 'Entered by an administrator.', 'price_low', null, 'price_high', null, 'price_original', null, 'price_evidence', '[]'::jsonb, 'priced_at', now());
  unproven jsonb := jsonb_build_object('price_basis', 'unverified', 'price_estimate_basis', 'unverified', 'price_is_estimated', false, 'price_low', null, 'price_high', null, 'price', null, 'priced_at', null);
BEGIN
  IF NEW.price IS NULL OR NEW.price <= 0 THEN
    NEW.price := NULL;
    IF verified OR basis IS NULL THEN NEW.product_details := d || unproven; END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.price IS NOT DISTINCT FROM OLD.price AND NEW.price_currency IS NOT DISTINCT FROM OLD.price_currency THEN RETURN NEW; END IF;
    -- The price changed but its evidence didn't: somebody typed it.
    IF basis IS NOT DISTINCT FROM (OLD.product_details->>'price_basis') AND d->>'priced_at' IS NOT DISTINCT FROM (OLD.product_details->>'priced_at') THEN
      NEW.product_details := d || by_hand;
      RETURN NEW;
    END IF;
  ELSIF basis IS NULL AND d->>'price_estimate_basis' IS NULL AND NEW.source IS DISTINCT FROM 'pipeline' AND NOT d ? 'promoted_via' THEN
    NEW.product_details := d || by_hand;  -- typed into the upload form
    RETURN NEW;
  END IF;

  IF NOT verified THEN
    NEW.price := NULL;
    NEW.product_details := d || unproven;
  END IF;
  RETURN NEW;
END;
$$;

-- Prices typed in before today carry no basis. Say so, so they keep showing.
UPDATE public.opportunity_products SET product_details = COALESCE(product_details, '{}'::jsonb)
    || jsonb_build_object('price_basis', 'admin_entered', 'price_estimate_basis', 'admin_entered', 'price_is_estimated', false, 'price_rationale', 'Entered by an administrator.')
WHERE price > 0 AND uploaded_by IS NOT NULL AND source IS DISTINCT FROM 'pipeline'
  AND COALESCE(product_details->>'price_basis', product_details->>'price_estimate_basis') IS NULL AND NOT COALESCE(product_details, '{}'::jsonb) ? 'promoted_via';

-- Clear every price that has no evidence behind it. Prices typed in by an administrator are left alone.
UPDATE public.opportunity_products p SET
  product_details = COALESCE(p.product_details, '{}'::jsonb)
    || jsonb_build_object('price_removed', jsonb_build_object('price', p.price, 'currency', p.price_currency, 'basis', COALESCE(p.product_details->>'price_basis', p.product_details->>'price_estimate_basis', 'none'), 'at', now()))
    || jsonb_build_object('price', null, 'price_basis', 'unverified', 'price_estimate_basis', 'unverified', 'price_is_estimated', false, 'price_low', null, 'price_high', null, 'price_rationale', null, 'priced_at', null, 'price_checked_at', null),
  price = NULL
WHERE p.price IS NOT NULL
  AND COALESCE(p.product_details->>'price_basis', '') NOT IN ('source_stated', 'verified_comparables', 'admin_entered')
  AND (COALESCE(p.product_details->>'price_basis', p.product_details->>'price_estimate_basis') IS NOT NULL
    OR p.source = 'pipeline' OR COALESCE(p.product_details, '{}'::jsonb) ? 'promoted_via' OR p.uploaded_by IS NULL);

UPDATE public.pipeline_pending_items SET enriched_payload = enriched_payload
    || jsonb_build_object('price', null, 'price_basis', 'unverified', 'price_estimate_basis', 'unverified', 'price_is_estimated', false, 'price_low', null, 'price_high', null, 'price_rationale', null, 'priced_at', null, 'price_checked_at', null)
WHERE status = 'pending' AND target_table = 'opportunity_products' AND enriched_payload IS NOT NULL
  AND COALESCE(enriched_payload->>'price_basis', '') NOT IN ('source_stated', 'verified_comparables', 'unverified');

DROP TRIGGER IF EXISTS trg_guard_opportunity_price ON public.opportunity_products;
CREATE TRIGGER trg_guard_opportunity_price
  BEFORE INSERT OR UPDATE ON public.opportunity_products
  FOR EACH ROW EXECUTE FUNCTION public.guard_opportunity_price();
