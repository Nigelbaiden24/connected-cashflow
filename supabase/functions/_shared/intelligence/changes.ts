// "What has changed?" Reads free market data in one go: conditions, regions, sectors, themes, currencies, commodities and
// crypto. The reading of conditions is a count of signals worked out here, never the AI's impression. Runs only when asked.
type Series = { p: number[]; name: string };
const r1 = (n: number) => Math.round(n * 10) / 10;
const UA = { "User-Agent": "Mozilla/5.0", Accept: "application/json" };
const get = async (url: string, ms = 20_000) => { try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) }); return r.ok ? await r.json() : null; } catch { return null; } };

/** Dollar-priced funds, so regions compare like with like. */
export const GROUPS: Record<string, Record<string, string>> = {
  regions: { SPY: "United States", EWC: "Canada", EWU: "United Kingdom", VGK: "Europe", EWG: "Germany", EWJ: "Japan", EWY: "South Korea", MCHI: "China", EWH: "Hong Kong", EWT: "Taiwan", INDA: "India", EWA: "Australia", EWS: "Singapore", KSA: "Saudi Arabia", EWZ: "Brazil", EWW: "Mexico", EZA: "South Africa", VNM: "Vietnam", EIDO: "Indonesia", EEM: "Emerging markets" },
  sectors: { XLK: "Technology", XLC: "Communication", XLY: "Consumer discretionary", XLP: "Consumer staples", XLE: "Energy", XLF: "Financials", XLV: "Healthcare", XLI: "Industrials", XLB: "Materials", XLU: "Utilities", XLRE: "Property" },
  themes: { SMH: "Semiconductors", IGV: "Software", GRID: "Grid equipment", URA: "Uranium", COPX: "Copper miners", GDX: "Gold miners", LIT: "Lithium and batteries", TAN: "Solar", ITA: "Defence", XBI: "Biotech", KRE: "US regional banks", PAVE: "Infrastructure", ITB: "Housebuilders", ESPO: "Video games", IWM: "US small companies", BLOK: "Blockchain companies" },
  currencies_commodities: { "DX-Y.NYB": "US dollar", "GBPUSD=X": "Sterling against the dollar", "GBPEUR=X": "Sterling against the euro", "GC=F": "Gold", "SI=F": "Silver", "HG=F": "Copper", "CL=F": "Oil", "NG=F": "Natural gas", "ZW=F": "Wheat" },
};
const MACRO = ["ACWI", "^VIX", "^TNX", "^IRX", "HYG", "IEF", "TIP", "RSP", "BTC-USD"];
export const FOCUS = ["conditions", "regions", "sectors", "themes", "currencies_commodities", "crypto"] as const;

async function closes(symbols: string[]): Promise<Map<string, Series>> {
  const packs = Array.from({ length: Math.ceil(symbols.length / 20) }, (_, i) => symbols.slice(i * 20, i * 20 + 20)), out = new Map<string, Series>();
  for (const d of await Promise.all(packs.map((s) => get(`https://query1.finance.yahoo.com/v7/finance/spark?symbols=${s.map(encodeURIComponent).join(",")}&range=1y&interval=1wk`))))
    for (const r of d?.spark?.result ?? []) { const x = r.response?.[0], p = (x?.indicators?.quote?.[0]?.close ?? []).filter((n: unknown) => typeof n === "number" && n > 0); if (p.length > 30) out.set(r.symbol, { p, name: x.meta?.shortName ?? r.symbol }); }
  return out;
}
/** Per cent change over a number of weeks. */
export const change = (p: number[], weeks: number): number | null => { const a = p[Math.max(0, p.length - 1 - weeks)], b = p[p.length - 1]; return p.length > weeks * 0.9 && a && b ? r1((b / a - 1) * 100) : null; };
const average = (p: number[], n: number) => { const s = p.slice(-n); return s.reduce((a, b) => a + b, 0) / s.length; };
const ratio = (a?: Series, b?: Series): number[] => { if (!a || !b) return []; const n = Math.min(a.p.length, b.p.length); return Array.from({ length: n }, (_, i) => a.p[a.p.length - n + i]! / b.p[b.p.length - n + i]!); };

