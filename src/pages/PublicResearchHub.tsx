import { BrandName } from "@/components/brand/BrandName";
import { useEffect, useState, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  TrendingUp,
  Coins,
  Gem,
  ArrowRight,
  Loader2,
  FileText,
  ArrowLeft,
} from "lucide-react";
import flowpulseLogo from "@/assets/flowpulse-logo.png";
import { PremiumReports } from "@/components/research/PremiumReports";
import { ThemeCover } from "@/components/research/ThemeCover";
import { ReportList } from "@/components/research/ReportList";
import { usePremiumReports } from "@/lib/premiumReports";
import { selectLibrary, themeOf } from "../../supabase/functions/_shared/reportLibrary";
import { ResearchAuthDialog } from "@/components/research/ResearchAuthDialog";
import { ResearchReportReader } from "@/components/research/ResearchReportReader";
import { HomepageNavLinks } from "@/components/home/HomepageNavLinks";
import { PreviewBar, ReportPaywallDialog, VaultPaywall, type PreviewImage, type Viewer } from "@/components/research/ResearchPaywall";
import { applyPaywall, resolveViewer } from "@/lib/researchAccess";

interface PublicResearchPreview {
  id: string;
  asset_type: "stock" | "crypto";
  title: string;
  ticker: string | null;
  excerpt: string | null;
  ai_score: number | null;
  ai_tags: string[] | null;
  reading_time_minutes: number | null;
  author_name: string | null;
  page_count: number | null;
  report_date: string | null;
  promoted_at: string | null;
  created_at: string;
  first_page_title: string;
  first_page_html: string;
  teaser?: string | null;
  locked?: boolean;
  preview_images?: PreviewImage[];
}

type Tab = "stock" | "crypto" | "premium";

interface PublicResearchHubProps {
  initialTab?: "stock" | "crypto";
  platformAccess?: boolean;
}

