import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, BarChart3, ChevronDown, Radio, SlidersHorizontal, Star } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { isNativeApp, openExternal } from "@/lib/native";
import { money, SEVERITY, useAlerts, useCoins, useRunning, useWatch, useWatched, when, type AlertRow } from "@/alerts/data";
import { DISCLAIMER } from "@/alerts/parts";
import { useOpened, useSent, type SentItem } from "../sends";
import { DeskAlert } from "../DeskAlert";
import { useTicker, weekReading } from "../ticker";
import { CoinBadge, DOWN, Pill, RangeBar, UP } from "../visuals";
import { Choices, Empty, Heading, Loading, Problem, Screen, Title } from "../ui";

type Show = "all" | "mine" | "move" | "high" | "low" | "volume";
const SHOW = [["all", "All"], ["mine", "My coins"], ["move", "Price moves"], ["high", "New highs"], ["low", "New lows"], ["volume", "Volume"]] as const;
const DAY = (s: string) => { const d = new Date(s), t = new Date(), y = new Date(Date.now() - 86_400_000); return d.toDateString() === t.toDateString() ? "Today" : d.toDateString() === y.toDateString() ? "Yesterday" : d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }); };

/** The member's market alerts. Each says what happened to a price, with its working. None says what to do about it. */
export default function Signals() {
  const [show, setShow] = useState<Show>("all"), [limit, setLimit] = useState(25);
  const { data: watched = [] } = useWatched(), { data: running } = useRunning(), coins = useCoins();
  const mine = show === "mine", q = useAlerts(limit, mine ? watched : undefined, mine || show === "all" ? "all" : show);
  const rows = mine && !watched.length ? [] : q.data ?? [], names = new Map((coins.data ?? []).map((c) => [c.id, c]));
  const days = rows.reduce((m, a) => m.set(DAY(a.created_at), [...(m.get(DAY(a.created_at)) ?? []), a]), new Map<string, AlertRow[]>());
  return (
    <Screen>
      <div className="flex items-start justify-between gap-3"><Title sub="What prices have done, and the figures behind it.">Market alerts</Title><Link to="/investor/crypto-alerts/settings" aria-label="Alert settings" className="fp-card fp-press flex h-12 w-12 shrink-0 items-center justify-center"><SlidersHorizontal className="h-5 w-5" /></Link></div>
      <Sent />
      <Watching watched={watched} />
      <section><Heading>Price checks</Heading>
        {running === false && <p role="status" className="mb-3 rounded-2xl border border-amber-300/30 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">Live checking is switched off, so no new price alerts will arrive for now.</p>}
        <div className="mb-4"><Choices label="Show" value={show} onChange={(v) => { setShow(v); setLimit(25); }} options={SHOW} /></div>
        {q.isLoading && !(mine && !watched.length) ? <Loading label="Loading alerts" /> : q.isError ? <Problem text="Your alerts couldn't be loaded." retry={() => void q.refetch()} /> : !rows.length
          ? <Empty icon={mine && !watched.length ? Star : Radio} title={mine && !watched.length ? "You aren't watching any coins yet" : "Nothing here yet"}>{mine && !watched.length ? "Tap the star beside a coin above to watch it." : "An alert appears when a price or trading volume crosses a set level."}</Empty>
          : <div className="space-y-6">{[...days].map(([day, list]) => <section key={day}><h3 className="mb-2 text-sm font-semibold text-muted-foreground">{day}</h3><ul className="space-y-3">{list.map((a) => <Card key={a.id} a={a} symbol={names.get(a.asset_id)?.symbol ?? a.asset_id.toUpperCase()} />)}</ul></section>)}</div>}
        {rows.length >= limit && limit < 500 && <Button variant="outline" className="mt-4 h-12 w-full" onClick={() => setLimit((n) => n + 25)}>Show more</Button>}</section>
      <p className="text-sm leading-relaxed text-muted-foreground">{DISCLAIMER}</p>
    </Screen>
  );
}

/** Market alerts an administrator approved and sent to this member, newest first. Three show until the member asks for the rest. */
function Sent() {
  const { data = [], isError, refetch } = useSent(), [params] = useSearchParams(), wanted = params.get("sent"), [all, setAll] = useState(false);
  const signals = data.filter((s) => s.kind === "signal"), shown = all || signals.findIndex((s) => s.id === wanted) > 2 ? signals : signals.slice(0, 3);
  useOpened(shown);
  if (isError) return <Problem text="Alerts sent to you couldn't be loaded." retry={() => void refetch()} />;
  if (!signals.length) return null;
  return (
    <section><Heading>From our research desk</Heading>
      <ul className="space-y-3">{shown.map((s) => s.alert ? <DeskAlert key={s.id} s={s} a={s.alert} open={s.id === wanted} /> : <SentCard key={s.id} s={s} open={s.id === wanted} />)}</ul>
      {signals.length > shown.length && <Button variant="outline" className="mt-4 h-12 w-full" onClick={() => setAll(true)}>Show all {signals.length}</Button>}</section>
  );
}

