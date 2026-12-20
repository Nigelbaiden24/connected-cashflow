import { useState } from "react";
import { Check, ExternalLink, EyeOff, Folder as FolderIcon, FolderOpen, Loader2, Scale, Search, TrendingUp, X } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Folder } from "@/components/admin/DealPackages";
import { LIVE_DEAL_CATEGORIES } from "@/components/admin/OpportunityPricingPanel";
import { ScrapeItemView } from "@/components/admin/ScrapeItemView";
import { SellerBadge, SellerChecks } from "@/components/admin/SourcingSites";
import { analyseStrategy, approveDeal, findPrice, needsClearance, price, rejectDeal, takeOffSite, type Assessment, type Deal, type DealFlow as Flow, type VerdictWord } from "@/lib/agentDesk";
import { createPackage } from "@/lib/dealPackages";
import { cn } from "@/lib/utils";
import { RatingBadge, StrategyView, TargetsButton } from "./StrategyView";

export const categoryName = (c: string) => LIVE_DEAL_CATEGORIES[c] ?? c.replace(/_/g, " ");
const WORD: Record<VerdictWord, string> = { pursue: "Pursue", hold: "Hold", reject: "Reject" };
export const Verdict = ({ v }: { v: VerdictWord }) => <span className={cn("ag-verdict", `is-${v}`)}>{WORD[v]}</span>;
const STAGES = [
  ["approve", "To approve", "Nothing is waiting. Deals the agent and the scraper find appear here for you to approve."],
  ["live", "On the site", "Deals you approve appear here and on the Stanford Berkswell opportunities page."],
  ["off", "Not on the site", "Nothing here. Earlier deals, and any you take off the site, are kept here."],
] as const;
export type Stage = (typeof STAGES)[number][0];

