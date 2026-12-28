// Where prices come from. Each provider turns its own reply into the same shape, so another can be added here without touching the rules.
// Keys are read on the server only and never reach the app.
import type { Quote, Range } from "./engine.ts";

export interface AssetRef { id: string; symbol: string; coingecko_id: string; cmc_id: number | null }
export interface History { ranges: Range[]; average_volume: number | null; day: { usd: number; at: string }[] }
type Fetch = typeof fetch;
const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : null);

async function getJson(f: Fetch, url: string, headers: Record<string, string>) {
  const r = await f(url, { headers: { accept: "application/json", ...headers }, signal: AbortSignal.timeout(12_000) });
  if (!r.ok) { await r.body?.cancel(); throw new Error(r.status === 429 ? "the provider's request limit was reached" : `the provider answered ${r.status}`); }
  return await r.json();
}

/** With a key: the plan in COINGECKO_PLAN ("pro" for any paid plan). Without one: the public service, for testing only. */
function gecko(env: (k: string) => string | undefined) {
  const key = env("COINGECKO_API_KEY"), pro = (env("COINGECKO_PLAN") ?? "pro") !== "demo";
  return key ? { base: pro ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3", headers: { [pro ? "x-cg-pro-api-key" : "x-cg-demo-api-key"]: key } as Record<string, string> }
    : { base: "https://api.coingecko.com/api/v3", headers: {} as Record<string, string> };
}

export async function geckoQuotes(assets: AssetRef[], env: (k: string) => string | undefined, f: Fetch = fetch): Promise<Quote[]> {
  if (!assets.length) return [];
  const g = gecko(env), at = new Date().toISOString();
  const d = await getJson(f, `${g.base}/simple/price?ids=${assets.map((a) => encodeURIComponent(a.coingecko_id)).join(",")}&vs_currencies=usd,gbp&include_market_cap=true&include_24hr_vol=true&include_last_updated_at=true&precision=full`, g.headers);
  return assets.flatMap((a) => {
    const r = d?.[a.coingecko_id], usd = num(r?.usd), when = num(r?.last_updated_at);
    return usd && when ? [{ asset: a.id, usd, gbp: num(r.gbp), volume_24h: num(r.usd_24h_vol), market_cap: num(r.usd_market_cap), source_at: new Date(when * 1000).toISOString(), retrieved_at: at, provider: "CoinGecko" }] : [];
  });
}

/** Highs and lows for each window from candles, and the 30-day average of reported daily volume. */
export async function geckoHistory(a: AssetRef, env: (k: string) => string | undefined, f: Fetch = fetch): Promise<History> {
  const g = gecko(env), id = encodeURIComponent(a.coingecko_id), fetched_at = new Date().toISOString(), ranges: Range[] = [];
  for (const days of [1, 7, 30, 90, 365]) {
    const rows = await getJson(f, `${g.base}/coins/${id}/ohlc?vs_currency=usd&days=${days}`, g.headers);
    const good = (Array.isArray(rows) ? rows : []).filter((r: unknown) => Array.isArray(r) && r.length >= 5 && r.slice(1, 5).every((x) => num(x) && x > 0)) as number[][];
    if (good.length < 10) continue;
    ranges.push({ window_minutes: days * 1440, high: Math.max(...good.map((r) => r[2])), low: Math.min(...good.map((r) => r[3])), fetched_at });
  }
  const chart = await getJson(f, `${g.base}/coins/${id}/market_chart?vs_currency=usd&days=30&interval=daily`, g.headers);
  // The last point is today so far, which is the figure being compared, so it is left out of the average.
  const vols = ((chart?.total_volumes ?? []) as [number, number][]).slice(0, -1).map((x) => num(x?.[1])).filter((x): x is number => !!x && x > 0);
  // Five-minute prices for the last day, so comparisons work straight after the check has been switched off for a while.
  const last = await getJson(f, `${g.base}/coins/${id}/market_chart?vs_currency=usd&days=1`, g.headers);
  const day = ((last?.prices ?? []) as [number, number][]).filter((p) => num(p?.[0]) && num(p?.[1]) && p[1] > 0).map((p) => ({ at: new Date(p[0]).toISOString(), usd: p[1] }));
  return { day, ranges, average_volume: vols.length >= 20 ? vols.reduce((s, x) => s + x, 0) / vols.length : null };
}

/** The second opinion, asked only when an alert is about to be raised. Null when no key is set. */
export async function checkQuotes(assets: AssetRef[], env: (k: string) => string | undefined, f: Fetch = fetch): Promise<Quote[] | null> {
  const key = env("COINMARKETCAP_API_KEY"), listed = assets.filter((a) => a.cmc_id);
  if (!key) return null;
  if (!listed.length) return [];
  const at = new Date().toISOString();
  const d = await getJson(f, `https://pro-api.coinmarketcap.com/v2/cryptocurrency/quotes/latest?id=${listed.map((a) => a.cmc_id).join(",")}&convert=USD`, { "X-CMC_PRO_API_KEY": key });
  return listed.flatMap((a) => {
    const q = d?.data?.[String(a.cmc_id)]?.quote?.USD, usd = num(q?.price);
    return usd && q.last_updated ? [{ asset: a.id, usd, gbp: null, volume_24h: num(q.volume_24h), market_cap: num(q.market_cap), source_at: String(q.last_updated), retrieved_at: at, provider: "CoinMarketCap" }] : [];
  });
}

// ── The homepage strip ───────────────────────────────────────────────────────
export interface TickerCoin { id: string; name: string; symbol: string; gbp: number; change_24h: number; change_7d?: number | null; market_cap?: number | null; spark_usd?: number[] }
/** Coins that only copy another asset's price: stablecoins, and wrapped or staked versions of a coin already listed. */
const COPY = /\b(wrapped|staked|bridged|restaked|pegged|staking|tokenized|treasury|liquidity fund)\b|\busd|usd\b|stablecoin|\bdai\b|\beuro?\b/i;
export const isCopy = (c: { name: string; symbol: string }) => COPY.test(c.name) || /usd|^dai$|^eur|^(wbtc|weth|steth|wsteth|weeth|reth|cbbtc|jitosol|bnsol|buidl|xaut|paxg|figr_heloc)$/i.test(c.symbol);

/** The largest coins by market value, risers and fallers alike. Nothing is picked by hand. */
export async function geckoLargest(env: (k: string) => string | undefined, f: Fetch = fetch, size = 14): Promise<TickerCoin[]> {
  const g = gecko(env);
  const d = await getJson(f, `${g.base}/coins/markets?vs_currency=gbp&order=market_cap_desc&per_page=60&page=1&price_change_percentage=24h,7d&sparkline=true`, g.headers);
  return (Array.isArray(d) ? d : []).filter((c) => num(c?.current_price) && num(c?.price_change_percentage_24h) !== null && !isCopy({ name: String(c.name), symbol: String(c.symbol) }))
    .slice(0, size).map((c) => ({ id: String(c.id), name: String(c.name), symbol: String(c.symbol).toUpperCase(), gbp: c.current_price, change_24h: c.price_change_percentage_24h,
      change_7d: num(c.price_change_percentage_7d_in_currency), market_cap: num(c.market_cap), spark_usd: thinned(c.sparkline_in_7d?.price) }));
}

/** Seven days of hourly prices, which CoinGecko always gives in US dollars whatever currency is asked for, cut down to about 56 points, always keeping the newest, so the reply stays small. */
export function thinned(p: unknown, points = 56): number[] {
  const all = (Array.isArray(p) ? p : []).filter((n) => typeof n === "number" && Number.isFinite(n) && n > 0) as number[];
  const step = Math.max(1, Math.ceil(all.length / points));
  return all.filter((_, i) => (all.length - 1 - i) % step === 0).map((n) => Number(n.toPrecision(6)));
}
