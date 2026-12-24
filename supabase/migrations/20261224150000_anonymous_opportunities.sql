-- Opportunities are anonymous (2026-12-24).
-- Until now anyone with the site's public key could read every active opportunity in full: real title, listing link, photo, seller's website.
-- Now the real record is readable only by admins, and by a member it has been released to. Everyone else gets public_opportunities(),
-- which returns a separately written public version and a price range. Run before publishing the site.

-- 1) The public version of each opportunity, written and approved in the admin.
CREATE TABLE IF NOT EXISTS public.opportunity_teasers (
  opportunity_id uuid PRIMARY KEY REFERENCES public.opportunity_products(id) ON DELETE CASCADE,
  headline text NOT NULL CHECK (char_length(headline) BETWEEN 8 AND 90),
  summary text NOT NULL CHECK (char_length(summary) BETWEEN 20 AND 320),
  area text NOT NULL DEFAULT 'Global' CHECK (char_length(area) <= 60),
  written_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.opportunity_teasers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.opportunity_teasers FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.opportunity_teasers TO authenticated;
GRANT ALL ON public.opportunity_teasers TO service_role;
DROP POLICY IF EXISTS "Admins manage public versions" ON public.opportunity_teasers;
CREATE POLICY "Admins manage public versions" ON public.opportunity_teasers FOR ALL TO authenticated
  USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));

-- 2) Which members may see which real record.
CREATE TABLE IF NOT EXISTS public.opportunity_releases (
  opportunity_id uuid NOT NULL REFERENCES public.opportunity_products(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  released_by uuid DEFAULT auth.uid(),
  released_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (opportunity_id, user_id)
);
CREATE INDEX IF NOT EXISTS opportunity_releases_user ON public.opportunity_releases (user_id);
ALTER TABLE public.opportunity_releases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.opportunity_releases FROM anon;
GRANT SELECT, INSERT, DELETE ON public.opportunity_releases TO authenticated;
GRANT ALL ON public.opportunity_releases TO service_role;
DROP POLICY IF EXISTS "Admins manage releases" ON public.opportunity_releases;
CREATE POLICY "Admins manage releases" ON public.opportunity_releases FOR ALL TO authenticated
  USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Members see their own releases" ON public.opportunity_releases;
CREATE POLICY "Members see their own releases" ON public.opportunity_releases FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- 3) Close the real records. Policies add up, so every earlier one goes, whatever it was called.
DO $$
DECLARE p record;
BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'opportunity_products' LOOP
    EXECUTE format('DROP POLICY %I ON public.opportunity_products', p.policyname);
  END LOOP;
END $$;
ALTER TABLE public.opportunity_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage opportunities" ON public.opportunity_products FOR ALL TO authenticated
  USING ((SELECT public.is_admin(auth.uid()))) WITH CHECK ((SELECT public.is_admin(auth.uid())));
CREATE POLICY "Members read released opportunities" ON public.opportunity_products FOR SELECT TO authenticated
  USING (status = 'active' AND EXISTS (SELECT 1 FROM public.opportunity_releases r WHERE r.opportunity_id = opportunity_products.id AND r.user_id = (SELECT auth.uid())));
REVOKE ALL ON public.opportunity_products FROM anon;

