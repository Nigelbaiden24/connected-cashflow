-- A membership row unlocks paid alerts and research. Only the server (after Stripe confirms a payment) may write one.
-- The old rule let any signed-in person add or change their own row.
DROP POLICY IF EXISTS "Owner or admin can manage subscriptions" ON public.subscriptions;
DROP POLICY IF EXISTS "Members read their own subscription" ON public.subscriptions;
CREATE POLICY "Members read their own subscription" ON public.subscriptions
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_admin((SELECT auth.uid())));

REVOKE ALL ON public.subscriptions FROM anon, authenticated;
GRANT SELECT ON public.subscriptions TO authenticated;
