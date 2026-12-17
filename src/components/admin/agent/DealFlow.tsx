import { useState } from "react";
import { Check, ExternalLink, FolderOpen, Loader2, Scale, Search, X } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DealPackageDialog } from "@/components/admin/DealPackages";
import { LIVE_DEAL_CATEGORIES } from "@/components/admin/OpportunityPricingPanel";
import { ScrapeItemView } from "@/components/admin/ScrapeItemView";
import { SellerBadge, SellerChecks } from "@/components/admin/SourcingSites";
import { approveDeal, findPrice, price, rejectDeal, type Assessment, type Deal, type DealFlow as Flow, type VerdictWord } from "@/lib/agentDesk";
import { cn } from "@/lib/utils";

export const categoryName = (c: string) => LIVE_DEAL_CATEGORIES[c] ?? c.replace(/_/g, " ");
const WORD: Record<VerdictWord, string> = { pursue: "Pursue", hold: "Hold", reject: "Reject" };
export const Verdict = ({ v }: { v: VerdictWord }) => <span className={cn("ag-verdict", `is-${v}`)}>{WORD[v]}</span>;
const STAGES = [["assess", "To assess", "New finds the agent hasn't judged yet. Run a scan to bring in more."], ["decide", "Your decision", "Deals the agent has judged or saved wait here until you approve or reject them."], ["live", "Live", "Deals you approve appear here with their document folders."]] as const;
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

interface Props { flow: Flow | null; error?: boolean; compact?: boolean; stage: Stage; onStage: (s: Stage) => void; onAsk: (prompt: string) => void; onChanged: () => void; busyAgent?: boolean }
export const assessPrompt = (ds: Deal[]) => ds.length === 1 ? `Assess this deal and record your verdict: ${ds[0]!.title} (deal_id ${ds[0]!.id})` : `Assess these deals and record a verdict on each:\n${ds.map((d) => `- ${d.title} (deal_id ${d.id})`).join("\n")}`;

