import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, BarChart3, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { Button, WORD } from "./host";
import { BASE, change, SEVERITY, useAlerts, useWatch, useWatched, when, type AlertRow, type Kind } from "./data";

export const DISCLAIMER = "This service provides market data, analytics and research for information only. It doesn't provide personalised financial advice or recommendations. Cryptoassets are highly volatile and you could lose all the money you put in. Past market behaviour is not a guide to the future.";

export function Page({ title, intro, back, action, children }: { title: string; intro?: ReactNode; back?: boolean; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>{back && <Link to={BASE} className="text-sm text-primary underline-offset-4 hover:underline">All {WORD}s</Link>}
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>{intro && <div className="mt-1 text-sm text-muted-foreground">{intro}</div>}</div>
        {action}
      </header>
      {children}
      <footer className="space-y-1 border-t pt-4 text-xs leading-relaxed text-muted-foreground"><p>{DISCLAIMER}</p><p>Powered by <a href="https://www.coingecko.com" target="_blank" rel="noreferrer" className="underline">CoinGecko</a>.</p></footer>
    </div>
  );
}

/** Arrow, sign and colour together, so colour is never the only clue. */
export const Move = ({ value }: { value: number | null | undefined }) => <span className={`whitespace-nowrap font-medium tabular-nums ${value == null ? "text-muted-foreground" : value >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>{change(value)}</span>;

export function WatchButton({ asset, name }: { asset: string; name: string }) {
  const { data = [] } = useWatched(), watch = useWatch(), on = data.includes(asset);
  return <Button type="button" variant="ghost" size="icon" className="h-11 w-11" disabled={watch.isPending} aria-pressed={on} aria-label={`Watch ${name}`} onClick={() => watch.mutate({ asset, on: !on })}><Star className={`h-5 w-5 ${on ? "fill-amber-400 text-amber-500" : "text-muted-foreground"}`} /></Button>;
}

const ICON = { move: null, high: ArrowUp, low: ArrowDown, volume: BarChart3 } as const;

export function AlertItem({ a, open: startOpen = false, extra }: { a: AlertRow; open?: boolean; extra?: ReactNode }) {
  const Icon = ICON[a.kind] ?? (a.direction === "up" ? ArrowUp : ArrowDown);
  return (
    <li id={`alert-${a.id}`} className="p-4">
      <div className="flex gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted"><Icon className="h-4 w-4" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 className="font-semibold leading-snug"><Link to={`${BASE}/${a.asset_id}?alert=${a.id}`} className="hover:underline">{a.title}</Link></h3>
            <time dateTime={a.created_at} className="text-xs text-muted-foreground">{when(a.created_at)}</time>
          </div>
          <p className="text-sm leading-relaxed">{a.body}</p>
          <p className="text-sm text-muted-foreground">{a.unknown}</p>
          <details open={startOpen} className="text-sm"><summary className="cursor-pointer py-1 text-primary">How this was worked out</summary>
            <dl className="mt-1 grid gap-x-4 gap-y-1 text-muted-foreground sm:grid-cols-[8rem_1fr]">
              {a.facts.map((f) => <div key={f.rule} className="contents"><dt>Calculation</dt><dd className="break-words font-mono text-xs leading-5">{f.calculation}</dd></div>)}
              <dt>Price source</dt><dd>{a.provider}, {when(a.source_at)}</dd>
              <dt>Checked against</dt><dd>{a.checked_with ?? "No second source"}</dd>
              <dt>Level</dt><dd>{SEVERITY[a.severity]}{a.escalates ? `, larger than an earlier ${WORD}` : ""}</dd>
            </dl></details>
          {extra}
        </div>
      </div>
    </li>
  );
}

export function Feed({ assets, kind, empty, openId }: { assets?: string[]; kind?: Kind | "all"; empty: string; openId?: string | null }) {
  const [limit, setLimit] = useState(25), { data, isLoading, isError, refetch } = useAlerts(limit, assets, kind);
  if (assets && !assets.length) return <p className="rounded-xl border p-6 text-sm text-muted-foreground">{empty}</p>;
  if (isLoading) return <div className="h-40 animate-pulse rounded-xl bg-muted" />;
  if (isError) return <p className="rounded-xl border p-6 text-sm">The {WORD}s couldn't be loaded. <button type="button" className="text-primary underline" onClick={() => void refetch()}>Try again</button></p>;
  if (!data?.length) return <p className="rounded-xl border p-6 text-sm text-muted-foreground">{empty}</p>;
  return <div className="space-y-3"><ul className="divide-y rounded-xl border bg-card">{data.map((a) => <AlertItem key={a.id} a={a} open={a.id === openId} />)}</ul>{data.length >= limit && limit < 500 && <Button variant="outline" onClick={() => setLimit((n) => n + 25)}>Show more</Button>}</div>;
}
