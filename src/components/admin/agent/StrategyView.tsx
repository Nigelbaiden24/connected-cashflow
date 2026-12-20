import { useState } from "react";
import { Loader2, RefreshCw, Target } from "lucide-react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DEFAULT_TARGETS, loadTargets, price, saveTargets, type Rating, type Route, type Strategy } from "@/lib/agentDesk";
import { cn } from "@/lib/utils";

const WORD: Record<Rating, string> = { above: "Above average", average: "Average return", below: "Below target", unproven: "Not proven" };
const TONE: Record<Rating, string> = { above: "is-pursue", average: "is-pursue", below: "is-reject", unproven: "is-hold" };
const pct = (n: number) => `${(n * 100).toFixed(Math.abs(n) < 0.1 ? 1 : 0).replace(/\.0$/, "")}%`, signed = (n: number) => (n < 0 ? `-${price(-n)}` : n ? price(n) : "£0");
export function RatingBadge({ s }: { s: Strategy }) {
  const best = s.options.find((o) => o.key === s.best);
  return <span className={cn("ag-verdict", TONE[s.rating])}>{WORD[s.rating]}{best?.cases[1] ? `, ${pct(best.cases[1].annual)} a year` : ""}</span>;
}
const List = ({ title, items }: { title: string; items?: string[] }) => items?.length ? <div><h4 className="text-sm font-semibold">{title}</h4><ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{items.map((x) => <li key={x}>{x}</li>)}</ul></div> : null;

function RouteRow({ o, s }: { o: Route; s: Strategy }) {
  const told = s.explained.find((e) => e.key === o.key);
  return (
    <details className="group rounded-lg border" open={o.key === s.best}>
      <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm"><span className="font-semibold">{o.name}</span>{o.key === s.best && <span className="text-xs font-medium text-primary">Best route</span>}
        <span className="ml-auto flex items-center gap-3">{o.cases[1] && <span className="tabular-nums">{pct(o.cases[1].annual)} a year</span>}<span className={cn("ag-verdict", TONE[o.rating])}>{WORD[o.rating]}</span></span></summary>
      <div className="space-y-3 border-t p-3">
        {told?.why && <p className="text-sm">{told.why}</p>}
        {o.cases.length > 0 && <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">{o.name}: results over {o.years} years</caption><thead><tr className="border-b text-xs text-muted-foreground"><th className="py-1.5 pr-3 font-medium">Over {o.years} {o.years === 1 ? "year" : "years"}</th><th className="pr-3 font-medium">Return a year</th><th className="pr-3 font-medium">Profit or loss</th><th className="font-medium">Sold for</th></tr></thead>
          <tbody>{o.cases.map((c) => <tr key={c.name} className="border-b last:border-0"><td className="py-2 pr-3">{c.name} case</td><td className="pr-3 tabular-nums">{pct(c.annual)}</td><td className="pr-3 tabular-nums">{signed(c.net)}</td><td className="tabular-nums">{c.sale ? price(c.sale) : "Not sold"}</td></tr>)}</tbody></table></div>}
        {(o.max_price?.average || o.break_even) && <p className="text-sm">{o.max_price?.average ? `Pay up to ${price(o.max_price.average)} to reach ${s.targets.average}% a year${o.max_price.above ? `, or ${price(o.max_price.above)} to reach ${s.targets.above}%` : ""}. ` : ""}{o.break_even ? `It breaks even if sold for ${price(o.break_even)}.` : ""}</p>}
        <List title="How it would work" items={told?.steps} /><List title="Risks of this route" items={told?.risks} /><List title="Still needed" items={o.missing} />
        {o.basis.length > 0 && <p className="text-xs text-muted-foreground">{o.basis.join(" ")}</p>}
      </div>
    </details>
  );
}

/** How a deal could make money, what each way might return against the targets, and the case for and against it. */
export function StrategyView({ s, busy, onAgain }: { s: Strategy; busy: boolean; onAgain: () => void }) {
  return (
    <section className="space-y-4 rounded-xl border p-4">
      <div className="flex flex-wrap items-center gap-3"><h3 className="font-semibold">Investment strategy</h3><RatingBadge s={s} /><span className="text-xs text-muted-foreground">{new Date(s.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
        <button type="button" className="cal-pill ml-auto" disabled={busy} onClick={onAgain}>{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}{busy ? "Analysing" : "Analyse again"}</button></div>
      <p className="text-sm font-medium">{s.headline}</p>
      {s.warnings.map((w) => <p key={w} className="rounded-lg border border-amber-500/60 bg-amber-500/10 p-2.5 text-sm">{w}</p>)}
      <div className="grid gap-4 md:grid-cols-2"><List title={s.rating === "above" || s.rating === "average" ? "Why it's a good investment" : "What it has going for it"} items={s.case_for} /><List title="What could go wrong" items={s.case_against} /></div>
      <div className="space-y-2"><h4 className="text-sm font-semibold">Ways to make a return</h4>{s.options.map((o) => <RouteRow key={o.key} o={o} s={s} />)}</div>
      <List title="Confirm before buying" items={s.confirm} />
      {s.sources.length > 0 && <div><h4 className="text-sm font-semibold">Pages read</h4><ul className="mt-1 space-y-1 text-sm">{s.sources.map((x) => <li key={x.url} className="truncate"><a href={x.url} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">{x.title}</a></li>)}</ul></div>}
      <p className="text-xs text-muted-foreground">Estimates for your own use, not promises. All the money could be lost. This isn't shown on the opportunities page.</p>
    </section>
  );
}

/** The returns you're aiming for, and how many finds each scan analyses. */
export function TargetsButton() {
  const [t, setT] = useState(DEFAULT_TARGETS), [busy, setBusy] = useState(false), [open, setOpen] = useState(false);
  const bad = !(t.average >= 1 && t.above > t.average && t.above <= 100 && t.per_scan >= 0 && t.per_scan <= 20);
  const field = (k: keyof typeof t, label: string) => <label className="block text-sm">{label}<input type="number" value={t[k]} onChange={(e) => setT({ ...t, [k]: Number(e.target.value) })} className="ag-field mt-1 w-full" /></label>;
  const save = async () => { setBusy(true); try { await saveTargets(t); toast.success("Saved. New analyses use these targets."); setOpen(false); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } };
  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) void loadTargets().then(setT); }}>
      <PopoverTrigger asChild><button type="button" className="cal-pill"><Target className="h-3.5 w-3.5" />Targets</button></PopoverTrigger>
      <PopoverContent align="end" className="w-72 space-y-3">{field("average", "Average return, % a year after costs")}{field("above", "Above-average return, % a year")}{field("per_scan", "Finds to analyse after each scan (0 to 20)")}
        <p className="text-xs text-muted-foreground">Each analysis uses about 8 web calls and 2 AI calls.</p><button type="button" className="cal-pill cal-pill-primary" disabled={busy || bad} onClick={() => void save()}>Save</button></PopoverContent>
    </Popover>
  );
}