-- 4) What the public may know. An exact price can be searched for, so only a range is given, and only where the price has evidence.
CREATE OR REPLACE FUNCTION public.public_opportunities(_platform text DEFAULT NULL, _id uuid DEFAULT NULL)
RETURNS TABLE (id uuid, ref text, title text, short_description text, category text, location text, price_low numeric, price_high numeric,
  price_currency text, price_estimated boolean, conviction numeric, risk numeric, liquidity numeric, value_score numeric, quality numeric, featured boolean, listed_week date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT o.id, 'SB-' || upper(left(replace(o.id::text, '-', ''), 6)),
    COALESCE(t.headline, CASE o.category
      WHEN 'stocks' THEN 'Listed company we are studying' WHEN 'crypto' THEN 'Crypto network we are studying'
      WHEN 'businesses' THEN 'Private business opportunity' WHEN 'private_business' THEN 'Private business opportunity'
      WHEN 'uk_property' THEN 'Property opportunity' WHEN 'overseas_property' THEN 'Property opportunity' WHEN 'real_estate' THEN 'Property opportunity'
      WHEN 'vehicles' THEN 'Collector vehicle' WHEN 'timepieces' THEN 'Collector watch' WHEN 'fine_wine' THEN 'Fine wine or whisky' WHEN 'art' THEN 'Work of art'
      ELSE 'Private opportunity' END),
    COALESCE(t.summary, 'We share the details after a short conversation.'),
    o.category, NULLIF(t.area, ''),
    b.low, b.high, COALESCE(o.price_currency, 'GBP'), COALESCE(o.product_details->>'price_basis' = 'verified_comparables', false),
    round(o.overall_conviction_score, 1), round(o.risk_score, 1), round(o.liquidity_score, 1), round(o.value_score, 1), round(o.quality_score, 1),
    COALESCE(o.featured, false), date_trunc('week', o.created_at)::date
  FROM public.opportunity_products o
  LEFT JOIN public.opportunity_teasers t ON t.opportunity_id = o.id
  LEFT JOIN LATERAL (
    SELECT max(s) FILTER (WHERE s <= o.price) AS low, min(s) FILTER (WHERE s > o.price) AS high
    FROM unnest(ARRAY[1,500,1000,2500,5000,10000,25000,50000,100000,250000,500000,1000000,2500000,5000000,10000000,25000000,50000000,100000000,250000000,1000000000]::numeric[]) s
    WHERE o.price > 0 AND o.product_details->>'price_basis' IN ('source_stated', 'admin_entered', 'verified_comparables')
  ) b ON true
  WHERE o.status = 'active' AND (_platform IS NULL OR o.platform = _platform) AND (_id IS NULL OR o.id = _id)
  ORDER BY o.featured DESC NULLS LAST, o.created_at DESC
  LIMIT 500;
$$;
REVOKE ALL ON FUNCTION public.public_opportunities(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_opportunities(text, uuid) TO anon, authenticated, service_role;

-- 5) A released document folder also needs the deal released to that member. Skipped if folders aren't set up here yet
--    (20261217090000); if they are added later, run this block again.
DO $do$
BEGIN
  IF to_regclass('public.deal_packages') IS NULL OR to_regprocedure('public.deal_file_released(text)') IS NULL THEN RETURN; END IF;
  EXECUTE $f$
    CREATE OR REPLACE FUNCTION public.released_deal_files(_opportunity_id uuid)
    RETURNS TABLE (name text, kind text, path text, bytes integer)
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
      SELECT f.name, f.kind, f.path, f.bytes
      FROM public.deal_package_files f
      JOIN public.deal_packages p ON p.id = f.package_id AND p.version = f.version
      JOIN public.opportunity_products o ON o.id = p.opportunity_id
      WHERE p.opportunity_id = _opportunity_id AND f.shareable AND p.released AND o.status = 'active'
        AND (public.is_admin(auth.uid()) OR EXISTS (SELECT 1 FROM public.opportunity_releases r WHERE r.opportunity_id = o.id AND r.user_id = auth.uid()))
      ORDER BY f.position;
    $$ $f$;
  EXECUTE $f$
    CREATE OR REPLACE FUNCTION public.deal_file_released(_path text)
    RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
      SELECT EXISTS (
        SELECT 1 FROM public.deal_package_files f
        JOIN public.deal_packages p ON p.id = f.package_id AND p.version = f.version
        JOIN public.opportunity_products o ON o.id = p.opportunity_id
        JOIN public.opportunity_releases r ON r.opportunity_id = o.id AND r.user_id = auth.uid()
        WHERE f.path = _path AND f.shareable AND p.released AND o.status = 'active'
      );
    $$ $f$;
END $do$;

-- 6) New-listing alerts went to every member with the real title in them. They now carry the reference, and earlier ones are corrected.
CREATE OR REPLACE FUNCTION public.notify_finance_content()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_type text := TG_ARGV[0];
  v_action_url text := TG_ARGV[1];
  v_label text := TG_ARGV[2];
  v_title text;
