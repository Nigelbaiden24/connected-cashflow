-- Published platform content: only active items
DROP POLICY "auth read curated watchlist" ON public.platform_curated_watchlist;
CREATE POLICY "Members read active curated watchlist" ON public.platform_curated_watchlist
  FOR SELECT TO authenticated USING (status = 'active');

DROP POLICY "auth read discovery picks" ON public.platform_discovery_picks;
CREATE POLICY "Members read active discovery picks" ON public.platform_discovery_picks
  FOR SELECT TO authenticated USING (status = 'active');

DROP POLICY "auth read fund analyses" ON public.platform_fund_analyses;
CREATE POLICY "Members read active fund analyses" ON public.platform_fund_analyses
  FOR SELECT TO authenticated USING (status = 'active');

DROP POLICY "auth read segments" ON public.platform_investor_segments;
CREATE POLICY "Members read active segments" ON public.platform_investor_segments
  FOR SELECT TO authenticated USING (status = 'active');

-- Deal flow: only reviewed events
DROP POLICY "Authenticated read intel events" ON public.intel_events;
CREATE POLICY "Members read validated intel events" ON public.intel_events
  FOR SELECT TO authenticated USING (status IN ('validated', 'verified'));

-- Targeted content: universal when no target, otherwise the target or uploader
DROP POLICY "Anyone can view model portfolios" ON public.model_portfolios;
CREATE POLICY "Members read their model portfolios" ON public.model_portfolios
  FOR SELECT TO authenticated
  USING (user_id IS NULL OR user_id = (SELECT auth.uid()) OR uploaded_by = (SELECT auth.uid()));

DROP POLICY "Authenticated users can view newsletters" ON public.newsletters;
CREATE POLICY "Members read their newsletters" ON public.newsletters
  FOR SELECT TO authenticated
  USING (user_id IS NULL OR user_id = (SELECT auth.uid()) OR uploaded_by = (SELECT auth.uid()));

-- Plan templates: system ones and your own
DROP POLICY "Authenticated users can view templates" ON public.plan_templates;
CREATE POLICY "Members read system or own templates" ON public.plan_templates
  FOR SELECT TO authenticated
  USING (is_system = true OR created_by = (SELECT auth.uid()) OR public.is_admin((SELECT auth.uid())));

-- Compliance rules: the creator-or-admin policy already covers reads
DROP POLICY "Auth users can view compliance rules" ON public.compliance_rules;

-- Security policies: the admin policy already covers reads
DROP POLICY "Authenticated users can view security policies" ON public.security_policies;

-- Admin-only intelligence tools
DROP POLICY "Authenticated users can view company intelligence" ON public.company_intelligence;
CREATE POLICY "Admins can view company intelligence" ON public.company_intelligence
  FOR SELECT TO authenticated USING (public.is_admin((SELECT auth.uid())));

DROP POLICY "Authenticated users can view startup discovery" ON public.startup_discovery;
CREATE POLICY "Admins can view startup discovery" ON public.startup_discovery
  FOR SELECT TO authenticated USING (public.is_admin((SELECT auth.uid())));

DROP POLICY "Authenticated users can view investor profiles" ON public.investor_finder_profiles;
CREATE POLICY "Admins can view investor profiles" ON public.investor_finder_profiles
  FOR SELECT TO authenticated USING (public.is_admin((SELECT auth.uid())));

-- Roles catalogue: people who manage teams
DROP POLICY "Auth users can view roles" ON public.roles;
CREATE POLICY "Team managers can view roles" ON public.roles
  FOR SELECT TO authenticated
  USING (public.has_role_text((SELECT auth.uid()), 'manager') OR public.is_hr_admin((SELECT auth.uid())));

-- Platform settings: only the public display setting is readable by everyone
DROP POLICY "Anyone can read platform config" ON public.platform_config;
CREATE POLICY "Public reads display settings" ON public.platform_config
  FOR SELECT TO public USING (key = 'market_pulse');

-- Research: signed-in members only
DROP POLICY "Research reports are publicly readable" ON public.asset_research_reports;
CREATE POLICY "Members read research reports" ON public.asset_research_reports
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);

DROP POLICY "Change log is publicly readable" ON public.research_change_log;
CREATE POLICY "Members read research change log" ON public.research_change_log
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);
REVOKE SELECT ON public.asset_research_reports, public.research_change_log FROM anon;