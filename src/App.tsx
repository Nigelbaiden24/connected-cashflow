import { EmbedBridge } from "@/components/EmbedBridge";
import { isEmbedded } from "@/lib/embed";
import { PageBoundary } from "@/components/PageBoundary";
import { OldPagesOnly } from "@/app/Door";
import { useState, useEffect, lazy, Suspense, memo, useCallback, useRef, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { PushBridge } from "@/components/notifications/PushBridge";
import { PWAInstallPrompt } from "@/components/PWAInstallPrompt";

// Lazy-load layout shells
const BusinessLayout = lazy(() => import("@/components/BusinessLayout").then(m => ({ default: m.BusinessLayout })));
const FinanceLayout = lazy(() => import("@/components/FinanceLayout").then(m => ({ default: m.FinanceLayout })));
const InvestorLayout = lazy(() => import("@/components/InvestorLayout").then(m => ({ default: m.InvestorLayout })));

// Global loading fallback
const PageLoader = () => (
  <div className="flex items-center justify-center min-h-[60vh]">
    <div className="flex flex-col items-center gap-3">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      <p className="text-sm text-muted-foreground">Loading...</p>
    </div>
  </div>
);

// ============ Lazy-loaded pages ============
import Index from "./pages/Index";
import { NativeHome, OfflineBanner } from "@/components/native/NativeShell";
const Login = lazy(() => import("./pages/Login"));
const EnterpriseDataCategory = lazy(() => import("./pages/EnterpriseDataCategory"));
const LoginBusiness = lazy(() => import("./pages/LoginBusiness"));
const LoginInvestor = lazy(() => import("./pages/LoginInvestor"));
const LoginCRM = lazy(() => import("./pages/LoginCRM"));
const LoginJenrate = lazy(() => import("./pages/LoginJenrate"));
const CRMStandalone = lazy(() => import("./pages/CRMStandalone"));
const JenrateStandalone = lazy(() => import("./pages/JenrateStandalone"));

const Dashboard = lazy(() => import("./pages/Dashboard"));
const InvestorDashboard = lazy(() => import("./pages/InvestorDashboard"));
const ResearchReportsPage = lazy(() => import("./pages/ResearchReports"));
const PublicResearchHub = lazy(() => import("./pages/PublicResearchHub"));
const PublicOpportunities = lazy(() => import("./pages/PublicOpportunities"));
const OrchestratedReportsPage = lazy(() => import("./pages/OrchestratedReports"));
const AnalysisReports = lazy(() => import("./pages/investor/AnalysisReports"));
const MarketCommentary = lazy(() => import("./pages/investor/MarketCommentary"));
const ModelPortfolios = lazy(() => import("./pages/investor/ModelPortfolios"));
const SignalsAlerts = lazy(() => import("./pages/investor/SignalsAlerts"));
const Newsletters = lazy(() => import("./pages/investor/Newsletters"));
const BenchmarkingTrends = lazy(() => import("./pages/investor/BenchmarkingTrends"));
const PortfolioReview = lazy(() => import("./pages/investor/PortfolioReview"));
const CryptoAlerts = lazy(() => import("./alerts/CryptoAlerts"));
const CryptoCoin = lazy(() => import("./alerts/CryptoCoin"));
const CryptoAlertSettings = lazy(() => import("./alerts/CryptoAlertSettings"));
const NotificationSettingsPage = lazy(() => import("./pages/investor/NotificationSettingsPage"));
const ScreenersDiscovery = lazy(() => import("./pages/investor/ScreenersDiscovery"));
const AIAnalyst = lazy(() => import("./pages/investor/AIAnalyst"));
const LearningHub = lazy(() => import("./pages/investor/LearningHub"));
const MarketDataHub = lazy(() => import("./pages/investor/MarketDataHub"));
const ToolsCalculators = lazy(() => import("./pages/investor/ToolsCalculators"));
const RiskCompliance = lazy(() => import("./pages/investor/RiskCompliance"));
const InvestorFinderPage = lazy(() => import("./pages/finance/InvestorFinder"));
const InvestorFinderOpportunities = lazy(() => import("./pages/InvestorFinderOpportunities"));
const CompanyIntelligence = lazy(() => import("./pages/finance/CompanyIntelligence"));
const StartupDiscovery = lazy(() => import("./pages/investor/StartupDiscovery"));
const Watchlists = lazy(() => import("./pages/investor/Watchlists"));
const Languages = lazy(() => import("./pages/investor/Languages"));
const BusinessLanguages = lazy(() => import("./pages/business/Languages"));
const FinanceLanguages = lazy(() => import("./pages/finance/Languages"));
const FinanceMarketCommentary = lazy(() => import("./pages/finance/MarketCommentary"));
const FinanceModelPortfolios = lazy(() => import("./pages/finance/ModelPortfolios"));
const FinanceBenchmarkingTrends = lazy(() => import("./pages/finance/BenchmarkingTrends"));
const FinanceAIAnalyst = lazy(() => import("./pages/finance/AIAnalyst"));
const FinanceWatchlists = lazy(() => import("./pages/finance/Watchlists"));
const FinanceScreenersDiscovery = lazy(() => import("./pages/finance/ScreenersDiscovery"));
const StocksCryptoDatabase = lazy(() => import("./pages/StocksCryptoDatabase"));
const RealTimeMarketDatabase = lazy(() => import("./pages/RealTimeMarketDatabase"));
const FinanceNews = lazy(() => import("./pages/finance/News"));
const FinanceFeaturedPicks = lazy(() => import("./pages/finance/FeaturedPicks"));
const InvestorNews = lazy(() => import("./pages/investor/News"));
const InvestorFeaturedPicks = lazy(() => import("./pages/investor/FeaturedPicks"));
const AdminNews = lazy(() => import("./pages/admin/News"));
const FundETFDatabase = lazy(() => import("./pages/finance/FundETFDatabase"));
const InvestorFundETFDatabase = lazy(() => import("./pages/investor/FundETFDatabase"));
const InvestorTasks = lazy(() => import("./pages/investor/Tasks"));
const Opportunities = lazy(() => import("./pages/Opportunities"));
const OpportunityDetail = lazy(() => import("./pages/OpportunityDetail"));
const OpportunityDetailPage = lazy(() => import("./pages/investor/OpportunityDetailPage"));
const DealFlowIntelligence = lazy(() => import("./pages/shared/DealFlowIntelligence"));
const FinanceDiscoveryEngine = lazy(() => import("./pages/finance/DiscoveryEngine"));
const FinanceInvestorSegments = lazy(() => import("./pages/finance/InvestorSegments"));
const InvestorDiscoveryEngine = lazy(() => import("./pages/investor/DiscoveryEngine"));
const InvestorInvestorSegments = lazy(() => import("./pages/investor/InvestorSegments"));
const Chat = lazy(() => import("./pages/Chat"));
const FinanceAIGenerator = lazy(() => import("./pages/FinanceAIGenerator"));
const BusinessAIGenerator = lazy(() => import("./pages/BusinessAIGenerator"));
const MarketData = lazy(() => import("./pages/MarketData"));
const Clients = lazy(() => import("./pages/Clients"));
const ClientProfile = lazy(() => import("./pages/ClientProfile"));
const Compliance = lazy(() => import("./pages/Compliance"));
const Portfolio = lazy(() => import("./pages/Portfolio"));
const GoalPlanning = lazy(() => import("./pages/GoalPlanning"));
const InvestmentAnalysis = lazy(() => import("./pages/InvestmentAnalysis"));
const RiskAssessment = lazy(() => import("./pages/RiskAssessment"));
const ScenarioAnalysis = lazy(() => import("./pages/ScenarioAnalysis"));
const ClientOnboarding = lazy(() => import("./pages/ClientOnboarding"));
const PracticeManagement = lazy(() => import("./pages/PracticeManagement"));
const Reports = lazy(() => import("./pages/Reports"));
const BusinessReports = lazy(() => import("./pages/BusinessReports"));
const Security = lazy(() => import("./pages/Security"));
const CRMContactDetail = lazy(() => import("./pages/CRMContactDetail"));
const Payroll = lazy(() => import("./pages/Payroll"));
const FinancePayroll = lazy(() => import("./pages/FinancePayroll"));
const FinancialPlanning = lazy(() => import("./pages/FinancialPlanningEnhanced"));
const FinancialPlanDetail = lazy(() => import("./pages/FinancialPlanDetail"));
const CreateFinancialPlan = lazy(() => import("./pages/CreateFinancialPlan"));
const BusinessDashboard = lazy(() => import("./pages/BusinessDashboard"));
const Projects = lazy(() => import("./pages/Projects"));
const Tasks = lazy(() => import("./pages/Tasks"));
const Calendar = lazy(() => import("./pages/Calendar"));
const BusinessPlanning = lazy(() => import("./pages/BusinessPlanning"));
const Analytics = lazy(() => import("./pages/Analytics"));
const Revenue = lazy(() => import("./pages/Revenue"));
const Team = lazy(() => import("./pages/Team"));
const TeamManagement = lazy(() => import("./pages/TeamManagement"));
const TeamProfile = lazy(() => import("./pages/TeamProfile"));
const TeamChat = lazy(() => import("./pages/TeamChat"));
const EnhancedTeamChat = lazy(() => import("./components/EnhancedTeamChat"));
const Messages = lazy(() => import("./pages/Messages"));
const Settings = lazy(() => import("./pages/Settings"));
const CRM = lazy(() => import("./pages/CRM"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Recruitment = lazy(() => import("./pages/Recruitment"));
const DocumentEditorPage = lazy(() => import("./pages/DocumentEditorPage"));
const AutomationCenter = lazy(() => import("./pages/AutomationCenter"));
const AnalyticsDashboard = lazy(() => import("./pages/AnalyticsDashboard"));
const Features = lazy(() => import("./pages/Features"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const Pricing = lazy(() => import("./pages/Pricing"));
const SubscriptionSuccess = lazy(() => import("./pages/SubscriptionSuccess"));
const PaymentSuccess = lazy(() => import("./pages/PaymentSuccess"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const Install = lazy(() => import("./pages/Install"));
const PublicReports = lazy(() => import("./pages/PublicReports"));
const ReportDetail = lazy(() => import("./pages/ReportDetail"));
const OrganisationSettings = lazy(() => import("./pages/OrganisationSettings"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
      refetchOnMount: false,
    },
  },
});

// Memoized auth guard
const AuthGuard = memo(({ 
  isAuthenticated, 
  redirectTo, 
  children 
}: { 
  isAuthenticated: boolean; 
  redirectTo: string; 
  children: ReactNode;
}) => {
  if (!isAuthenticated) return <Navigate to={redirectTo} replace />;
  return <>{children}</>;
});
AuthGuard.displayName = "AuthGuard";

const OldDealLink = () => <Navigate to={`/intelligence/${useParams().id}`} replace />;
const OldPremiumLink = () => {
  const paid = new URLSearchParams(useLocation().search).get("paid");
  return <Navigate to={`/intelligence?show=premium${paid ? `&paid=${encodeURIComponent(paid)}` : ""}`} replace />;
};
/** A deal opened without signing in: the Opportunities page asks for sign-in, then returns to the deal. */
const DealSignIn = () => <Navigate to={`/intelligence?deal=${useParams().id}`} replace />;

const App = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userEmail, setUserEmail] = useState<string>("");
  const [authLoading, setAuthLoading] = useState(true);
  const authRevisionRef = useRef(0);

  // Sync auth state with Supabase session so route guards reflect reality
  // immediately after sign-in / MFA / refresh, regardless of which login
  // page was used.
  useEffect(() => {
    let active = true;
    const initialSessionRevision = ++authRevisionRef.current;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      authRevisionRef.current += 1;
      setIsAuthenticated(!!session);
      setUserEmail(session?.user?.email ?? "");
      setAuthLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active || authRevisionRef.current !== initialSessionRevision) return;
      setIsAuthenticated(!!session);
      setUserEmail(session?.user?.email ?? "");
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleLogin = useCallback((email: string) => {
    authRevisionRef.current += 1;
    setAuthLoading(false);
    setIsAuthenticated(true);
    setUserEmail(email);
  }, []);

  const handleLogout = useCallback(() => {
    authRevisionRef.current += 1;
    setAuthLoading(false);
    setIsAuthenticated(false);
    setUserEmail("");
  }, []);

  // Persistent layout element — same instance reused across child routes
  const financeLayoutElement = authLoading ? (
    <PageLoader />
  ) : isAuthenticated ? (
    <FinanceLayout userEmail={userEmail} onLogout={handleLogout} />
  ) : (
    <Navigate to="/login" replace />
  );

  const businessLayoutElement = authLoading ? (
    <PageLoader />
  ) : isAuthenticated ? (
    <BusinessLayout userEmail={userEmail} onLogout={handleLogout} />
  ) : (
    <Navigate to="/login-business" replace />
  );

  const investorLayoutElement = authLoading ? (
    <PageLoader />
  ) : isAuthenticated ? (
    <InvestorLayout userEmail={userEmail} onLogout={handleLogout} />
  ) : (
    <Navigate to="/login-investor" replace />
  );

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <OldPagesOnly>
        <TooltipProvider>
          <EmbedBridge />
          {!isEmbedded && <PWAInstallPrompt />}
          <Toaster />
          <Sonner />
          <OfflineBanner />
          <PushBridge />
          <PageBoundary>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Public routes */}
              <Route path="/" element={isEmbedded ? <Navigate to="/intelligence" replace /> : <NativeHome authLoading={authLoading} isAuthenticated={isAuthenticated} fallback={<Index />} />} />
              <Route path="/install" element={<Install />} />
              <Route path="/login" element={<Login onLogin={handleLogin} />} />
              <Route path="/login-business" element={<LoginBusiness onLogin={handleLogin} />} />
              <Route path="/login-investor" element={<LoginInvestor onLogin={handleLogin} />} />
              <Route path="/login-crm" element={<LoginCRM onLogin={handleLogin} />} />
              <Route path="/login-jenrate" element={<LoginJenrate onLogin={handleLogin} />} />
              <Route path="/crm-standalone" element={
                !isAuthenticated ? <Navigate to="/login-crm" replace /> : <CRMStandalone userEmail={userEmail} onLogout={handleLogout} />
              } />
              <Route path="/jenrate" element={
                !isAuthenticated ? <Navigate to="/login-jenrate" replace /> : <JenrateStandalone userEmail={userEmail} onLogout={handleLogout} />
              } />
              <Route path="/opportunities" element={<Opportunities />} />
              <Route path="/opportunities/:refNumber" element={<OpportunityDetail />} />
              <Route path="/about-us" element={<Features />} />
              <Route path="/features" element={<Features />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/enterprise-data/:slug" element={<Suspense fallback={<PageLoader />}><EnterpriseDataCategory /></Suspense>} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/organisation" element={<OrganisationSettings />} />
              <Route path="/reports" element={<Suspense fallback={<PageLoader />}><PublicReports /></Suspense>} />
              <Route path="/reports/:id" element={<ReportDetail />} />
              <Route path="/research" element={<Suspense fallback={<PageLoader />}><PublicResearchHub /></Suspense>} />
              <Route path="/intelligence" element={<Suspense fallback={<PageLoader />}><PublicOpportunities /></Suspense>} />
              <Route path="/intelligence/:id" element={authLoading ? <PageLoader /> : isAuthenticated ? <Suspense fallback={<PageLoader />}><OpportunityDetailPage /></Suspense> : <DealSignIn />} />
              {/* Opportunities and premium reports left the investor platform on 2026-12-20. Old links and notifications still arrive here. */}
              <Route path="/investor/opportunities" element={<Navigate to="/intelligence" replace />} />
              <Route path="/investor/opportunities/:id" element={<OldDealLink />} />
              <Route path="/investor/premium-reports" element={<OldPremiumLink />} />
              <Route path="/subscription-success" element={<SubscriptionSuccess />} />
              <Route path="/payment-success" element={<PaymentSuccess />} />

              {/* ============ FINANCE PLATFORM — TEMPORARILY HIDDEN ============ */}
              {/* All /finance/* and legacy Finance routes redirect to the Investor platform. */}
              {/* Code, imports and pages are preserved on disk for future resurrection. */}
              <Route path="/finance/opportunities" element={<Navigate to="/intelligence" replace />} />
              <Route path="/finance/opportunities/:id" element={<OldDealLink />} />
              <Route path="/finance" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/finance/reports" element={<Suspense fallback={<PageLoader />}><PublicResearchHub /></Suspense>} />
              <Route path="/finance/investor-finder" element={<Navigate to="/investor/investor-finder" replace />} />
              <Route path="/finance/commentary" element={<Navigate to="/investor/commentary" replace />} />
              <Route path="/finance/portfolios" element={<Navigate to="/investor/portfolios" replace />} />
              <Route path="/finance/trends" element={<Navigate to="/investor/trends" replace />} />
              <Route path="/finance/ai-analyst" element={<Navigate to="/investor/ai-analyst" replace />} />
              <Route path="/finance/watchlists" element={<Navigate to="/investor/watchlists" replace />} />
              <Route path="/finance/screeners" element={<Navigate to="/investor/screeners" replace />} />
              <Route path="/finance/fund-database" element={<Navigate to="/investor/fund-database" replace />} />
              <Route path="/finance/stocks-crypto" element={<Navigate to="/investor/stocks-crypto" replace />} />
              <Route path="/finance/stocks-crypto-admin" element={<Navigate to="/investor/stocks-crypto" replace />} />
              <Route path="/finance/languages" element={<Navigate to="/investor/languages" replace />} />
              <Route path="/finance/featured-picks" element={<Navigate to="/investor/featured-picks" replace />} />
              <Route path="/finance/deal-flow" element={<Navigate to="/investor/deal-flow" replace />} />
              <Route path="/finance/discovery-engine" element={<Navigate to="/investor/discovery-engine" replace />} />
              <Route path="/finance/investor-segments" element={<Navigate to="/investor/investor-segments" replace />} />
              <Route path="/finance/news" element={<Navigate to="/investor/news" replace />} />
              <Route path="/finance-payroll" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/finance-crm" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/finance-crm/:id" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/finance-ai-generator" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/dashboard" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/clients" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/clients/:id" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/onboarding" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/practice" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/theodore" element={<Navigate to="/investor/ai-analyst" replace />} />
              <Route path="/calendar" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/market" element={<Navigate to="/investor/market-data" replace />} />
              <Route path="/compliance" element={<Navigate to="/investor/risk-compliance" replace />} />
              <Route path="/portfolio" element={<Navigate to="/investor/portfolios" replace />} />
              <Route path="/financial-planning" element={<Navigate to="/investor/tools" replace />} />
              <Route path="/financial-planning/new" element={<Navigate to="/investor/tools" replace />} />
              <Route path="/financial-planning/:id" element={<Navigate to="/investor/tools" replace />} />
              <Route path="/goals" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/investments" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/risk" element={<Navigate to="/investor/risk-compliance" replace />} />
              <Route path="/scenario" element={<Navigate to="/investor/tools" replace />} />
              <Route path="/analytics" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/security" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/automation-center" element={<Navigate to="/investor/dashboard" replace />} />
              <Route path="/settings" element={<Navigate to="/investor/dashboard" replace />} />



              <Route path="/chat" element={<Chat />} />

              <Route path="/document-editor" element={
                !isAuthenticated ? <Navigate to="/login" replace /> : <DocumentEditorPage />
              } />

              {/* ============ BUSINESS LAYOUT (persistent) ============ */}
              <Route element={businessLayoutElement}>
                <Route path="/business/dashboard" element={<Suspense fallback={<PageLoader />}><BusinessDashboard /></Suspense>} />
                <Route path="/business/projects" element={<Suspense fallback={<PageLoader />}><Projects /></Suspense>} />
                <Route path="/business/tasks" element={<Suspense fallback={<PageLoader />}><Tasks /></Suspense>} />
                <Route path="/business/chat" element={<Suspense fallback={<PageLoader />}><Chat /></Suspense>} />
                <Route path="/business/calendar" element={<Suspense fallback={<PageLoader />}><Calendar /></Suspense>} />
                <Route path="/business/planning" element={<Suspense fallback={<PageLoader />}><BusinessPlanning /></Suspense>} />
                <Route path="/business/analytics" element={<Suspense fallback={<PageLoader />}><AnalyticsDashboard /></Suspense>} />
                <Route path="/business/reports" element={<Suspense fallback={<PageLoader />}><BusinessReports /></Suspense>} />
                <Route path="/business/revenue" element={<Suspense fallback={<PageLoader />}><Revenue /></Suspense>} />
                <Route path="/business/team/profile" element={<Suspense fallback={<PageLoader />}><TeamProfile /></Suspense>} />
                <Route path="/business/team/chat" element={<Suspense fallback={<PageLoader />}><EnhancedTeamChat /></Suspense>} />
                <Route path="/business/messages" element={<Suspense fallback={<PageLoader />}><Messages /></Suspense>} />
                <Route path="/business/crm" element={<Suspense fallback={<PageLoader />}><CRM /></Suspense>} />
                <Route path="/business/crm/:id" element={<Suspense fallback={<PageLoader />}><CRMContactDetail /></Suspense>} />
                <Route path="/business/payroll" element={<Suspense fallback={<PageLoader />}><Payroll /></Suspense>} />
                <Route path="/business/security" element={<Suspense fallback={<PageLoader />}><Security /></Suspense>} />
                <Route path="/business/ai-generator" element={<Suspense fallback={<PageLoader />}><BusinessAIGenerator /></Suspense>} />
                <Route path="/business/settings" element={<Suspense fallback={<PageLoader />}><Settings /></Suspense>} />
                <Route path="/business/languages" element={<Suspense fallback={<PageLoader />}><BusinessLanguages /></Suspense>} />
                <Route path="/business/automation-center" element={<Suspense fallback={<PageLoader />}><AutomationCenter /></Suspense>} />
              </Route>

              <Route path="/business/team" element={
                !isAuthenticated ? <Navigate to="/login-business" replace /> : <TeamManagement />
              } />

              {/* ============ INVESTOR LAYOUT (persistent) ============ */}
              <Route element={investorLayoutElement}>
                <Route path="/investor/research" element={<Suspense fallback={<PageLoader />}><ResearchReportsPage /></Suspense>} />
                <Route path="/investor/stock-research" element={<Suspense fallback={<PageLoader />}><ResearchReportsPage lockAssetType="stock" title="Stock Research Reports" description="Full equity research reports for signed-in FlowPulse Investor users" /></Suspense>} />
                <Route path="/investor/crypto-research" element={<Suspense fallback={<PageLoader />}><ResearchReportsPage lockAssetType="crypto" title="Crypto Research Reports" description="Full digital asset research reports for signed-in FlowPulse Investor users" /></Suspense>} />
                <Route path="/investor/dashboard" element={<Suspense fallback={<PageLoader />}><InvestorDashboard /></Suspense>} />
                <Route path="/investor/analysis" element={<Suspense fallback={<PageLoader />}><AnalysisReports /></Suspense>} />
                <Route path="/investor/commentary" element={<Suspense fallback={<PageLoader />}><MarketCommentary /></Suspense>} />
                <Route path="/investor/portfolios" element={<Suspense fallback={<PageLoader />}><ModelPortfolios /></Suspense>} />
                <Route path="/investor/alerts" element={<Suspense fallback={<PageLoader />}><SignalsAlerts /></Suspense>} />
                <Route path="/investor/newsletters" element={<Suspense fallback={<PageLoader />}><Newsletters /></Suspense>} />
                <Route path="/investor/trends" element={<Suspense fallback={<PageLoader />}><BenchmarkingTrends /></Suspense>} />
                <Route path="/investor/portfolio-review" element={<Suspense fallback={<PageLoader />}><PortfolioReview /></Suspense>} />
                <Route path="/investor/crypto-alerts" element={<Suspense fallback={<PageLoader />}><CryptoAlerts /></Suspense>} />
                <Route path="/investor/crypto-alerts/settings" element={<Suspense fallback={<PageLoader />}><CryptoAlertSettings /></Suspense>} />
                <Route path="/investor/crypto-alerts/:asset" element={<Suspense fallback={<PageLoader />}><CryptoCoin /></Suspense>} />
                <Route path="/investor/notifications" element={<Suspense fallback={<PageLoader />}><NotificationSettingsPage /></Suspense>} />
                <Route path="/investor/screeners" element={<Suspense fallback={<PageLoader />}><ScreenersDiscovery /></Suspense>} />
                <Route path="/investor/ai-analyst" element={<Suspense fallback={<PageLoader />}><AIAnalyst /></Suspense>} />
                <Route path="/investor/learning" element={<Suspense fallback={<PageLoader />}><LearningHub /></Suspense>} />
                <Route path="/investor/market-data" element={<Suspense fallback={<PageLoader />}><MarketDataHub /></Suspense>} />
                <Route path="/investor/tools" element={<Suspense fallback={<PageLoader />}><ToolsCalculators /></Suspense>} />
                <Route path="/investor/risk-compliance" element={<Suspense fallback={<PageLoader />}><RiskCompliance /></Suspense>} />
                <Route path="/investor/watchlists" element={<Suspense fallback={<PageLoader />}><Watchlists /></Suspense>} />
                <Route path="/investor/languages" element={<Suspense fallback={<PageLoader />}><Languages /></Suspense>} />
                <Route path="/investor/fund-database" element={<Suspense fallback={<PageLoader />}><InvestorFundETFDatabase /></Suspense>} />
                <Route path="/investor/stocks-crypto" element={<Suspense fallback={<PageLoader />}><StocksCryptoDatabase /></Suspense>} />
                <Route path="/investor/featured-picks" element={<Suspense fallback={<PageLoader />}><InvestorFeaturedPicks /></Suspense>} />
                <Route path="/investor/tasks" element={<Suspense fallback={<PageLoader />}><InvestorTasks /></Suspense>} />
                <Route path="/investor/investor-finder" element={<Suspense fallback={<PageLoader />}><InvestorFinderOpportunities variant="investor" /></Suspense>} />
                <Route path="/investor/deal-flow" element={<Suspense fallback={<PageLoader />}><DealFlowIntelligence platform="investor" /></Suspense>} />
                <Route path="/investor/discovery-engine" element={<Suspense fallback={<PageLoader />}><InvestorDiscoveryEngine /></Suspense>} />
                <Route path="/investor/investor-segments" element={<Suspense fallback={<PageLoader />}><InvestorInvestorSegments /></Suspense>} />
              </Route>

              <Route path="/investor/news" element={<InvestorNews />} />

              {/* Research Reports */}
              <Route path="/research-reports" element={<ResearchReportsPage />} />
              <Route path="/report-generator" element={<OrchestratedReportsPage />} />

              {/* Admin */}
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/news" element={<AdminNews />} />

              <Route path="/recruitment" element={<Suspense fallback={<PageLoader />}><Recruitment /></Suspense>} />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          </PageBoundary>
        </TooltipProvider>
        </OldPagesOnly>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