function SentCard({ s, open }: { s: SentItem; open: boolean }) {
  const card = useRef<HTMLLIElement>(null);
  useEffect(() => { if (open) card.current?.scrollIntoView({ block: "center" }); }, [open]);
  return (
    <li ref={card} className={`fp-card relative overflow-hidden ${open ? "ring-2 ring-primary" : ""}`}><span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-primary" />
      <div className="p-4 pl-5">
        <div className="flex items-start gap-3">{s.asset ? <CoinBadge symbol={s.asset.symbol} size={44} /> : <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/15"><Radio className="h-5 w-5 text-primary" /></span>}
          <div className="min-w-0 flex-1"><h3 className="font-semibold leading-snug">{s.title}</h3><p className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted-foreground">{!s.opened && <span className="font-medium text-primary">New</span>}<time dateTime={s.created_at}>{when(s.created_at)}</time></p></div></div>
        <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-foreground/85">{s.body}</p>
        {s.asset?.gbp && s.asset.at ? <p className="mt-3 text-sm text-muted-foreground">{s.asset.name} was {money(Number(s.asset.gbp))} on {when(s.asset.at)}.</p> : null}
      </div>
      {s.evidence.length > 0 && <details open={open} className="group border-t border-white/[0.07] pl-5 pr-4 text-sm"><summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-primary">The evidence<ChevronDown aria-hidden="true" className="h-4 w-4 transition-transform group-open:rotate-180" /></summary>
        <ul className="space-y-3 pb-4 text-muted-foreground">{s.evidence.map((e, i) => <li key={i}>{e.text} <a href={e.url} target="_blank" rel="noopener noreferrer" className="break-all text-primary underline underline-offset-2" onClick={(x) => { if (isNativeApp) { x.preventDefault(); void openExternal(e.url); } }}>{new URL(e.url).hostname.replace(/^www\./, "")}</a></li>)}</ul></details>}
    </li>
  );
}

function Card({ a, symbol }: { a: AlertRow; symbol: string }) {
  const up = a.direction === "up", colour = a.kind === "volume" ? "#7dd3fc" : up ? UP : DOWN, Icon = a.kind === "volume" ? BarChart3 : up ? ArrowUp : ArrowDown;
  return (
    <li className="fp-card relative overflow-hidden"><span aria-hidden="true" className="absolute inset-y-0 left-0 w-1" style={{ background: colour }} />
      <Link to={`/investor/crypto-alerts/${a.asset_id}?alert=${a.id}`} className="block p-4 pl-5 active:bg-white/[0.04]">
        <span className="flex items-start gap-3"><span className="relative"><CoinBadge symbol={symbol} size={44} /><span aria-hidden="true" className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full text-[#071022]" style={{ background: colour }}><Icon className="h-3.5 w-3.5" strokeWidth={3} /></span></span>
          <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{a.title}</span><span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground"><time dateTime={a.created_at}>{when(a.created_at)}</time><span className="flex items-center gap-1.5"><span aria-hidden="true" className="flex gap-0.5">{[1, 2, 3].map((n) => <span key={n} className="h-3 w-1 rounded-full" style={{ background: n <= a.severity ? colour : "rgb(255 255 255 / .16)" }} />)}</span>{SEVERITY[a.severity]}</span></span></span></span>
        <span className="mt-3 block text-sm leading-relaxed text-foreground/85">{a.body}</span>
      </Link>
      <details className="group border-t border-white/[0.07] pl-5 pr-4 text-sm"><summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-primary">How this was worked out<ChevronDown aria-hidden="true" className="h-4 w-4 transition-transform group-open:rotate-180" /></summary>
        <div className="space-y-2 pb-4 text-muted-foreground"><p>{a.unknown}</p>{a.facts.map((f) => <p key={f.rule} className="break-words font-mono text-xs leading-5">{f.calculation}</p>)}<p>Source: {a.provider}, {when(a.source_at)}. {a.checked_with ? `Checked against ${a.checked_with}.` : "There was no second source to check against."}</p></div></details>
    </li>
  );
}

/** Where each watched coin stands this week. With nothing watched, all the coins we check are offered. */
function Watching({ watched }: { watched: string[] }) {
  const coins = useCoins(), market = useTicker(), watch = useWatch();
  if (!coins.data?.length) return null;
  const list = [...coins.data].sort((a, b) => Number(watched.includes(b.id)) - Number(watched.includes(a.id)));
  return (
    <section><Heading>This week</Heading>
      <ul className="fp-scroll">{list.map((c) => { const t = market.data?.coins.find((x) => x.id === c.id), w = t && weekReading(t), on = watched.includes(c.id); return (
        <li key={c.id} className="fp-card relative w-72 p-4">
          <button type="button" aria-pressed={on} aria-label={`Watch ${c.name}`} disabled={watch.isPending} onClick={() => watch.mutate({ asset: c.id, on: !on })} className="absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center"><Star className={`h-5 w-5 ${on ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} /></button>
          <Link to={`/investor/crypto-alerts/${c.id}`} className="block"><span className="flex items-center gap-3 pr-10"><CoinBadge symbol={c.symbol} /><span><span className="block font-semibold">{c.name}</span>{t && <><Pill value={t.change_24h} /> <span className="text-xs text-muted-foreground">24h</span></>}</span></span>
            {w ? <><span className="mb-4 mt-4 block text-sm">{w.text}</span><RangeBar {...w} /></> : <span className="mt-4 block text-sm text-muted-foreground">This week's readings aren't available right now.</span>}</Link>
        </li>); })}</ul></section>
  );
}