export interface Move { name: string; code: string; one_month: number | null; three_months: number | null; one_year: number | null; below_high: number; note?: string }
/** Changes against the world index. The interesting ones are where the last month disagrees with the last year. */
export function moves(names: Record<string, string>, all: Map<string, Series>, world?: Series): Move[] {
  return Object.entries(names).flatMap(([code, name]) => {
    const s = all.get(code); if (!s) return [];
    const m1 = change(s.p, 4), m3 = change(s.p, 13), y1 = change(s.p, 51), below = r1((s.p[s.p.length - 1]! / Math.max(...s.p) - 1) * 100), w1 = world ? change(world.p, 4) ?? 0 : 0, wy = world ? change(world.p, 51) ?? 0 : 0;
    const rel1 = (m1 ?? 0) - w1, relY = (y1 ?? 0) - wy, note = relY < -8 && rel1 > 2.5 ? "Lagged for a year and is now turning up" : relY > 8 && rel1 < -2.5 ? "Led for a year and is now fading" : below < -25 ? "Sold off heavily" : undefined;
    return [{ name, code, one_month: m1, three_months: m3, one_year: y1, below_high: below, ...(note ? { note } : {}) }];
  }).sort((a, b) => (b.three_months ?? -999) - (a.three_months ?? -999));
}

export interface Reading { reading: string; signals: string[] }
export type Conditions = Record<"risk" | "trend" | "inflation" | "liquidity" | "growth", Reading>;
/** Counts signals for each question. Two or more must agree by a clear margin, otherwise the answer is "mixed". */
export function readConditions(all: Map<string, Series>, crypto?: { stablecoins_pct: number | null }): Conditions {
  const g = (k: string) => all.get(k), v = (k: string, w: number) => { const s = g(k); return s ? change(s.p, w) : null; }, rel = (a: string, b: string, w: number) => { const r = ratio(g(a), g(b)); return r.length ? change(r, w) : null; }, bps = (k: string, w: number) => { const s = g(k); return s && s.p.length > w ? Math.round((s.p[s.p.length - 1]! - s.p[s.p.length - 1 - w]!) * 100) : null; };
  const vote = (yes: string, no: string, list: [number | null, number, (n: number) => string][]): Reading => {
    let n = 0; const signals: string[] = [];
    for (const [x, limit, say] of list) { if (x === null) continue; signals.push(say(x)); if (Math.abs(x) >= Math.abs(limit)) n += Math.sign(x) * Math.sign(limit); }
    return { reading: !signals.length ? "unknown" : n >= 2 ? yes : n <= -2 ? no : "mixed", signals };
  };
  const s3 = (what: string) => (n: number) => `${what} ${n > 0 ? "up" : "down"} ${Math.abs(n)}% in three months`, point = (what: string) => (n: number) => `${what} ${n > 0 ? "up" : "down"} ${Math.abs(n)} basis points in three months`;
  const vix = g("^VIX")?.p.at(-1) ?? null, world = g("ACWI"), long = world ? average(world.p, 40) : null, over = world && long ? r1((world.p.at(-1)! / long - 1) * 100) : null, below = world ? r1((world.p.at(-1)! / Math.max(...world.p) - 1) * 100) : null;
  return {
    risk: vote("risk-on", "risk-off", [[vix === null ? null : r1(vix), 0, (n) => `Volatility index at ${n}`], [vix === null ? null : vix < 17 ? 1 : vix > 24 ? -1 : 0, 1, (n) => (n > 0 ? "Volatility is low" : n < 0 ? "Volatility is high" : "Volatility is ordinary")], [rel("HYG", "IEF", 13), 1, s3("Risky bonds against government bonds")], [rel("XLY", "XLP", 13), 2, s3("Discretionary against staple shares")], [rel("RSP", "SPY", 13), 2, s3("The average US share against the index")]]),
    trend: { reading: over === null ? "unknown" : over > 2 && below! > -8 ? "bull market" : below! < -18 || (over < -4 && below! < -12) ? "bear market" : "transitional", signals: over === null ? [] : [`World shares are ${Math.abs(over)}% ${over >= 0 ? "above" : "below"} their 40-week average`, `${Math.abs(below!)}% below their one-year high`] },
    inflation: vote("inflationary", "disinflationary", [[rel("TIP", "IEF", 13), 0.7, s3("Inflation-linked bonds against ordinary ones")], [v("CL=F", 13), 8, s3("Oil")], [v("ZW=F", 13), 8, s3("Wheat")], [v("HG=F", 13), 6, s3("Copper")]]),
    liquidity: vote("expanding", "contracting", [[bps("^TNX", 13), -25, point("Ten-year US yield")], [bps("^IRX", 13), -20, point("Three-month US rate")], [v("DX-Y.NYB", 13), -2, s3("The dollar")], [crypto?.stablecoins_pct ?? null, 1, (n) => `Stablecoins in issue ${n > 0 ? "up" : "down"} ${Math.abs(n)}% in a month`]]),
    growth: vote("accelerating", "slowing", [[rel("HG=F", "GC=F", 13), 4, s3("Copper against gold")], [rel("IWM", "SPY", 13), 2, s3("Small against large US companies")], [rel("XLI", "XLU", 13), 3, s3("Industrial shares against utilities")]]),
  };
}

