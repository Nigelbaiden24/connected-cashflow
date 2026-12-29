// One market alert from the research desk: what happened and how rare it is at once, the rest when opened. It gives both sides and never says what to do.
import { useEffect, useRef, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { isNativeApp, openExternal } from "@/lib/native";
import { money, when } from "@/alerts/data";
import type { AlertLine, MarketAlert, SentItem } from "./sends";
import { CoinBadge } from "./visuals";

const Part = ({ title, children }: { title: string; children: ReactNode }) => <section><h4 className="font-semibold text-foreground">{title}</h4><div className="mt-1.5 space-y-2 leading-relaxed text-foreground/85">{children}</div></section>;
const List = ({ items }: { items: string[] }) => <ul className="list-disc space-y-2 pl-5">{items.map((x) => <li key={x}>{x}</li>)}</ul>;
const Out = ({ url }: { url: string }) => <a href={url} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap text-primary underline underline-offset-2" onClick={(x) => { if (isNativeApp) { x.preventDefault(); void openExternal(url); } }}>{new URL(url).hostname.replace(/^www\./, "")}</a>;
const words = (l: AlertLine[]) => l.map((x) => x.text);

export function AlertBody({ a, holding }: { a: MarketAlert; holding?: string | null }) {
  const levels = [...a.levels].sort((x, y) => y.usd - x.usd), above = levels.filter((l) => l.usd > a.price.usd), below = levels.filter((l) => l.usd <= a.price.usd);
  const level = (l: { label: string; usd: number }) => <div key={l.label} className="flex justify-between gap-4 py-2"><dt>{l.label}</dt><dd className="shrink-0 tabular-nums">{money(l.usd, "$")}</dd></div>;
  return (
    <div className="space-y-5 text-sm">
      <Part title="How the readings fit together"><p>{a.together.text}</p></Part>
      <div className="grid gap-5 md:grid-cols-2"><Part title="Signs of demand"><List items={words(a.demand)} /></Part><Part title="Signs of pressure"><List items={words(a.pressure)} /></Part></div>
      {levels.length > 0 && <Part title="Levels for reference"><p>Where the price has been, and the range option prices imply. These are facts, not targets.</p><dl className="divide-y divide-current/10">{above.map(level)}<div className="flex justify-between gap-4 py-2 font-semibold text-foreground"><dt>Price when read</dt><dd className="shrink-0 tabular-nums">{money(a.price.usd, "$")}</dd></div>{below.map(level)}</dl></Part>}
      {a.history && <Part title="After similar days"><p>{a.history}</p></Part>}
      {a.reported.length > 0 && <Part title="Reported around the same time"><p>None of this is shown to be the cause.</p><ul className="list-disc space-y-2 pl-5">{a.reported.map((r) => <li key={r.url}>{r.text} <Out url={r.url} /></li>)}</ul></Part>}
      <Part title="What isn't known"><p>{a.unknown}</p></Part>
      <Part title="If you're weighing the risk"><List items={a.risk} /></Part>
      <Part title="Why you got this"><List items={a.why} /><p>The same rules apply to rises and falls.{holding ? ` ${holding}` : ""}</p></Part>
      <Part title="Where the figures come from"><ul className="space-y-2.5">{a.sources.map((s) => <li key={s.text}>{s.text} <span className="whitespace-nowrap">{when(s.at)}.</span> <Out url={s.url} /></li>)}</ul></Part>
    </div>
  );
}

export function DeskAlert({ s, a, open }: { s: SentItem; a: MarketAlert; open: boolean }) {
  const card = useRef<HTMLLIElement>(null);
  useEffect(() => { if (open) card.current?.scrollIntoView({ block: "start" }); }, [open]);
  return (
    <li ref={card} className={`fp-card relative overflow-hidden ${open ? "ring-2 ring-primary" : ""}`}><span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-primary" />
      <div className="p-4 pl-5">
        <div className="flex items-start gap-3">{s.asset && <CoinBadge symbol={s.asset.symbol} size={44} />}
          <div className="min-w-0 flex-1"><h3 className="font-semibold leading-snug">{a.title}</h3><p className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted-foreground">{!s.opened && <span className="font-medium text-primary">New</span>}<span>{money(a.price.usd, "$")} ({money(a.price.gbp)}) on {when(a.read_at)}</span></p></div></div>
        <p className="mt-3 text-sm leading-relaxed text-foreground/85">{a.happened.text}</p><p className="mt-2 text-sm leading-relaxed text-foreground/85">{a.unusual.text}</p>
      </div>
      <details open={open} className="group border-t border-white/[0.07] pl-5 pr-4 text-sm"><summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-primary">Both sides, levels and sources<ChevronDown aria-hidden="true" className="h-4 w-4 transition-transform group-open:rotate-180" /></summary><div className="pb-5"><AlertBody a={a} holding={s.holding} /></div></details>
    </li>
  );
}
