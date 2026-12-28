import { Coins, Landmark, LogIn, Receipt, ShieldAlert, TrendingUp, Wallet, Radio } from "lucide-react";
import { Link } from "react-router-dom";
import { money, useAlerts, when } from "@/alerts/data";
import { RISK_LINE } from "../legal";
import { GUIDES } from "../guides";
import { useSession } from "../session";
import { marketMood, useTicker, type TickerCoin } from "../ticker";
import { CoinBadge, DOWN, FLAT, MarketMap, Pill, PulseLine, Spark, UP } from "../visuals";
import { Caution, Group, Heading, Loading, Problem, Row, Screen } from "../ui";

export const GUIDE_ICON: Record<string, any> = { "what-is-crypto": Coins, scams: ShieldAlert, volatility: TrendingUp, wallets: Wallet, tax: Receipt, "reading-signals": Radio };
const hello = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };

export default function Home() {
  const { state } = useSession(), prices = useTicker(), d = prices.data;
  return (
    <Screen>
      {prices.isLoading ? <Loading label="Loading prices" /> : !d ? <><h1 className="sr-only">Home</h1><Problem text="Up-to-date prices aren't available right now." retry={() => void prices.refetch()} /></> : <Pulse coins={d.coins} at={d.fetched_at} />}
      <Caution>{RISK_LINE} <Link to="/risk" className="font-semibold underline underline-offset-2">Read the risks</Link></Caution>
      {d && <section><Heading>Largest coins</Heading>
        <ul className="fp-scroll">{d.coins.map((c) => (
          <li key={c.id}><Link to={`/market/${c.id}`} className="fp-card fp-press block w-40 p-4">
            <span className="flex items-center gap-2.5"><CoinBadge symbol={c.symbol} size={36} /><span className="min-w-0"><span className="block truncate font-semibold">{c.name}</span><span className="block text-xs text-muted-foreground">{c.symbol}</span></span></span>
            {c.spark_usd && <><Spark points={c.spark_usd} className="mt-3 h-11 w-full" /><span className="mt-1 block text-xs text-muted-foreground">Last 7 days</span></>}
            <span className="display mt-3 block text-lg font-bold tabular-nums">{money(c.gbp)}</span><span className="mt-1 block"><Pill value={c.change_24h} /> <span className="text-xs text-muted-foreground">24h</span></span>
          </Link></li>))}</ul></section>}
      {d && d.coins.every((c) => c.market_cap) && <section><Heading>Market map</Heading><MarketMap coins={d.coins} /><p className="mt-2 text-sm text-muted-foreground">Bigger tiles are bigger coins. The figures are changes over 24 hours.</p></section>}
      {state === "yes" ? <Latest /> : state === "no" && <Group title="For members"><Row to="/sign-in" icon={LogIn} label="Sign in" detail="Get signals on your coins and read research" /></Group>}
      <section><Heading to="/learn">Learn</Heading>
        <ul className="fp-scroll">{GUIDES.map((g) => { const Icon = GUIDE_ICON[g.id] ?? Landmark; return (
          <li key={g.id}><Link to={`/learn/${g.id}`} className="fp-card fp-press flex h-full w-52 flex-col p-4"><Icon className="h-6 w-6 text-primary" aria-hidden="true" /><span className="mt-6 block font-semibold leading-snug">{g.title}</span><span className="mt-1 block text-sm text-muted-foreground">{g.summary}</span></Link></li>); })}</ul></section>
      <p className="text-sm text-muted-foreground">Coins are the largest by market value, excluding stablecoins. Nothing here is a recommendation. Powered by <a href="https://www.coingecko.com" target="_blank" rel="noreferrer" className="underline">CoinGecko</a>.</p>
    </Screen>
  );
}

function Pulse({ coins, at }: { coins: TickerCoin[]; at: string }) {
  const m = marketMood(coins), lead = m.up > m.down ? `${m.up} of ${coins.length} coins are up` : m.down > m.up ? `${m.down} of ${coins.length} coins are down` : "Evenly split";
  return (
    <section className="fp-card relative overflow-hidden" aria-labelledby="pulse">
      <div className="px-5 pt-5">
        <div className="flex items-center justify-between text-sm text-muted-foreground"><span>{hello()}</span><span className="flex items-center gap-2"><span aria-hidden="true" className="fp-live h-2 w-2 rounded-full bg-emerald-400" />Updated {new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span></div>
        <h1 id="pulse" className="display mt-3 text-3xl font-bold">{lead}</h1>
        <p className="mt-1 text-muted-foreground">The largest coins moved {m.size.toFixed(1)}% on average in 24 hours.</p>
      </div>
      <PulseLine size={m.size} />
      <div className="px-5 pb-5"><div aria-hidden="true" className="flex h-2 gap-1">{([[m.up, UP], [m.flat, FLAT], [m.down, DOWN]] as const).filter(([n]) => n).map(([n, c]) => <span key={c} className="rounded-full" style={{ flex: n, background: c }} />)}</div>
        <p className="mt-2 flex justify-between text-sm tabular-nums"><span style={{ color: UP }}>▲ {m.up} up</span>{m.flat > 0 && <span className="text-muted-foreground">{m.flat} unchanged</span>}<span style={{ color: DOWN }}>▼ {m.down} down</span></p></div>
    </section>
  );
}

function Latest() {
  const { data, isLoading, isError, refetch } = useAlerts(3);
  if (isLoading) return <Loading label="Loading signals" />;
  if (isError) return <Problem text="Your signals couldn't be loaded." retry={() => void refetch()} />;
  if (!data?.length) return <Group title="Your signals"><Row to="/investor/crypto-alerts" icon={Radio} label="See this week's readings" detail="No new signals yet" /></Group>;
  return <Group title="Your signals">{data.map((a) => <Row key={a.id} icon={Radio} to={`/investor/crypto-alerts/${a.asset_id}?alert=${a.id}`} label={a.title} detail={when(a.created_at)} />)}<Row to="/investor/crypto-alerts" label="All signals" /></Group>;
}