/** Where the asking price sits against the comparable sales the agent confirmed. */
function RangeBar({ a }: { a: Assessment }) {
  if (!a.range) return null;
  const { low, mid, high } = a.range, min = Math.min(low, a.price || low) * 0.95, max = Math.max(high, a.price || high) * 1.05, at = (n: number) => `${((n - min) / (max - min || 1)) * 100}%`;
  return (
    <div role="img" aria-label={`Comparable range ${price(low, a.currency)} to ${price(high, a.currency)}${a.price ? `, asking ${price(a.price, a.currency)}` : ""}`} className="space-y-1.5">
      <div className="relative h-2 rounded-full bg-muted">
        <span className="absolute inset-y-0 rounded-full bg-primary/35" style={{ left: at(low), right: `calc(100% - ${at(high)})` }} />
        <span className="absolute inset-y-0 w-0.5 bg-primary" style={{ left: at(mid) }} />
        {a.price > 0 && <span className="absolute -top-1 h-4 w-1 rounded-full bg-foreground" style={{ left: at(a.price) }} />}
      </div>
      <p className="text-xs text-muted-foreground">Comparables {price(low, a.currency)} to {price(high, a.currency)}, middle {price(mid, a.currency)}{a.against_middle ? `. Asking price is ${a.against_middle} against the middle` : ""}</p>
    </div>
  );
}
function AssessmentView({ a }: { a: Assessment }) {
  const List = ({ title, items }: { title: string; items?: string[] }) => items?.length ? <div><h4 className="text-sm font-semibold">{title}</h4><ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{items.map((x) => <li key={x}>{x}</li>)}</ul></div> : null;
  return (
    <section className="space-y-4 rounded-xl border p-4">
      <div className="flex flex-wrap items-center gap-3"><h3 className="font-semibold">Agent's verdict</h3><Verdict v={a.verdict} /><span className="text-xs text-muted-foreground">{new Date(a.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span></div>
      <p className="text-sm">{a.summary}</p><RangeBar a={a} />
      <List title="Why it isn't a clear buy" items={a.lowered} /><List title="Reasons" items={a.reasons} /><List title="Red flags" items={a.red_flags} /><List title="Confirm before buying" items={a.missing} />
      {a.comps?.length > 0 && <div className="overflow-x-auto"><h4 className="mb-1 text-sm font-semibold">Comparable prices</h4><table className="w-full text-left text-sm"><thead><tr className="border-b text-xs text-muted-foreground"><th className="py-1.5 pr-3 font-medium">Item</th><th className="pr-3 font-medium">Price</th><th className="pr-3 font-medium">Type</th><th className="pr-3 font-medium">Date</th><th className="font-medium">Source</th></tr></thead>
        <tbody>{a.comps.map((c, i) => <tr key={i} className="border-b last:border-0"><td className="py-2 pr-3">{c.item}</td><td className="whitespace-nowrap pr-3 tabular-nums">{price(c.price, c.currency)}</td><td className="pr-3 capitalize">{c.basis}</td><td className="whitespace-nowrap pr-3">{c.date || "Not given"}</td><td><a href={c.url} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">Open</a></td></tr>)}</tbody></table></div>}
    </section>
  );
}

/** The picture on the front of a deal's folder. */
function Cover({ d, className }: { d: Deal; className?: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className={cn("relative block overflow-hidden bg-muted", className)}>
      {d.image && !broken ? <img src={d.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="absolute inset-0 h-full w-full object-cover" /> : <FolderIcon className="absolute inset-0 m-auto h-8 w-8 text-muted-foreground/60" aria-hidden />}
      {d.image && d.drawn && !broken && <span className="absolute bottom-1 left-1 rounded bg-black/65 px-1.5 py-0.5 text-[10px] text-white">Illustration</span>}
    </span>
  );
}

interface Props { flow: Flow | null; error?: boolean; compact?: boolean; stage: Stage; onStage: (s: Stage) => void; onAsk: (prompt: string) => void; onChanged: () => void; busyAgent?: boolean }
export const assessPrompt = (ds: Deal[]) => ds.length === 1 ? `Assess this deal and record your verdict: ${ds[0]!.title} (deal_id ${ds[0]!.id})` : `Assess these deals and record a verdict on each:\n${ds.map((d) => `- ${d.title} (deal_id ${d.id})`).join("\n")}`;

type Confirm = { deal: Deal; act: "approve" | "reject" };

/** The one queue of deals, each shown as a folder: what's waiting for approval, what's on the site, and what isn't. */
export function DealFlow({ flow, error, compact, stage, onStage, onAsk, onChanged, busyAgent }: Props) {
  const [open, setOpen] = useState<{ deal: Deal; tab: "deal" | "documents" } | null>(null), [busy, setBusy] = useState(""), [confirm, setConfirm] = useState<Confirm | null>(null), [cleared, setCleared] = useState(false), [withFolder, setWithFolder] = useState(false);
  const [category, setCategory] = useState(""), [q, setQ] = useState(""), [pricing, setPricing] = useState<string | null>(null), [planning, setPlanning] = useState<string | null>(null), [onTarget, setOnTarget] = useState(false);
  const ask = (c: Confirm) => { setCleared(false); setWithFolder(false); setConfirm(c); };
  const run = async (d: Deal, work: () => Promise<string>) => {
    setBusy(d.id);
    try { toast.success(await work()); setOpen(null); onChanged(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(""); }
  };
  const decide = ({ deal, act }: Confirm, docs: boolean) => run(deal, async () => {
    if (act === "reject") { await rejectDeal(deal); return "Rejected."; }
    const id = await approveDeal(deal);
    if (docs) await createPackage(id).catch((e: Error) => toast.error(`The deal is posted, but its documents weren't started: ${e.message}`));
    return "Approved. It's on the opportunities page.";
  });
  const all = flow?.[stage] ?? [], cats = [...new Set(all.map((d) => d.category).filter(Boolean))].sort();
  const rows = compact ? all.slice(0, 25) : all.filter((d) => (!onTarget || d.strategy?.rating === "above" || d.strategy?.rating === "average") && (!category || d.category === category) && (!q || `${d.title} ${d.summary ?? ""} ${d.tags.join(" ")}`.toLowerCase().includes(q.toLowerCase())));
  const unjudged = stage === "approve" ? rows.filter((d) => !d.assessment) : [];
  const lookUp = async (d: Deal) => {
    setPricing(d.id);
    try { const r = await findPrice(d.id); (r.found ? toast.success : toast.info)(r.text); setOpen(null); onChanged(); }
    catch (e) { toast.error((e as Error).message); } finally { setPricing(null); }
  };
  const plan = async (d: Deal) => {
    setPlanning(d.id);
    try { toast.success(await analyseStrategy(d.id)); setOpen(null); onChanged(); }
    catch (e) { toast.error((e as Error).message); } finally { setPlanning(null); }
  };
  const approve = (d: Deal, label: string) => <button type="button" className="cal-pill cal-pill-primary" disabled={busy === d.id} onClick={() => ask({ deal: d, act: "approve" })}>{busy === d.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}{label}</button>;
  const actions = (d: Deal) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {d.kind !== "live" ? approve(d, "Approve") : stage === "off" ? approve(d, "Post to site") : <button type="button" className="cal-pill" disabled={busy === d.id} onClick={() => void run(d, async () => { await takeOffSite(d); return "Taken off the site."; })}>{busy === d.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <EyeOff className="h-3.5 w-3.5" />}Take off site</button>}
      {d.kind !== "live" && <button type="button" className="cal-pill" disabled={busy === d.id} onClick={() => ask({ deal: d, act: "reject" })}><X className="h-3.5 w-3.5" />Reject</button>}
      {d.kind !== "live" && !d.assessment && <button type="button" className="cal-pill" disabled={busyAgent} onClick={() => { setOpen(null); onAsk(assessPrompt([d])); }}><Scale className="h-3.5 w-3.5" />Assess</button>}
      {!!d.price && !d.strategy && <button type="button" className="cal-pill" disabled={!!planning} onClick={() => void plan(d)}>{planning === d.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <TrendingUp className="h-3.5 w-3.5" />}{planning === d.id ? "Analysing" : "Analyse"}</button>}
      {!d.price && <button type="button" className="cal-pill" disabled={!!pricing} onClick={() => void lookUp(d)}>{pricing === d.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}{pricing === d.id ? "Finding price" : "Find price"}</button>}
    </div>
  );
  const target = confirm?.deal, regulated = !!target && confirm?.act === "approve" && needsClearance(target), deal = open?.deal;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={cn("flex flex-wrap items-center gap-2", compact ? "px-3 pb-2" : "pb-4")}>
        <div className="cal-seg max-w-full overflow-x-auto" role="group" aria-label="Stage">{STAGES.map(([k, label]) => <button key={k} type="button" aria-pressed={stage === k} data-on={stage === k || undefined} className={cn("whitespace-nowrap", compact && "!px-2", stage === k && "is-on")} onClick={() => { onStage(k); setCategory(""); }}>{label} <span className="tabular-nums opacity-70">{flow?.[k].length ?? ""}</span></button>)}</div>
        {!compact && <>
          <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search deals" placeholder="Search deals" className="ag-field min-w-[10rem] flex-1 sm:max-w-xs" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className="ag-field"><option value="">All categories</option>{cats.map((c) => <option key={c} value={c}>{categoryName(c)}</option>)}</select>
          <button type="button" className="cal-pill" aria-pressed={onTarget} data-on={onTarget || undefined} onClick={() => setOnTarget(!onTarget)}>{onTarget && <Check className="h-3.5 w-3.5" />}Meets target</button><TargetsButton />
        </>}
        {unjudged.length > 1 && <button type="button" className="cal-pill" disabled={busyAgent} onClick={() => onAsk(assessPrompt(unjudged.slice(0, 3)))}><Scale className="h-3.5 w-3.5" />Assess the top {Math.min(3, unjudged.length)}</button>}
      </div>
      <div className={cn("min-h-0 flex-1 overflow-y-auto", compact && "px-3 pb-3")}>
        {error ? <p className="ag-card p-4 text-sm">Deals couldn't be loaded. <button type="button" className="font-medium text-[var(--glow)] underline" onClick={onChanged}>Try again</button></p>
          : !flow ? <p className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading deals</p>
          : !rows.length ? <p className="p-4 text-sm text-muted-foreground">{all.length ? "No deals match." : STAGES.find(([k]) => k === stage)![2]}</p>
          : <ul className={cn("grid gap-x-4 gap-y-5", !compact && "sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4")}>{rows.map((d) => (
            <li key={d.id} className="ag-folder">
              <span className="ag-folder-tab"><FolderOpen className="h-3.5 w-3.5 shrink-0" aria-hidden /><span className="truncate">{d.ref ?? categoryName(d.category)}</span></span>
              <div className="ag-folder-body">
                <button type="button" onClick={() => setOpen({ deal: d, tab: "deal" })} className="group block w-full text-left" aria-label={`Open folder: ${d.title}`}>
                  <Cover d={d} className={compact ? "aspect-[2/1]" : "aspect-[16/10]"} />
                  <span className="block space-y-1 px-3 pt-3"><span className="line-clamp-2 text-sm font-semibold group-hover:text-[var(--glow)]">{d.title}</span>
                    <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground"><span className="font-semibold tabular-nums text-foreground">{price(d.price, d.currency)}</span>{d.price && d.estimated ? <span>(estimate)</span> : null}{d.ref && <span>{categoryName(d.category)}</span>}</span></span>
                </button>
                <div className="flex flex-1 flex-col gap-2 px-3 pb-3 pt-2">
                  {(d.assessment || d.strategy) && <p className="flex flex-wrap gap-1.5">{d.assessment && <Verdict v={d.assessment.verdict} />}{d.strategy && <RatingBadge s={d.strategy} />}</p>}
                  {!compact && (d.strategy || d.assessment?.summary || d.summary) && <p className="line-clamp-3 text-xs text-muted-foreground">{d.strategy?.headline ?? d.assessment?.summary ?? d.summary}</p>}
                  <div className="mt-auto pt-1">{actions(d)}</div>
                </div>
              </div>
            </li>))}</ul>}
      </div>

      <Dialog open={!!open} onOpenChange={(o) => { if (!o) { setOpen(null); onChanged(); } }}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          {open && deal && <>
            <DialogHeader><DialogTitle className="pr-6 text-left">{deal.title}</DialogTitle>
              <DialogDescription asChild><div className="flex flex-wrap items-center gap-2 text-left text-sm"><span className="font-semibold text-foreground">{price(deal.price, deal.currency)}{deal.price && deal.estimated ? " (estimate)" : ""}</span><span>{categoryName(deal.category)}</span><SellerBadge check={deal.check} />{deal.url && <a href={deal.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline underline-offset-2">See the listing<ExternalLink className="h-3 w-3" /></a>}</div></DialogDescription></DialogHeader>
            <Tabs value={open.tab} onValueChange={(t) => setOpen({ deal, tab: t as "deal" | "documents" })}>
              <TabsList><TabsTrigger value="deal">Deal</TabsTrigger><TabsTrigger value="documents">Documents</TabsTrigger></TabsList>
              <TabsContent value="deal" className="space-y-4 pt-3">
                {deal.image && <Cover d={deal} className="aspect-[21/9] rounded-xl" />}
                {deal.strategy && <StrategyView s={deal.strategy} busy={planning === deal.id} onAgain={() => void plan(deal)} />}
                {deal.assessment && <AssessmentView a={deal.assessment} />}
                {deal.summary && <p className="text-sm text-muted-foreground">{deal.summary}</p>}
                <SellerChecks check={deal.check} />
                <ScrapeItemView payload={deal.payload} source={deal.kind === "found" ? "opportunity-research" : "agent"} filenameStem={`deal-${deal.id.slice(0, 8)}`} />
              </TabsContent>
              <TabsContent value="documents" className="pt-3">{deal.kind === "found" ? <p className="text-sm text-muted-foreground">The 43 documents can be made once you approve this deal. Tick the box when you approve it, or come back here afterwards.</p> : <Folder key={deal.id} id={deal.id} />}</TabsContent>
            </Tabs>
            <DialogFooter className="fp-dialog-actions">{actions(deal)}</DialogFooter>
          </>}
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{confirm?.act === "approve" ? "Post this deal to the opportunities page?" : "Reject this deal?"}</AlertDialogTitle>
          <AlertDialogDescription asChild><div className="space-y-2 text-left"><p className="font-medium text-foreground">{target?.title}</p>
            {confirm?.act === "approve" && target ? <>
              <p>Anyone visiting Stanford Berkswell will see it straight away.{target.assessment ? (target.assessment.verdict === "pursue" ? "" : ` The agent's verdict is ${WORD[target.assessment.verdict].toLowerCase()}.`) : " The agent hasn't assessed it."}{target.price ? "" : " It has no confirmed price, so the page will say \"Price on request\"."}</p>
              <p>{!target.image ? (target.kind === "found" ? "It has no picture, so one is drawn with AI and labelled as an illustration." : "It has no picture.") : target.drawn ? "Its picture is an illustration and is labelled that way." : "Its picture comes from the seller's listing. Check you're allowed to use it."}</p></> : <p>It leaves the queue.</p>}</div></AlertDialogDescription></AlertDialogHeader>
          {confirm?.act === "approve" && target && <div className="space-y-3 text-sm">
            {!target.folder && <label className="flex items-start gap-2.5"><Checkbox checked={withFolder} onCheckedChange={(v) => setWithFolder(v === true)} className="mt-0.5" /><span>Make its 43 documents now (uses AI credits)</span></label>}
            {regulated && <label className="flex items-start gap-2.5 rounded-lg border border-amber-500/60 bg-amber-500/10 p-3"><Checkbox checked={cleared} onCheckedChange={(v) => setCleared(v === true)} className="mt-0.5" /><span>This looks like a regulated type of investment ({categoryName(target.category)}). Advertising it to the public without approval from an FCA-authorised firm can be a criminal offence. Tick to confirm you have that approval or legal clearance.</span></label>}
          </div>}
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={regulated && !cleared} onClick={() => { const c = confirm!; setConfirm(null); void decide(c, withFolder); }}>{confirm?.act === "approve" ? "Approve and post" : "Reject"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