/** Fees users really paid, and where they are rising or falling fastest. */
export function feeChanges(d: any) {
  const rows = ((d?.protocols ?? []) as any[]).filter((p) => Number(p.total30d) >= 1_000_000 && Number(p.total60dto30d) >= 250_000 && !/stablecoin|cex|bridge/i.test(String(p.category ?? ""))).map((p) => ({ name: String(p.displayName ?? p.name), kind: String(p.category ?? p.protocolType ?? ""), fees_30_days_usd_m: r1(p.total30d / 1e6), change_pct: r1((p.total30d / p.total60dto30d - 1) * 100), source: `https://defillama.com/fees/${p.slug}` }));
  return { rising: rows.filter((r) => r.change_pct >= 20).sort((a, b) => b.change_pct * Math.log(b.fees_30_days_usd_m + 2) - a.change_pct * Math.log(a.fees_30_days_usd_m + 2)).slice(0, 12), falling: rows.filter((r) => r.change_pct <= -25).sort((a, b) => a.change_pct - b.change_pct).slice(0, 6) };
}
async function cryptoChanges() {
  const [stable, tvl, fees] = await Promise.all([get("https://stablecoins.llama.fi/stablecoins?includePrices=false"), get("https://api.llama.fi/v2/historicalChainTvl"), get("https://api.llama.fi/overview/fees?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true", 30_000)]);
  const sum = (k: string) => ((stable?.peggedAssets ?? []) as any[]).reduce((n, a) => n + (Number(a?.[k]?.peggedUSD) || 0), 0), now = sum("circulating"), before = sum("circulatingPrevMonth"), t = (Array.isArray(tvl) ? tvl : []) as { tvl: number }[], a = t[t.length - 31]?.tvl, b = t[t.length - 1]?.tvl;
  return { stablecoins_pct: now && before ? r1((now / before - 1) * 100) : null, locked_value_30_days_pct: a && b ? r1((b / a - 1) * 100) : null, ...(fees ? { fees: feeChanges(fees) } : { note: "The fee data didn't answer." }) };
}