BEGIN
  v_title := CASE WHEN TG_TABLE_NAME = 'opportunity_products' THEN 'SB-' || upper(left(replace(NEW.id::text, '-', ''), 6)) ELSE COALESCE(NEW.title, v_label) END;
  INSERT INTO public.business_notifications (
    user_id, title, message, notification_type, severity, entity_type, entity_id, action_url
  )
  SELECT up.user_id,
         '🔔 New ' || v_label,
         v_label || ': ' || v_title,
         v_type,
         'info',
         v_type,
         NEW.id::text,
         v_action_url
  FROM public.user_profiles up;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'notify_finance_content failed: %', SQLERRM;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_investor_content()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_type text := TG_ARGV[0];
  v_label text := TG_ARGV[1];
  v_title text;
BEGIN
  v_title := CASE WHEN TG_TABLE_NAME = 'opportunity_products' THEN 'SB-' || upper(left(replace(NEW.id::text, '-', ''), 6)) ELSE COALESCE(NEW.title, v_label) END;
  INSERT INTO public.investor_alerts (
    alert_type, title, description, severity, published_date, metadata
  ) VALUES (
    v_type,
    '🔔 New ' || v_label || ': ' || v_title,
    'A new ' || lower(v_label) || ' is available on the platform.',
    'info',
    now(),
    jsonb_build_object('entity_id', NEW.id, 'entity_type', v_type, 'source', 'auto_trigger')
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'notify_investor_content failed: %', SQLERRM;
  RETURN NEW;
END;
$$;
UPDATE public.investor_alerts SET title = '🔔 New Opportunity: SB-' || upper(left(replace(metadata->>'entity_id', '-', ''), 6))
WHERE alert_type = 'opportunity' AND metadata->>'source' = 'auto_trigger' AND metadata->>'entity_id' IS NOT NULL;
UPDATE public.business_notifications SET message = 'Opportunity: SB-' || upper(left(replace(entity_id, '-', ''), 6))
WHERE entity_type = 'opportunity' AND entity_id IS NOT NULL;

-- 7) Public versions of the opportunities already live on 2026-12-24.
INSERT INTO public.opportunity_teasers (opportunity_id, headline, summary, area)
SELECT v.id::uuid, v.headline, v.summary, v.area FROM (VALUES
  ('413c986b-1898-4aad-a0ff-d180f214148d', 'Essential-retail parks with long leases', 'Out-of-town retail let to everyday food shops on long leases, chosen for steady footfall and dependable rent.', 'United Kingdom'),
  ('069bf1b3-88df-47d1-9903-31b9e1ebb790', 'Small prime offices in a capital city', 'Compact, well-placed office buildings where space is scarce and tenants compete for it.', 'United Kingdom'),
  ('8a54c3c4-0330-4665-bf4f-4b28ab40d6b9', 'Residential portfolio with a residency route', 'City and island homes that can support an application to live in Europe, with holiday-let demand behind them.', 'Greece'),
  ('4c31bab4-9b94-41d5-8361-2265ee7d2bd2', 'Hotel-serviced city residences', 'New homes with hotel-style services, built for international owners who want to arrive and unpack.', 'Portugal'),
  ('aa508a75-6d16-4b5d-9f5b-e9a03a078069', 'Student homes in leading university cities', 'Purpose-built student housing where places fall short of demand year after year.', 'United Kingdom'),
  ('5194c230-a925-4b62-9cfe-2d8e6855b948', 'Luxury villa close to the sea', 'A high-specification coastal home in an area long favoured by private international buyers.', 'Spain'),
  ('61139784-9227-4080-9110-30e346184f03', 'Energy network income in southern Europe', 'Exposure to the grids and utilities that long-term overseas capital has been buying into.', 'Southern Europe'),
  ('8d3c562c-20e6-4413-8464-31102020b88b', 'Rare industrial metal in coin form', 'A physical holding in a scarce metal that car makers depend on, in a form that is simple to store and sell.', 'Global'),
  ('6a8fdbc9-9d20-4a61-9d21-9cd456c82910', 'Tax-efficient physical gold, delivered insured', 'Investment gold bought through a specialist local dealer, with insured delivery and storage guidance.', 'Spain'),
  ('855e7f8e-c143-429c-b18c-2af0900df2d8', 'Historic gold coins from a notable collection', 'Scarce old gold pieces wanted by collectors as well as valued for their metal.', 'Portugal'),
  ('d4074120-9a32-49ad-bc35-a006590725aa', 'Shopping centre portfolio of real scale', 'A group of leading regional centres under one experienced manager, with everyday shopping at its core.', 'Southern Europe'),
  ('21d9e3df-e8ff-4dbd-9b5f-e39eb2a30864', 'Home-delivered gold for private holders', 'Bars and coins supplied with insured door-to-door delivery for buyers who prefer to hold the metal themselves.', 'Southern Europe'),
  ('af25cf5b-d812-48e8-899a-6a01d6882b29', 'High-end villas with strong weekly lets', 'Luxury homes in an established holiday area, with demand from guests who book by the week.', 'Spain'),
  ('4c69b9b3-2db8-42e4-90f1-a596efcdfc81', 'Hotels and warehouses fund', 'A strategy across hospitality and logistics property in markets where pricing has been resetting.', 'Southern Europe'),
  ('8075a06c-08e8-42bd-b279-2dacab2f10a2', 'Managed holiday apartments', 'Short-stay flats in busy visitor areas, bought and run by a professional manager.', 'Italy'),
  ('7785a137-4cc9-4a18-8599-1ca626c06582', 'Mediterranean homes with residency rights', 'Residential property that can qualify its owner to live in Europe, with room for rental income.', 'Greece'),
  ('d58ddd7a-fd2b-4315-a74a-b4cdb6ff05eb', 'Building land in sought-after coastal areas', 'Plots positioned for high-quality homes aimed at people moving from abroad.', 'Portugal'),
  ('f9ee564e-2735-46da-890d-b4fa558d7718', 'Warehouse consolidation strategy', 'Bringing together distribution buildings as companies move supply chains closer to home.', 'Southern Europe'),
  ('97c67f1f-88f3-4d55-b20f-cd2de08651cf', 'Traditional country houses for letting', 'Characterful rural homes, available to rent or share, for guests who stay longer and work remotely.', 'Italy'),
  ('e2cbc1f6-ba58-4522-b37b-95ddf831aada', 'Funding land through the planning process', 'Finance for sites while permission is decided, where value can change sharply on the outcome.', 'United Kingdom'),
  ('2a508d74-b626-47b5-a005-98fe7621632b', 'Island hospitality portfolio', 'Holiday properties in proven visitor areas, targeting income from a long summer season.', 'Greece'),
  ('3f377d4c-322d-4277-86b5-e894718d3a10', 'Apartment blocks in the largest cities', 'Whole residential buildings where new supply has been low and rental demand keeps rising.', 'Spain'),
  ('c13fdb29-7bd7-4acb-9359-1b8c0b1cbddf', 'Land with potential for homes', 'Parcels without permission today, chosen for a realistic path to securing it.', 'United Kingdom'),
  ('165146a9-3e65-4881-b243-503e97d898a0', 'Limited-mintage gold coin', 'A one-ounce gold coin from a respected state mint, struck in restricted numbers.', 'Australia'),
  ('976aaa6f-13fd-4c31-a762-686132b39b25', 'Collectable silver coin with a changing design', 'A pure silver coin from a state mint whose yearly design keeps collectors returning.', 'Australia'),
  ('cc503648-fdda-4346-9f84-6d09b71b4095', 'Grid and renewables investment pattern', 'A study of where large state-backed buyers have been taking stakes in energy networks.', 'Southern Europe'),
  ('f70e43b1-ca07-4acf-87cf-74daf58f7df7', 'Allocated gold held in secure vaults', 'Metal held in your own name across several financial centres, with a choice of where it is kept.', 'Global'),
  ('23acd760-fd18-4e81-babe-bd4c9234fccb', 'Finance and storage for precious metals', 'Funding, warehousing and delivery for professional holders of gold, silver and related metals.', 'Global'),
  ('df89399d-ee21-4a46-bade-ed08b975fceb', 'Exchange-traded gold contracts', 'Standardised contracts used to hedge or take a view on the gold price. Losses can exceed the deposit.', 'United States'),
  ('41705fa2-8e3b-48d4-8a74-57d7a24d084f', 'Gold bought and stored by app', 'A digital account for buying certified metal in small amounts, with storage arranged for you.', 'Europe'),
  ('bdc0658c-e332-4fb9-ba96-8307810dc30f', 'Property as an alternative to commodities', 'A case for holding southern European buildings as a real asset alongside metals and energy.', 'Southern Europe'),
  ('ea5a40a1-3f38-4235-bc82-82c75061ef68', 'Certified gold bars for private storage', 'Bars made by an accredited refiner to a purity recognised by professional markets.', 'Italy'),
  ('ab4d15cc-8a7a-4a47-9b82-658bcb981307', 'Fractional gold coin', 'A small government-issued gold coin, easy to carry, store and resell.', 'United States'),
  ('96fefa93-10e6-4a7e-8b97-b36f092b887c', 'Independently graded rare coins', 'High-grade coins checked by recognised graders and valued for scarcity more than metal.', 'United States'),
  ('728b09ae-11f1-4426-887c-f8f76476d7f8', 'Fund of precious-metal miners', 'A managed fund holding mining companies, as an alternative to owning the metal directly.', 'United States'),
  ('3116bbe3-daab-48ed-857d-f1d188fe54ea', 'Affordable rental homes in growing regions', 'New housing for working households in areas where too few homes are being built.', 'United States'),
  ('a9e4b98f-9b5c-49b2-aaee-2ab395863b5a', 'Furnished one-bedroom flat for short stays', 'A ready-to-let city flat with demand from visitors and contractors through the year.', 'United Kingdom'),
  ('63397c95-865e-476f-9628-1b6240883023', 'Last-mile delivery warehouses', 'Modern distribution buildings close to large populations, where suitable space is short.', 'United Kingdom'),
  ('893b36ca-d622-4aa8-b869-8a937b8a94ba', 'Building plots with permission in place', 'Land that already has consent, removing the longest wait before work can start.', 'United Kingdom'),
  ('7076059e-05fe-49e7-afd8-dd825a0f78e5', 'Shops with flats above', 'Buildings that spread income across a commercial tenant and residential lets.', 'United Kingdom'),
  ('d724fa40-7093-4a1d-a407-7f4f403113a1', 'Gold that earns a yield', 'Physical metal leased to businesses that use it, with the return paid in gold. For eligible investors.', 'United States'),
  ('b20ee828-9162-4ea5-acf9-3d0359cc5e3e', 'Residency through property', 'Two European routes that link a qualifying property purchase to the right to live there.', 'Southern Europe'),
  ('3ea38ec0-5197-4a1d-9996-56df2585b425', 'Greenfield land strategy', 'Open land in growth areas, bought ahead of planning and held through the consent process.', 'United Kingdom'),
  ('9c35208e-b2a9-48d8-a1de-6d6eade8abdb', 'Family homes for rent in a growing city', 'Houses in a city gaining people and skilled employers, aimed at long-term tenants.', 'United States'),
  ('7ce20d87-da70-44de-bcfd-7804c7e00c6c', 'Homes in a gateway city for overseas buyers', 'Residential property in a market with deep international demand and good resale liquidity.', 'United States'),
  ('5f9ae194-027f-4a63-afc8-90373e07368b', 'Village restoration homes at token prices', 'Old houses sold for almost nothing in return for a commitment to restore them on schedule.', 'Italy'),
  ('59a316b9-e51e-47da-9250-8c1983ec808e', 'High-purity platinum coin', 'A state-issued coin giving direct exposure to a metal used in industry and jewellery.', 'Canada'),
  ('2eecdff8-4c1f-493f-89bf-db9585fc5cab', 'Mid-size gold bars at lower premiums', 'A practical bar size that costs less over the metal price than smaller pieces.', 'Global'),
  ('558683c0-e678-406c-b9f6-080b48a93f0f', 'Short and mid-term city lets', 'A letting plan that mixes visitor stays with company tenants to stay within local rules.', 'United Kingdom'),
  ('0b8342f0-59cf-4e32-ad12-cd55c70ee487', 'Productive farmland', 'Working agricultural land, valued for steady demand and low price swings.', 'United States'),
  ('f0d72953-6f72-4c85-bea8-c314db8ead6c', 'One-ounce sovereign-backed gold coin', 'A widely recognised gold coin that dealers around the world will quote for.', 'United States'),
  ('5d2eaef8-a346-4db1-8f01-3b85979ad20e', 'Apartment projects in a business hub', 'Multi-family housing in a metropolitan area drawing company relocations and new residents.', 'United States'),
  ('0a8c7f7d-7b44-4d45-af92-ae5cf15d2701', 'Silver held in a bank vault', 'Allocated silver stored by an institution, so there is nothing to move or insure at home.', 'North America'),
  ('c5e4af9f-cdd6-4bfa-9edd-597847dae5b0', 'Low-premium silver bar', 'A pure silver bar sized for private holders who want metal close to its market price.', 'United States'),
  ('c7f65c06-930f-4d2b-a9d6-ed832f17fd41', 'Silver price exposure through a listed fund', 'An exchange-traded fund that follows silver, for holders who don''t want physical storage.', 'United States'),
  ('ea5faf1e-eef1-4c91-8099-f8ffab9dd94b', 'Royalties on precious metal production', 'A company that funds mines in return for the right to buy metal below market price.', 'Canada'),
  ('1ea83fbc-38f5-47e6-9d6e-56862c95cdb1', 'Monthly gold savings plan', 'Automatic monthly purchases of physical metal with professional storage.', 'United States'),
  ('aa07912b-9932-44ec-aa51-051c609a8981', 'Pure gold coin from a national mint', 'A fine gold coin with government backing and an active resale market.', 'United States'),
  ('521a283a-da42-489d-a85d-6c576f84542a', 'Futures on a scarce car-industry metal', 'Leveraged contracts on a metal with concentrated supply. Losses can exceed the deposit.', 'United States'),
  ('68347c5b-5df8-4639-8ee5-3f377261ba64', 'Silver coin with strong security features', 'A one-ounce silver coin known for anti-forgery marks that make it easy to verify.', 'Canada'),
  ('eaf85ac0-125c-4f06-9a31-d963253ebadd', 'Physical copper holding', 'Copper bars and rounds, linked to demand from electric vehicles and power grids.', 'United States'),
  ('0a8a1a08-a563-46ad-919d-4305493f2412', 'Broad commodities fund', 'A listed fund spread across energy, farm goods and metals.', 'United States'),
  ('f1244d16-2097-4823-bc0f-684ade55977c', 'Gold in very small amounts', 'A digital route into vaulted gold, bought in tiny fractions and held securely.', 'Global'),
  ('7c8b4863-1e4b-47a1-916a-a850aa22735c', 'Privately minted silver round', 'Fine silver with a decorative design, sold close to the metal price.', 'United States'),
  ('8d7508b7-eb62-4330-b093-dc49e7c7484f', 'Small gold coin with worldwide recognition', 'A fractional gold coin with a long trading history and easy resale.', 'South Africa'),
  ('5b50640e-13a5-4fb3-9ef2-880c32fa397b', 'Songwriting royalties from chart-level artists', 'Income from songs recorded by globally known performers, with a payment history to review.', 'Global'),
  ('b4664c5b-aef8-49fb-8551-78fc8283bc15', 'Collector-grade American sports car', 'A 1960s coupe in one of the most sought-after forms of its model.', 'United States'),
  ('b11ca198-cd94-4268-b328-d90b081bdb4a', 'City flat for short stays in a rising destination', 'A low-cost entry point in a capital seeing more visitors each year.', 'Balkans'),
  ('efc172cc-b897-4644-a825-07e2ff3fdc0d', 'Overlooked front-wheel-drive classic', 'A late-1960s American coupe with unusual engineering that specialists have begun to watch.', 'United States'),
  ('db22de79-bb68-46e1-8ff6-d3c439474918', 'Endurance racer with period history', 'A 1990s competition car with a documented racing past, offered privately.', 'Global'),
  ('a394fa04-0993-4e93-a6df-c02cd3bf6874', 'Holiday development plot', 'A plot within a new leisure scheme, aimed at the domestic visitor market.', 'Brazil'),
  ('00a00cb0-bea7-444d-839a-d33c3acf992d', 'Turbocharged classic still under the radar', 'An early-1980s European sports car drawing interest as better-known models become expensive.', 'United States'),
  ('08d76bc4-749b-4a8b-be28-0d7526edce4a', 'Endurance-raced grand tourer', 'A 1970s Italian competition car with matching numbers and a verified racing record.', 'United Kingdom'),
  ('238a5598-a60f-470c-80fb-00a7b8ce555f', 'Regional flat with a residency route', 'A flat outside the main cities at a lower qualifying price, with short-stay potential.', 'Greece'),
  ('9ee34554-1199-4a66-94ff-516ede524542', 'Open-top muscle car of exceptional rarity', 'A 1970s American convertible, one of very few built with its engine.', 'United States'),
  ('333d339c-0ee2-4255-b2a7-183bc2f5c9b5', 'Very limited performance car', 'A modern American performance car from a small special run.', 'United States'),
  ('d1c15ccb-295e-47c6-aec8-ebf2e6cc2515', 'Commercial property fund with residency link', 'A fund renewing offices and hotels, structured with international residents in mind.', 'Portugal'),
  ('83c272d4-4f09-482b-8ace-85b2725697b4', 'Rural farmstead with heritage appeal', 'A traditional country property in an area gaining eco-tourism visitors.', 'Romania'),
  ('640494fa-9428-4bd0-acbe-89ac955eddf0', 'Entry-level route to European residency', 'A regional flat at the lower end of the qualifying range, with a comparison of the options.', 'Greece'),
  ('0d942779-27a1-4192-bfee-a0d40ec2eec5', 'Off-plan flats in a regenerating city', 'New homes near major transport investment, bought before completion.', 'United Kingdom'),
  ('0b20439a-a609-4c5f-9407-a4a8b7769490', 'Period flats for young professionals', 'Traditional city apartments in areas where tenants stay close to work and culture.', 'Scotland'),
  ('ce351351-e912-48aa-901c-5801c959280a', 'Large riverside site', 'A sizeable waterfront landholding suited to eco-tourism or farming.', 'Zambia'),
  ('98638192-7fc1-4732-a338-c987d65c1966', 'Country house to restore', 'An inexpensive rural home in an area attracting remote workers.', 'Bulgaria'),
  ('f5cd677a-810b-41a3-a6ea-e4deb0869bbf', 'Beachfront land for mixed use', 'A development site by the sea in a tourism zone that is earlier in its growth than the famous islands.', 'Indonesia'),
  ('67af64cb-6aa4-4778-a274-f47e1a161de0', 'Affordable flat in a well-connected city', 'A low-cost home in a city placed on routes into western Europe.', 'Romania'),
  ('7b14bbcd-1ddf-4be1-8080-1ac865a15f58', 'Compact flat for visitor lets', 'A small, easy-to-run unit in a city with open visa rules and a growing technology sector.', 'Georgia'),
  ('8851b207-6928-413a-8110-33c3569c6040', 'Pre-sale tropical villas', 'New villas aimed at guests who mix long stays with remote work.', 'Indonesia'),
  ('898adf09-abcd-49c0-bd7f-4c2b239bb292', 'Residential plots in growing cities', 'Serviced plots in urban areas where land rules have become clearer.', 'Tanzania'),
  ('bbc8ac47-4db8-426e-8414-e4d3a8838ede', 'Landmark 1950s sports car', 'A European design icon of a kind usually traded privately between collectors.', 'Global'),
  ('777bb230-9f55-498d-a5e2-45fc3b3368ef', 'Single-seater with a celebrated history', 'A 1980s grand prix car with exceptional racing provenance, offered discreetly.', 'Global'),
  ('6076b2a1-c093-45b5-920e-b459d12f44b3', 'Resort development site', 'Land for a holiday complex in a state known for safety and a stable economy.', 'Brazil')
) AS v(id, headline, summary, area)
JOIN public.opportunity_products o ON o.id = v.id::uuid
ON CONFLICT (opportunity_id) DO NOTHING;

NOTIFY pgrst, 'reload schema';
