import { useState } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { WORD } from "./host";
import { BASE, big, money, trust, useCoins, useSeries } from "./data";
import { Feed, Move, Page, WatchButton } from "./parts";

const NAME = WORD[0].toUpperCase() + WORD.slice(1);
const SPANS = [[24, "24 hours"], [168, "7 days"], [336, "14 days"]] as const;

/** One coin: its price, chart, volume and alert history. A tapped notification opens here with its alert unfolded. */
export default function CryptoCoin() {
  const { asset = "" } = useParams(), [params] = useSearchParams(), [hours, setHours] = useState(24);
  const coins = useCoins(), series = useSeries(asset, hours), c = coins.data?.find((x) => x.id === asset);
  if (coins.data && !c) return <Navigate to={BASE} replace />;
  if (!c) return <div className="m-8 h-60 animate-pulse rounded-xl bg-muted" />;
  const l = c.latest, t = trust(l), points = series.data ?? [], first = points[0], last = points.at(-1);
  const label = (n: number) => new Date(n).toLocaleString("en-GB", hours === 24 ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short" });
  return (
    <Page back title={`${c.name} (${c.symbol})`} intro={t.text} action={<WatchButton asset={c.id} name={c.name} />}>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-xl border bg-card p-4 md:grid-cols-4">
        <div><dt className="text-xs text-muted-foreground">Price</dt><dd className="text-xl font-bold tabular-nums">{money(l?.gbp)}</dd><dd className="text-xs text-muted-foreground">{money(l?.usd, "$")}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Change in 1, 6 and 24 hours</dt><dd className="flex flex-wrap gap-x-3">{[l?.change_1h, l?.change_6h, l?.change_24h].map((v, i) => <Move key={i} value={t.good ? v : null} />)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">24-hour volume</dt><dd className="font-semibold tabular-nums">{big(l?.volume_24h)}</dd><dd className="text-xs text-muted-foreground">30-day average {big(c.average_volume)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Market value</dt><dd className="font-semibold tabular-nums">{big(l?.market_cap)}</dd></div>
      </dl>
      <section aria-labelledby="cc-chart" className="rounded-xl border bg-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 id="cc-chart" className="font-semibold">Price in US dollars</h2>
          <div role="group" aria-label="Period" className="flex gap-1">{SPANS.map(([h, name]) => <button key={h} type="button" aria-pressed={hours === h} onClick={() => setHours(h)} className={`h-10 rounded-md px-3 text-sm ${hours === h ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>{name}</button>)}</div></div>
        {points.length > 1 ? <>
          <div className="h-64" aria-hidden="true"><ResponsiveContainer width="100%" height="100%"><LineChart data={points} margin={{ left: 4, right: 8, top: 8 }}>
            <CartesianGrid vertical={false} strokeOpacity={0.25} /><XAxis dataKey="at" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={label} tick={{ fontSize: 12 }} minTickGap={48} />
            <YAxis domain={["auto", "auto"]} width={68} tick={{ fontSize: 12 }} tickFormatter={(v) => money(v, "$")} />
            <Tooltip labelFormatter={(v) => new Date(Number(v)).toLocaleString("en-GB")} formatter={(v: any) => [money(Number(v), "$"), "Price"]} contentStyle={{ color: "#0f172a" }} />
            <Line dataKey="usd" stroke="#2563eb" strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>
          <p className="mt-2 text-xs text-muted-foreground">From {money(first.usd, "$")} at {new Date(first.at).toLocaleString("en-GB")} to {money(last!.usd, "$")} at {new Date(last!.at).toLocaleString("en-GB")}. Source: CoinGecko.</p>
        </> : <p className="py-10 text-center text-sm text-muted-foreground">{series.isLoading ? "Loading prices…" : "No prices are stored for this period yet."}</p>}
      </section>
      <section aria-labelledby="cc-alerts"><h2 id="cc-alerts" className="mb-3 text-lg font-semibold">{NAME} history</h2><Feed assets={[c.id]} openId={params.get("alert")} empty={`No ${WORD}s for ${c.name} yet.`} /></section>
    </Page>
  );
}
