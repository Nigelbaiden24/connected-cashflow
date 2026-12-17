import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { type SourceCheck, siteFrom } from "@/lib/sourceCheck";

type Status = "review" | "verified" | "trusted" | "blocked";
interface Site { site: string; status: Status; company: string | null; checks: SourceCheck["checks"]; categories: string[]; example_url: string | null }

const CATEGORIES = ["real_estate", "land", "rent_to_rent", "rent_to_sa", "commodities", "alternatives", "esg", "fractional_pe_vc", "private_market_platforms", "capital_protected_notes", "thematics_packaged", "copy_trading", "royalties", "businesses", "mini_bonds", "timepieces", "fine_wine", "art", "collectibles", "luxury_assets", "entertainment_finance", "insurance_investments", "sports_investments"];
const human = (c: string) => { const t = c.replace(/_/g, " "); return (t.charAt(0).toUpperCase() + t.slice(1)).replace("Esg", "ESG").replace("pe vc", "PE and VC").replace("to sa", "to serviced accommodation"); };
const SELLER: Record<string, [string, string]> = {
  known: ["Established platform", "border-sky-300 bg-sky-50 text-sky-800"], trusted: ["Approved by you", "border-emerald-300 bg-emerald-50 text-emerald-800"], verified: ["Company checked", "border-emerald-300 bg-emerald-50 text-emerald-800"],
};

export function SellerBadge({ check }: { check?: SourceCheck | null }) {
  const s = check && SELLER[check.status];
  return s ? <Badge variant="outline" className={`text-[10px] ${s[1]}`}>{s[0]}</Badge> : null;
}

function Checks({ items }: { items: SourceCheck["checks"] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((c) => (
        <li key={c.label} className="flex gap-2 text-sm text-muted-foreground">
          {c.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-label="Passed" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-label="Not passed" />}
          <span className="min-w-0 break-words"><span className="font-medium text-foreground">{c.label}:</span> {c.detail}</span>
        </li>
      ))}
    </ul>
  );
}

export function SellerChecks({ check }: { check?: SourceCheck | null }) {
  if (!check || !SELLER[check.status]) return null;
  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">{check.company ?? check.site}<SellerBadge check={check} /></div>
      {check.checks.length > 0 && <Checks items={check.checks} />}
      <p className="text-xs text-muted-foreground">This is about the company running the website. It doesn't show that the deal or its seller is sound.</p>
    </div>
  );
}

const TABS: [string, Status[]][] = [["Needs your decision", ["review"]], ["In use", ["verified", "trusted"]], ["Blocked", ["blocked"]]];

export function SourcingSites() {
  const [sites, setSites] = useState<Site[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [tab, setTab] = useState(0);
  const [busy, setBusy] = useState("");
  const [address, setAddress] = useState("");
  const [category, setCategory] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("sourcing_sites" as any).select("site,status,company,checks,categories,example_url").order("updated_at", { ascending: false }).limit(500);
    setMissing(!!error); setSites(((data as any[]) ?? []) as Site[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  const decide = async (site: string, status: Status, categories?: string[]) => {
    setBusy(site);
    const { data: { user } } = await supabase.auth.getUser(), now = new Date().toISOString();
    const { error } = await supabase.from("sourcing_sites" as any).upsert({ site, status, ...(categories ? { categories } : {}), decided_by: user?.id ?? null, decided_at: now, updated_at: now } as any, { onConflict: "site" });
    setBusy("");
    if (error) { toast.error("That couldn't be saved. Try again."); return false; }
    toast.success(status === "trusted" ? `${site} will be searched from the next run.` : status === "blocked" ? `${site} won't be used again.` : `Deals from ${site} are on hold.`);
    await load(); return true;
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const site = siteFrom(address);
    if (!site) return toast.error("Enter a website address, such as example.co.uk.");
    if (!category) return toast.error("Choose what this site sells.");
    const have = sites?.find((s) => s.site === site);
    if (await decide(site, "trusted", [...new Set([...(have?.categories ?? []), category])])) { setAddress(""); setTab(1); }
  };

  const shown = (sites ?? []).filter((s) => TABS[tab]![1].includes(s.status));
  return (
    <Card className="border-border bg-card p-5">
      <h3 className="flex items-center gap-2 font-semibold text-foreground"><ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />Companies found while sourcing</h3>
      <p className="mt-1 max-w-3xl text-sm text-muted-foreground">The scraper already searches established platforms. When it finds a company beyond those, it checks who runs the site. Deals are held until the company passes or you approve it.</p>
      {missing ? <p className="mt-4 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Not set up yet. The sourcing sites database update needs to be applied.</p> : (
        <>
          <form onSubmit={add} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Input value={address} onChange={(e) => setAddress(e.target.value)} aria-label="Website address" placeholder="Add a site you trust, such as example.co.uk" className="bg-card sm:max-w-xs" />
            <Select value={category} onValueChange={setCategory}><SelectTrigger aria-label="What it sells" className="bg-card sm:w-56"><SelectValue placeholder="What it sells" /></SelectTrigger><SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{human(c)}</SelectItem>)}</SelectContent></Select>
            <Button type="submit" variant="outline" disabled={!!busy}>Add site</Button>
          </form>
          <div className="mt-4 flex flex-wrap gap-1" role="group" aria-label="Show">
            {TABS.map(([name, st], i) => <Button key={name} size="sm" variant={tab === i ? "secondary" : "ghost"} aria-pressed={tab === i} onClick={() => setTab(i)}>{name} ({(sites ?? []).filter((s) => st.includes(s.status)).length})</Button>)}
          </div>
          {sites === null ? <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin text-muted-foreground" aria-label="Loading" /> : !shown.length ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{["No companies are waiting for you.", "No extra companies are in use yet.", "You haven't blocked any sites."][tab]}</p>
          ) : (
            <ul className="mt-2 max-h-[480px] divide-y divide-border overflow-y-auto">
              {shown.map((s) => (
                <li key={s.site} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div>
                      <a href={s.example_url ?? `https://${s.site}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-foreground hover:underline">{s.site}<ExternalLink className="h-3 w-3" aria-hidden="true" /></a>
                      <p className="text-sm text-muted-foreground">{[s.company, s.categories.map(human).join(", ")].filter(Boolean).join(". ")}</p>
                    </div>
                    {s.checks?.length > 0 && <Checks items={s.checks} />}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {s.status !== "trusted" && s.status !== "verified" && <Button size="sm" disabled={busy === s.site} onClick={() => decide(s.site, "trusted")}>Approve</Button>}
                    {s.status !== "blocked" && <Button size="sm" variant="outline" disabled={busy === s.site} onClick={() => decide(s.site, "blocked")}>Block</Button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}