/** The one queue of deals: what the scraper found, what the agent thinks of it, and what you have approved. */
export function DealFlow({ flow, error, compact, stage, onStage, onAsk, onChanged, busyAgent }: Props) {
  const [open, setOpen] = useState<Deal | null>(null), [folder, setFolder] = useState<{ id: string; title: string } | null>(null), [busy, setBusy] = useState(""), [confirm, setConfirm] = useState<{ deal: Deal; act: "approve" | "reject" } | null>(null);
  const [category, setCategory] = useState(""), [q, setQ] = useState(""), [pricing, setPricing] = useState<string | null>(null);
  const decide = async (d: Deal, act: "approve" | "reject") => {
    setBusy(d.id);
    try { await (act === "approve" ? approveDeal(d) : rejectDeal(d)); toast.success(act === "approve" ? "Approved. It's live for investors." : "Rejected."); setOpen(null); onChanged(); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(""); }
  };
  const all = flow?.[stage] ?? [], cats = [...new Set(all.map((d) => d.category).filter(Boolean))].sort();
  const rows = compact ? all.slice(0, 25) : all.filter((d) => (!category || d.category === category) && (!q || `${d.title} ${d.summary ?? ""} ${d.tags.join(" ")}`.toLowerCase().includes(q.toLowerCase())));
  const lookUp = async (d: Deal) => {
    setPricing(d.id);
    try { const r = await findPrice(d.id); (r.found ? toast.success : toast.info)(r.text); setOpen(null); onChanged(); }
    catch (e) { toast.error((e as Error).message); } finally { setPricing(null); }
  };
  const Actions = ({ d, full }: { d: Deal; full?: boolean }) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {d.kind === "live" ? <button type="button" className="cal-pill" onClick={() => setFolder({ id: d.id, title: d.title })}><FolderOpen className="h-3.5 w-3.5" />{d.folder === "ready" ? "Open folder" : d.folder ? "Folder in progress" : "Create folder"}</button> : <>
        {!d.price && <button type="button" className="cal-pill" disabled={!!pricing} onClick={() => void lookUp(d)}>{pricing === d.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}{pricing === d.id ? "Finding price" : "Find price"}</button>}
        {!d.assessment && <button type="button" className="cal-pill cal-pill-primary" disabled={busyAgent} onClick={() => { setOpen(null); onAsk(assessPrompt([d])); }}><Scale className="h-3.5 w-3.5" />Assess</button>}
        <button type="button" className={cn("cal-pill", d.assessment?.verdict === "pursue" && "cal-pill-primary")} disabled={busy === d.id} onClick={() => setConfirm({ deal: d, act: "approve" })}>{busy === d.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}{d.kind === "draft" ? "Publish" : "Approve"}</button>
        {d.kind === "draft" && full && <button type="button" className="cal-pill" onClick={() => setFolder({ id: d.id, title: d.title })}><FolderOpen className="h-3.5 w-3.5" />Folder</button>}
        <button type="button" className="cal-pill" disabled={busy === d.id} onClick={() => setConfirm({ deal: d, act: "reject" })}><X className="h-3.5 w-3.5" />Reject</button>
      </>}
    </div>
  );
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={cn("flex flex-wrap items-center gap-2", compact ? "px-3 pb-2" : "pb-4")}>
        <div className="cal-seg" role="group" aria-label="Stage">{STAGES.map(([k, label]) => <button key={k} type="button" aria-pressed={stage === k} data-on={stage === k || undefined} className={cn(stage === k && "is-on")} onClick={() => onStage(k)}>{label} <span className="tabular-nums opacity-70">{flow?.[k].length ?? ""}</span></button>)}</div>
        {!compact && <>
          <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search deals" placeholder="Search deals" className="ag-field min-w-[10rem] flex-1 sm:max-w-xs" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className="ag-field"><option value="">All categories</option>{cats.map((c) => <option key={c} value={c}>{categoryName(c)}</option>)}</select>
        </>}
        {stage === "assess" && all.length > 1 && <button type="button" className="cal-pill cal-pill-primary" disabled={busyAgent} onClick={() => onAsk(assessPrompt(rows.slice(0, 3)))}><Scale className="h-3.5 w-3.5" />Assess the top {Math.min(3, rows.length)}</button>}
      </div>
      <div className={cn("min-h-0 flex-1 overflow-y-auto", compact && "px-3 pb-3")}>
        {error ? <p className="ag-card p-4 text-sm">Deals couldn't be loaded. <button type="button" className="font-medium text-[var(--glow)] underline" onClick={onChanged}>Try again</button></p>
          : !flow ? <p className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading deals</p>
          : !rows.length ? <p className="p-4 text-sm text-muted-foreground">{all.length ? "No deals match." : STAGES.find(([k]) => k === stage)![2]}</p>
          : <ul className={cn("grid gap-2.5", !compact && "md:grid-cols-2 2xl:grid-cols-3")}>{rows.map((d) => (
            <li key={d.id} className="ag-card flex flex-col gap-2 p-3">
              <button type="button" onClick={() => setOpen(d)} className="text-left"><span className="line-clamp-2 text-sm font-semibold hover:text-[var(--glow)]">{d.title}</span></button>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground"><span className="font-semibold tabular-nums text-foreground">{price(d.price, d.currency)}</span>{d.price && d.estimated ? <span>(estimate)</span> : null}<span>{categoryName(d.category)}</span>{d.ref && <span className="tabular-nums">{d.ref}</span>}</p>
              {(d.assessment || d.kind === "draft") && <p className="flex items-center gap-2 text-xs">{d.assessment && <Verdict v={d.assessment.verdict} />}{d.kind === "draft" && <span className="text-muted-foreground">Found by the agent</span>}</p>}
              {(d.assessment?.summary || d.summary) && <p className="line-clamp-2 text-xs text-muted-foreground">{d.assessment?.summary ?? d.summary}</p>}
              <div className="mt-auto pt-1"><Actions d={d} /></div>
            </li>))}</ul>}
      </div>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          {open && <>
            <DialogHeader><DialogTitle className="pr-6 text-left">{open.title}</DialogTitle>
              <DialogDescription asChild><div className="flex flex-wrap items-center gap-2 text-left text-sm"><span className="font-semibold text-foreground">{price(open.price, open.currency)}{open.price && open.estimated ? " (estimate)" : ""}</span><span>{categoryName(open.category)}</span><SellerBadge check={open.check} />{open.url && <a href={open.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline underline-offset-2">See the listing<ExternalLink className="h-3 w-3" /></a>}</div></DialogDescription></DialogHeader>
            <div className="space-y-4">
              {open.assessment && <AssessmentView a={open.assessment} />}
              {open.summary && <p className="text-sm text-muted-foreground">{open.summary}</p>}
              <SellerChecks check={open.check} />
              <ScrapeItemView payload={open.payload} source={open.kind === "found" ? "opportunity-research" : "agent"} filenameStem={`deal-${open.id.slice(0, 8)}`} />
            </div>
            <DialogFooter className="fp-dialog-actions"><Actions d={open} full /></DialogFooter>
          </>}
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{confirm?.act === "approve" ? "Publish this deal to investors?" : "Reject this deal?"}</AlertDialogTitle>
          <AlertDialogDescription>{confirm?.deal.title}{confirm?.act === "approve" ? (confirm.deal.assessment?.verdict === "pursue" ? ". Investors will see it straight away and may be notified." : `. ${confirm.deal.assessment ? `The agent's verdict is ${WORD[confirm.deal.assessment.verdict].toLowerCase()}` : "The agent hasn't assessed it"}${confirm.deal.price ? "" : ". It has no confirmed price, and investors will be told so"}. Investors will see it straight away and may be notified.`) : ". It leaves the queue."}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { const c = confirm!; setConfirm(null); void decide(c.deal, c.act); }}>{confirm?.act === "approve" ? "Publish" : "Reject"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
      <DealPackageDialog deal={folder} onClose={() => { setFolder(null); onChanged(); }} />
    </div>
  );
}
