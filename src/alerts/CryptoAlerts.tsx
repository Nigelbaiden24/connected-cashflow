import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "./host";
import { BASE, big, KINDS, money, trust, useCoins, useRunning, useWatched, type Kind } from "./data";
import { Feed, Move, Page, WatchButton } from "./parts";

const SELECT = "h-11 rounded-md border bg-background px-3 text-sm";

/** Prices, and every alert raised, for signed-in members. */
export default function CryptoAlerts() {
  const coins = useCoins(), { data: running } = useRunning(), { data: watched = [] } = useWatched();
  const [mine, setMine] = useState(false), [kind, setKind] = useState<Kind | "all">("all");
  return (
    <Page title="Crypto alerts" intro="Facts about price and volume, with the figures behind them." action={<Button asChild variant="outline"><Link to={`${BASE}/settings`}>Alert settings</Link></Button>}>
      {running === false && <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">Live checking is switched off, so prices may be out of date and no new alerts will arrive.</p>}
      <section aria-labelledby="ca-coins">
        <h2 id="ca-coins" className="mb-3 text-lg font-semibold">Coins</h2>
        {coins.isError ? <p className="rounded-xl border p-6 text-sm">The prices couldn't be loaded. <button type="button" className="text-primary underline" onClick={() => void coins.refetch()}>Try again</button></p> : (
          <ul className="grid gap-3 md:grid-cols-3">
            {(coins.data ?? []).map((c) => { const t = trust(c.latest); return (
              <li key={c.id} className="rounded-xl border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`${BASE}/${c.id}`} className="font-semibold hover:underline">{c.name} <span className="font-normal text-muted-foreground">{c.symbol}</span></Link>
                  <div className="-mr-2 -mt-2"><WatchButton asset={c.id} name={c.name} /></div>
                </div>
                <p className={`text-2xl font-bold tabular-nums ${t.good ? "" : "text-muted-foreground"}`}>{money(c.latest?.gbp)}</p>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">{([["1 hour", c.latest?.change_1h], ["6 hours", c.latest?.change_6h], ["24 hours", c.latest?.change_24h]] as const).map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd><Move value={t.good ? v : null} /></dd></div>)}</dl>
                <p className="mt-3 text-xs text-muted-foreground">24-hour volume {big(c.latest?.volume_24h)}</p>
                <p className={`mt-1 text-xs ${t.good ? "text-muted-foreground" : "font-medium text-amber-800 dark:text-amber-300"}`}>{t.text}</p>
              </li>); })}
          </ul>
        )}
        <p className="mt-2 text-xs text-muted-foreground">Prices are shown in pounds. Percentage changes are measured in US dollars, the currency most trading uses.</p>
      </section>
      <section aria-labelledby="ca-feed">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 id="ca-feed" className="text-lg font-semibold">Alerts</h2>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Which coins" className={SELECT} value={mine ? "mine" : "all"} onChange={(e) => setMine(e.target.value === "mine")}><option value="all">All coins</option><option value="mine">Coins I watch</option></select>
            <select aria-label="Type of alert" className={SELECT} value={kind} onChange={(e) => setKind(e.target.value as Kind | "all")}><option value="all">All types</option>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select>
          </div></div>
        <Feed key={`${mine}${kind}`} assets={mine ? watched : undefined} kind={kind} empty={mine && !watched.length ? "You aren't watching any coins yet. Use the star beside a coin to watch it." : "No alerts yet."} />
      </section>
    </Page>
  );
}