export interface Changes { conditions: Conditions; read_at: string; [k: string]: unknown }
export async function whatChanged(focus: string[]): Promise<Changes | { error: string }> {
  const want = (k: string) => !focus.length || focus.includes(k), groups = Object.keys(GROUPS).filter(want);
  const symbols = [...new Set([...MACRO, "SPY", "IWM", "XLY", "XLP", "XLI", "XLU", "DX-Y.NYB", "GC=F", "HG=F", "CL=F", "ZW=F", ...groups.flatMap((g) => Object.keys(GROUPS[g]!))])];
  const [all, crypto] = await Promise.all([closes(symbols), want("crypto") ? cryptoChanges() : Promise.resolve(null)]);
  if (all.size < 8) return { error: "The market data service didn't answer. Say conditions couldn't be read; don't describe them from memory." };
  const world = all.get("ACWI"), btc = all.get("BTC-USD");
  return {
    read_at: new Date().toISOString(), conditions: readConditions(all, crypto ?? undefined), world_shares: world ? { one_month: change(world.p, 4), three_months: change(world.p, 13), one_year: change(world.p, 51) } : null,
    ...Object.fromEntries(groups.map((g) => [g, moves(GROUPS[g]!, all, g === "currencies_commodities" ? undefined : world)])),
    ...(crypto ? { crypto: { bitcoin: btc ? { one_month: change(btc.p, 4), three_months: change(btc.p, 13), one_year: change(btc.p, 51), below_high: r1((btc.p.at(-1)! / Math.max(...btc.p) - 1) * 100) } : null, ...crypto } } : {}),
    how: "Weekly closing prices in dollars, without dividends. Conditions are a count of signals, not a forecast, and past relationships may not repeat. A turn over one month is a place to look, not a reason to buy.",
  };
}

/** Live price, home index and trading for one share or coin, in the listing's own currency. */
export async function snapshot(kind: "stock" | "crypto", code: string, index = "^GSPC"): Promise<{ price: number; currency: string; traded: number | null; benchmark_code: string; benchmark_price: number | null } | null> {
  if (kind === "crypto") {
    const d = await get(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=gbp&ids=${encodeURIComponent(code.toLowerCase())},bitcoin`), row = Array.isArray(d) ? d.find((x: any) => x.id === code.toLowerCase()) : null, btc = Array.isArray(d) ? d.find((x: any) => x.id === "bitcoin") : null;
    return row?.current_price ? { price: row.current_price, currency: "GBP", traded: row.market_cap > 0 ? r1((row.total_volume / row.market_cap) * 100) : null, benchmark_code: "bitcoin", benchmark_price: btc?.current_price ?? null } : null;
  }
  const chart = async (s: string) => (await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=3mo&interval=1d`))?.chart?.result?.[0], [x, home] = await Promise.all([chart(code), chart(index)]), m = x?.meta;
  if (typeof m?.regularMarketPrice !== "number") return null;
  const minor = ["GBp", "ZAc", "ILA"].includes(m.currency), currency = ({ GBp: "GBP", ZAc: "ZAR", ILA: "ILS" } as Record<string, string>)[m.currency] ?? String(m.currency ?? ""), q = x.indicators?.quote?.[0] ?? {}, daily = ((q.volume ?? []) as number[]).map((n, i) => (n || 0) * (q.close?.[i] || 0)).filter((n) => n > 0), mid = [...daily].sort((a, b) => a - b)[daily.length >> 1] ?? null;
  const fx = currency === "GBP" ? 1 : (await chart(`${currency}GBP=X`))?.meta?.regularMarketPrice;
  return { price: m.regularMarketPrice / (minor ? 100 : 1), currency, traded: mid && fx ? Math.round((mid / (minor ? 100 : 1)) * fx / 1e4) / 100 : null, benchmark_code: index, benchmark_price: home?.meta?.regularMarketPrice ?? null };
}
/** Pounds for one unit of a currency. */
export async function toPounds(currency: string): Promise<number | null> {
  if (currency === "GBP") return 1;
  const p = (await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(currency)}GBP=X?range=5d&interval=1d`))?.chart?.result?.[0]?.meta?.regularMarketPrice; return typeof p === "number" && p > 0 ? p : null;
}
