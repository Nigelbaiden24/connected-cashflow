import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Loader2, RefreshCw, Scale, Sparkles } from "lucide-react";
import { toast } from "sonner";

// Categories on Opportunity Intelligence › Live Deal Alerts.
export const LIVE_DEAL_CATEGORIES: Record<string, string> = {
  real_estate: "Real Estate", land: "Land", rent_to_rent: "Rent to Rent", rent_to_sa: "Rent to SA",
  commodities: "Commodities", alternatives: "Alternatives", esg: "ESG & Impact", fractional_pe_vc: "Fractional PE/VC",
  private_market_platforms: "Private Markets", capital_protected_notes: "Capital-Protected Notes",
  thematics_packaged: "Thematics", copy_trading: "Copy Trading", royalties: "Royalties", businesses: "Businesses",
  mini_bonds: "Mini Bonds", timepieces: "Timepieces", fine_wine: "Fine Wine", art: "Art", collectibles: "Collectibles",
  luxury_assets: "Luxury Assets", entertainment_finance: "Entertainment Finance",
  insurance_investments: "Insurance-Based", sports_investments: "Sports",
};

type Row = { category: string; price: number | null; created_at: string; product_details: any };
type Basis = "source" | "estimate" | "none" | "todo";
/** Prices older than this are checked again. The same limit is used in opportunity-reprice. */
const STALE = 30 * 86_400_000;
const isDue = (r: Row) => r.product_details?.price_basis !== "admin_entered" && !(r.price && !r.product_details?.price_basis) && !(r.product_details?.price_checked_at && Date.now() - Date.parse(r.product_details.price_checked_at) < STALE);

function basisOf(r: Row): Basis {
  const b = r.product_details?.price_basis ?? "";
  if (!r.price) return r.product_details?.price_checked_at ? "none" : "todo";
  if (b === "source_stated" || b === "admin_entered") return "source";
  return b === "verified_comparables" ? "estimate" : "todo";
}

/** Coverage per Live Deal Alert category and pricing quality, with re-pricing. */
export function OpportunityPricingPanel() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [progress, setProgress] = useState<{ checked: number; priced: number; left: number } | null>(null);
  const stop = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("opportunity_products")
      .select("category,price,created_at,product_details").in("status", ["active", "draft"]).limit(5000);
    if (error) toast.error(error.message);
    setRows((data ?? []) as Row[]);
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const stats = useMemo(() => {
    const per: Record<string, { total: number; fresh: number; source: number; estimate: number; none: number; todo: number }> = {};
    const weekAgo = Date.now() - 7 * 86_400_000;
    for (const key of Object.keys(LIVE_DEAL_CATEGORIES)) per[key] = { total: 0, fresh: 0, source: 0, estimate: 0, none: 0, todo: 0 };
    for (const r of rows) {
      const p = per[r.category];
      if (!p) continue;
      p.total++;
      if (new Date(r.created_at).getTime() > weekAgo) p.fresh++;
      p[basisOf(r)]++;
    }
    const all = Object.values(per).reduce((a, p) => ({
      total: a.total + p.total, source: a.source + p.source, estimate: a.estimate + p.estimate, none: a.none + p.none, todo: a.todo + p.todo,
    }), { total: 0, source: 0, estimate: 0, none: 0, todo: 0 });
    return { per, all, empty: Object.entries(per).filter(([, p]) => p.total === 0).map(([k]) => k) };
  }, [rows]);

  const due = useMemo(() => rows.filter(isDue).length, [rows]);

  // Four deals at a time until none are left, the limit is reached or Stop is pressed.
  const reprice = async () => {
    setConfirm(false); setBusy(true); stop.current = false;
    let checked = 0, priced = 0, misses = 0;
    try {
      while (!stop.current) {
        const { data, error } = await supabase.functions.invoke("opportunity-reprice", { body: { limit: 4 } });
        const r = data as { error?: string; paused?: string | null; processed: number; priced: number; remaining: number } | null;
        if (error || !r || r.error) throw new Error(r?.error ?? error?.message ?? "The pricing service didn't answer.");
        checked += r.processed; priced += r.priced; setProgress({ checked, priced, left: r.remaining });
        if (r.paused) { toast.warning(`${r.paused} ${checked} deals were checked.`); break; }
        misses = r.processed ? 0 : misses + 1;
        if (!r.remaining || misses > 1) break;
      }
      toast.success(`${checked} deals checked, ${priced} with a confirmed price.`);
    } catch (e) {
      toast.error(`${(e as Error).message} ${checked} deals were checked first.`);
    } finally {
      setBusy(false); setProgress(null); await load();
    }
  };

  const pct = (n: number) => (stats.all.total ? Math.round((n / stats.all.total) * 100) : 0);

  return (
    <Card className="rounded-3xl border-border p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-semibold"><Scale className="h-5 w-5 text-cyan-600" /> Live Deal Alerts: coverage & pricing</h3>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            A price stated on the item's own page is used as given. Otherwise it needs at least three confirmed prices of similar items. With neither, investors see "Price not confirmed".
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={load} disabled={loading}><RefreshCw className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh</Button>
          <Button size="sm" onClick={() => setConfirm(true)} disabled={busy || due === 0}>
            {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1.5 h-4 w-4" />}
            {busy ? `Checked ${progress?.checked ?? 0}, ${progress?.priced ?? 0} priced` : `Find prices for ${due}`}
          </Button>
          {busy && <Button variant="outline" size="sm" onClick={() => { stop.current = true; }}>Stop</Button>}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "Stated price", n: stats.all.source, tone: "text-emerald-600" },
          { label: "From similar sales", n: stats.all.estimate, tone: "text-sky-600" },
          { label: "No price found", n: stats.all.none, tone: "text-amber-600" },
          { label: "Not checked yet", n: stats.all.todo, tone: "text-rose-600" },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border bg-muted p-4">
            <p className="text-xs text-muted-foreground">{k.label}</p>
            <p className={`mt-1 text-2xl font-semibold tabular-nums ${k.tone}`}>{k.n}<span className="ml-1 text-xs font-normal text-muted-foreground">{pct(k.n)}%</span></p>
          </div>
        ))}
      </div>

      {stats.empty.length > 0 && !loading && (
        <p className="mt-4 text-sm text-amber-700">
          No live deals yet in: {stats.empty.map((k) => LIVE_DEAL_CATEGORIES[k]).join(", ")}.
        </p>
      )}

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Object.entries(LIVE_DEAL_CATEGORIES).map(([key, label]) => {
          const p = stats.per[key];
          const priced = p.total ? Math.round(((p.source + p.estimate) / p.total) * 100) : 0;
          return (
            <div key={key} className="flex items-center justify-between rounded-xl border px-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium">{label}</p>
                <p className="text-[11px] text-muted-foreground">{p.total} live · {p.fresh} this week</p>
              </div>
              <Badge variant="outline" className={p.total === 0 ? "border-rose-200 text-rose-600" : priced >= 80 ? "border-emerald-200 text-emerald-700" : "border-amber-200 text-amber-700"}>
                {p.total === 0 ? "empty" : `${priced}% priced`}
              </Badge>
            </div>
          );
        })}
      </div>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Find prices for {due} deals?</AlertDialogTitle>
            <AlertDialogDescription>
              Each deal uses 1 to 8 web reads and 1 or 2 AI calls, which count towards the daily limits. It works through four at a
              time while this page stays open, and you can stop at any point. Investors see new prices straight away.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={reprice}>Find prices</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