export default function PublicResearchHub({ initialTab = "stock", platformAccess = false }: PublicResearchHubProps = {}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();

  const [reports, setReports] = useState<PublicResearchPreview[]>([]);
  // Who may read full reports is decided by the server (admins and Investor subscribers).
  const [viewer, setViewer] = useState<Viewer>({ signed_in: false, can_read: false });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>(initialTab);
  const premium = usePremiumReports(user?.id, !authLoading);
  const hasPremium = !!premium.data?.reports.length;
  const [authOpen, setAuthOpen] = useState(false);
  const [authRedirect, setAuthRedirect] = useState<string | undefined>();
  const [authReportTitle, setAuthReportTitle] = useState<string | undefined>();
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [readerOpen, setReaderOpen] = useState(false);
  const [readerReportId, setReaderReportId] = useState<string | null>(null);
  const [paywallId, setPaywallId] = useState<string | null>(null);
  const canRead = platformAccess || viewer.can_read;
  const signedIn = viewer.signed_in || !!user;

  useEffect(() => { setTab(initialTab); }, [initialTab]);

  // Reload whenever the signed-in user changes, so access follows the session.
  useEffect(() => {
    if (authLoading) return;
    let live = true;
    (async () => {
      setLoading(true);
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      const { data, error } = await supabase.functions.invoke("public-research-previews", {
        body: { asset_types: ["stock", "crypto"], limit: 500 },
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      });
      if (!live) return;
      if (error) {
        console.error("Error loading research previews:", error);
        setReports([]);
      } else {
        const v = await resolveViewer(data?.viewer as Viewer | undefined);
        if (!live) return;
        const list = (data?.reports ?? []) as PublicResearchPreview[];
        // The API sends the chosen reports. Until that version is live, the same rule is applied here.
        setReports(applyPaywall(data?.curated ? list : selectLibrary(list), v));
        setViewer(v);
      }
      setLoading(false);
    })();
    return () => { live = false; };
  }, [authLoading, user?.id]);

  // Deep link: /research?id=…&asset=… opens the report, or its paywall.
  useEffect(() => {
    if (loading) return;
    const params = new URLSearchParams(location.search);
    const asset = params.get("asset");
    if (asset === "stock" || asset === "crypto" || asset === "premium") setTab(asset);
    const id = params.get("id");
    if (!id) return;
    if (canRead) { setPaywallId(null); setReaderReportId(id); setReaderOpen(true); }
    else if (reports.some((r) => r.id === id)) setPaywallId(id);
  }, [loading, canRead, location.search, reports]);

  const filtered = useMemo(() => reports.filter((r) => r.asset_type === tab), [reports, tab]);
  // Three covers for the banner, each from a different theme.
  const covers = useMemo(() => { const seen = new Set<string>(); return filtered.filter((r) => !seen.has(themeOf(r)) && !!seen.add(themeOf(r))).slice(0, 3); }, [filtered]);
  const paywallReport = useMemo(() => reports.find((r) => r.id === paywallId) ?? null, [reports, paywallId]);

  const openAuth = (redirect?: string, title?: string, mode: "signin" | "signup" = "signin") => {
    setAuthRedirect(redirect);
    setAuthReportTitle(title);
    setAuthMode(mode);
    setAuthOpen(true);
  };
  const subscribe = () => navigate("/pricing?from=research");

  const handleOpen = (r: PublicResearchPreview) => {
    navigate(`/research?id=${r.id}&asset=${r.asset_type}`, { replace: true });
    if (canRead) { setReaderReportId(r.id); setReaderOpen(true); }
    else setPaywallId(r.id);
  };

  const closeOverlay = () => navigate("/research" + (tab ? `?asset=${tab}` : ""), { replace: true });

  // After signing in the list reloads; the deep-link effect then opens the
  // report for subscribers or the paywall (with an upgrade offer) for others.
  const handleAuthenticated = () => { setAuthOpen(false); };

  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-amber-400/30">
      {/* Ambient gradient backdrop */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_0%,rgba(99,102,241,0.08),transparent_70%),radial-gradient(40%_45%_at_100%_100%,rgba(251,191,36,0.07),transparent_70%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(0,0,0,0.03)_1px,transparent_0)] [background-size:24px_24px]" />
      </div>

      {/* Header */}
      <header className="fp-site-header sticky top-0 z-30 border-b border-slate-200 bg-white/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between relative">
          <button onClick={() => navigate("/")} className="flex items-center gap-2.5">
            <img src={flowpulseLogo} alt="FlowPulse" className="h-8" />
            <BrandName className="font-semibold tracking-tight text-slate-900" />
            <Badge variant="outline" className="ml-2 hidden border-slate-200 text-[10px] sm:inline-flex uppercase tracking-widest text-slate-500">
              Research
            </Badge>
          </button>
          <HomepageNavLinks />
          <div className="flex items-center gap-2">
            {canRead && (
              <Button
                variant="outline"
                className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/investor/dashboard"))}
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
              </Button>
            )}
            {!canRead && (
              <>
                {!signedIn && (
                  <Button variant="ghost" className="text-slate-600 hover:text-slate-900 hover:bg-slate-100" onClick={() => openAuth(undefined, undefined, "signin")}>
                    Sign in
                  </Button>
                )}
                <Button className="bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 hover:from-amber-300 hover:to-amber-400 font-semibold" onClick={subscribe}>
                  {signedIn ? "Upgrade" : "Subscribe"} <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Tabs + Grid */}
      <section className="container mx-auto px-4 pb-24 pt-6">
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="w-full">
          <div className="relative mb-6 overflow-hidden rounded-2xl bg-[linear-gradient(120deg,#0b1533,#1b2a6b_55%,#0e6a86)] px-5 py-6 text-white sm:px-8 sm:py-8">
            <div aria-hidden className="pointer-events-none absolute -right-2 -top-3 hidden gap-3 lg:flex">
              {covers.map((r, i) => <ThemeCover key={r.id} title={r.title} theme={themeOf(r)} label={r.ticker} className={`h-40 w-[7.6rem] rotate-6 ${["mt-12", "mt-4", "mt-16"][i]}`} />)}
            </div>
            <h1 className="relative text-2xl font-semibold tracking-tight sm:text-3xl">Research reports</h1>
            <p className="relative mt-1.5 max-w-md text-sm text-white/85">Companies and digital assets, grouped by theme.</p>
            <TabsList className="relative mt-5 h-auto max-w-full flex-wrap justify-start gap-1 bg-white/[0.12] p-1">
              {([["stock", "Stocks", TrendingUp], ["crypto", "Crypto", Coins], ...(hasPremium || tab === "premium" ? [["premium", "Premium", Gem] as const] : [])] as const).map(([value, label, Icon]) => (
                <TabsTrigger key={value} value={value} className="rounded-md px-4 py-2.5 text-white/90 hover:text-white data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm sm:px-6">
                  <Icon className="mr-2 h-4 w-4" /> {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          {(["stock", "crypto"] as const).map((t) => (
            <TabsContent key={t} value={t}>
              {authLoading || loading ? (
                <div className="flex items-center justify-center py-24">
                  <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
                </div>
              ) : filtered.length === 0 ? (
                <Card className="border-slate-200 bg-slate-50">
                  <CardContent className="py-20 text-center">
                    <FileText className="h-12 w-12 mx-auto text-slate-400 mb-3" />
                    <p className="text-slate-500">No {t} reports published yet.</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="relative">
                  <ReportList reports={filtered} asset={t} locked={!canRead} onOpen={handleOpen} />

                  {!canRead && (
                    <VaultPaywall
                      assetLabel={t === "stock" ? "equity" : "digital asset"}
                      reportCount={filtered.length}
                      sample={[...filtered].sort((a, b) => (b.ai_score ?? 0) - (a.ai_score ?? 0))[0]}
                      signedIn={signedIn}
                      onSubscribe={subscribe}
                      onSignIn={() => openAuth(undefined, undefined, "signin")}
                    />
                  )}
                </div>
              )}
            </TabsContent>
          ))}
          <TabsContent value="premium">
            {hasPremium ? (
              <PremiumReports data={premium.data!} paidId={new URLSearchParams(location.search).get("paid")} onSignIn={() => openAuth("/research?asset=premium")} onChanged={() => void premium.refetch()} />
            ) : premium.isPending ? (
              <Loader2 className="mx-auto my-24 h-8 w-8 animate-spin text-amber-500" />
            ) : (
              <p className="py-20 text-center text-slate-500">{premium.isError ? "Premium reports couldn't be loaded. Please try again later." : "There are no premium reports for sale at the moment."}</p>
            )}
          </TabsContent>
        </Tabs>
        <p className="mt-10 text-center text-sm text-slate-500">Research is for information only and is not personal investment advice. The value of investments can fall as well as rise.</p>
      </section>

      {!authLoading && !loading && !canRead && !authOpen && !paywallId && tab !== "premium" && (
        <PreviewBar signedIn={signedIn} onSubscribe={subscribe} onSignIn={() => openAuth(undefined, undefined, "signin")} />
      )}

      <ReportPaywallDialog
        report={paywallReport}
        viewer={{ signed_in: signedIn, can_read: canRead }}
        open={!!paywallReport}
        onOpenChange={(v) => { if (!v) { setPaywallId(null); closeOverlay(); } }}
        onSignIn={() => openAuth(paywallReport ? `/research?id=${paywallReport.id}&asset=${paywallReport.asset_type}` : undefined, paywallReport?.title, "signin")}
      />

      <ResearchReportReader
        open={readerOpen && canRead}
        onOpenChange={(v) => { setReaderOpen(v); if (!v) closeOverlay(); }}
        reportId={readerReportId}
        isAuthed={canRead}
        onRequestAuth={subscribe}
      />

      <ResearchAuthDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        redirectPath={authRedirect}
        reportTitle={authReportTitle}
        initialMode={authMode}
        onAuthenticated={handleAuthenticated}
      />

    </div>
  );
}
