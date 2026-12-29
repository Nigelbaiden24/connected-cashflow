// Where money and use are moving in crypto (2026-12-29): stablecoins and deposits by network, trading and fees by project, how the
// largest coins have done against bitcoin, and the state of the bitcoin network. Free public figures and arithmetic, no AI.
import { politeGet } from "./polite.ts";
const get = politeGet;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v), r1 = (n: number) => Math.round(n * 10) / 10;
const mid = (a: number[]) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? r1(s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2) : null; };
export const change = (now: unknown, then: unknown) => (isNum(now) && isNum(then) && then > 0 ? r1((now / then - 1) * 100) : null);
const bn = (n: unknown) => (isNum(n) ? Math.round(n / 1e7) / 100 : null), m1 = (n: unknown) => (isNum(n) ? r1(n / 1e6) : null);

export const FLOW_TOOLS = [
  { name: "crypto_flows", description: "Where money and use are moving: stablecoins and deposits on the largest networks with their 30-day change, decentralised trading volume, the projects whose users pay the most fees, and what the issuers of dollar coins earn on their reserves, each with the change on the month before. Free. Use it for market outlooks and to tell real use from price moves.", schema: { type: "object" as const, properties: {}, required: [] as string[] } },
  { name: "crypto_strength", description: "The 100 largest coins against bitcoin over 7 days, 30 days and a year: how many beat it, the middle result, the strongest and weakest, and the largest sectors' daily change. Stablecoins and wrapped copies are left out. Free.", schema: { type: "object" as const, properties: {}, required: [] as string[] } },
  { name: "bitcoin_network", description: "The bitcoin network: computing power, active addresses and payments against their own past year, fees to send now and the next difficulty change. Free.", schema: { type: "object" as const, properties: {}, required: [] as string[] } },
];
export const FLOW_NAMES = new Set(FLOW_TOOLS.map((t) => t.name));
export async function runFlowTool(name: string): Promise<any> { return name === "crypto_flows" ? await flows() : name === "crypto_strength" ? await strength() : await network(); }

async function flows() {
  const L = "https://api.llama.fi", S = "https://stablecoins.llama.fi", q = "?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true";
  const [stable, chains] = await Promise.all([get(`${S}/stablecoinchains`), get(`${L}/v2/chains`)]), usd = (x: any) => Number(x?.totalCirculatingUSD?.peggedUSD), DAY = 86_400;
  const top = (Array.isArray(stable) ? stable : []).filter((x: any) => usd(x) > 0).sort((a: any, b: any) => usd(b) - usd(a)).slice(0, 7), deposits = (Array.isArray(chains) ? chains : []).filter((x: any) => isNum(x.tvl)).sort((a: any, b: any) => b.tvl - a.tvl).slice(0, 8);
  const back = (rows: any, value: (x: any) => number) => { const a = Array.isArray(rows) ? rows : [], last = a[a.length - 1], then = last && a.filter((x: any) => Number(x.date) <= Number(last.date) - 30 * DAY).pop(); return last && then ? change(value(last), value(then)) : null; };
  const [s30, d30] = await Promise.all([Promise.all(top.map(async (x: any) => back(await get(`${S}/stablecoincharts/${encodeURIComponent(x.name)}`), (r) => Number(r.totalCirculatingUSD?.peggedUSD)))), Promise.all(deposits.map(async (x: any) => back(await get(`${L}/v2/historicalChainTvl/${encodeURIComponent(x.name)}`), (r) => Number(r.tvl))))]);
  // These two answers are large, so they are read one after the other and cut down at once.
  const dex = await get(`${L}/overview/dexs${q}`, 30_000).then((d) => { const x = d && total(d.protocols, (c) => c === "Dexs"); return x && { ...x, largest: largest(d.protocols.filter((p: any) => p.category === "Dexs")), counted: "Decentralised exchanges only. Prediction markets, bridges and launch sites are left out, so this is lower than totals that include them.", prediction_markets: total(d.protocols, (c) => c === "Prediction Market") }; });
  const fee = await get(`${L}/overview/fees${q}`, 30_000).then((d) => { const x = d && total(d.protocols, (c) => c !== ISSUER); return x && { users: { ...x, largest: largest(d.protocols.filter((p: any) => p.category !== ISSUER)) }, issuers: { ...total(d.protocols, (c) => c === ISSUER), largest: largest(d.protocols.filter((p: any) => p.category === ISSUER)).slice(0, 4), what_it_is: "Mostly interest the issuers of dollar coins earn on their reserves. Users don't pay it, so it says nothing about demand from users." } }; });
  const out = { stablecoins_by_network: top.length ? top.map((x: any, i: number) => ({ network: x.name, dollar_coins_usd_bn: bn(usd(x)), thirty_days_pct: s30[i] })) : null, deposits_by_network: deposits.length ? deposits.map((x: any, i: number) => ({ network: x.name, usd_bn: bn(x.tvl), thirty_days_pct: d30[i] })) : null, decentralised_trading: dex, fees_paid_by_users: fee?.users ?? null, income_of_dollar_coin_issuers: fee?.issuers ?? null };
  const missing = Object.entries(out).filter(([, v]) => !v).map(([k]) => k);
  return { as_of: new Date().toISOString(), ...out, ...(missing.length ? { not_available: missing } : {}), sources: ["https://defillama.com/chains", "https://defillama.com/stablecoins/chains", "https://defillama.com/dexs", "https://defillama.com/fees"], how: "Totals add up the projects DefiLlama lists, and a few trades can be counted by two projects. Deposits are counted in dollars, so they rise and fall with coin prices as well as with money moving. Fees show use, not profit, and holders of a coin may receive none of them." };
}
const ISSUER = "Stablecoin Issuer";
/** A total for one kind of project, because the published totals mix kinds: trading with prediction markets, and users' fees with interest on reserves. */
export function total(rows: any, want: (category: string) => boolean): { thirty_days_usd_bn: number | null; against_the_30_days_before_pct: number | null } | null {
  const r = (Array.isArray(rows) ? rows : []).filter((x: any) => want(String(x?.category ?? ""))); if (!r.some((x: any) => isNum(x.total30d) && x.total30d > 0)) return null; // projects that stopped still count in the month before
  const sum = (k: string) => r.reduce((n: number, x: any) => n + (isNum(x[k]) ? x[k] : 0), 0); return { thirty_days_usd_bn: bn(sum("total30d")), against_the_30_days_before_pct: change(sum("total30d"), sum("total60dto30d")) };
}
export function largest(rows: any): { project: string; kind: string; thirty_days_usd_m: number | null; against_the_30_days_before_pct: number | null }[] {
  return (Array.isArray(rows) ? rows : []).filter((x: any) => isNum(x?.total30d) && x.total30d > 0).sort((a: any, b: any) => b.total30d - a.total30d).slice(0, 10).map((x: any) => ({ project: x.displayName ?? x.name, kind: x.category ?? "", thirty_days_usd_m: m1(x.total30d), against_the_30_days_before_pct: isNum(x.change_30dover30d) ? r1(x.change_30dover30d) : null }));
}

const COPY = /\b(wrapped|staked|bridged|restaked|liquid staked|tokenized|treasury|money market|usd|dollar|eur|gold)\b|^(st|w|cb|we|r|s|js|ez|sol)(eth|btc|sol|avax|hype)$/i;
/** Coins that move on their own: not a stablecoin, a wrapped copy or a tokenised fund. */
export const ownPrice = (c: any) => !COPY.test(`${c?.name ?? ""}`) && !COPY.test(String(c?.symbol ?? "")) && !/usd|eur$/i.test(String(c?.symbol ?? "")) && !(Math.abs(Number(c?.price_change_percentage_30d_in_currency)) < 0.6 && Math.abs(Number(c?.price_change_percentage_1y_in_currency ?? 0)) < 12);
export function against(rows: any[], key: string) {
  const btc = rows.find((c) => c.id === "bitcoin")?.[key], all = rows.filter((c) => c.id !== "bitcoin" && isNum(c[key])); if (!isNum(btc) || all.length < 10) return null;
  const s = [...all].sort((a, b) => b[key] - a[key]), show = (c: any) => `${c.name} ${r1(c[key])}%`;
  return { bitcoin_pct: r1(btc), coins_compared: all.length, beat_bitcoin: all.filter((c) => c[key] > btc).length, rose: all.filter((c) => c[key] > 0).length, middle_coin_pct: mid(all.map((c) => c[key])), strongest: s.slice(0, 5).map(show), weakest: s.slice(-5).reverse().map(show) };
}
async function strength() {
  const [top, cats] = await Promise.all([get("https://api.coingecko.com/api/v3/coins/markets?vs_currency=gbp&order=market_cap_desc&per_page=130&page=1&price_change_percentage=7d,30d,1y"), get("https://api.coingecko.com/api/v3/coins/categories?order=market_cap_desc")]);
  if (!Array.isArray(top)) return { error: "The price service didn't answer. Try again in a minute." };
  const rows = top.filter(ownPrice).slice(0, 100), P = "price_change_percentage_", fall = rows.map((c: any) => Number(c.ath_change_percentage)).filter(isNum);
  return { as_of: new Date().toISOString(), in_pounds: true, seven_days: against(rows, `${P}7d_in_currency`), thirty_days: against(rows, `${P}30d_in_currency`), one_year: against(rows, `${P}1y_in_currency`), middle_fall_from_highest_price_pct: mid(fall),
    largest_sectors: Array.isArray(cats) ? cats.filter((c: any) => isNum(c.market_cap) && isNum(c.market_cap_change_24h) && !/stablecoin|ecosystem|portfolio|index|holdings|made in|alleged|native/i.test(c.name)).slice(0, 12).map((c: any) => ({ sector: c.name, usd_bn: bn(c.market_cap), one_day_pct: r1(c.market_cap_change_24h) })) : null,
    sources: ["https://www.coingecko.com/", "https://www.coingecko.com/en/categories"], how: "Today's largest coins are the ones that survived, so yearly results look better than an investor's would have been. Sectors overlap: one coin can be in several." };
}

async function network() {
  const B = (n: string) => get(`https://api.blockchain.info/charts/${n}?timespan=1year&format=json&sampled=false`);
  const [hash, addr, tx, fee, diff] = await Promise.all([B("hash-rate"), B("n-unique-addresses"), B("n-transactions"), get("https://mempool.space/api/v1/fees/recommended"), get("https://mempool.space/api/v1/difficulty-adjustment")]);
  const read = (x: any, unit: number) => weekly(((x?.values ?? []) as any[]).map((v) => Number(v.y) / unit).filter(isNum));
  const out = { computing_power_eh_a_second: read(hash, 1e6), active_addresses_a_day: read(addr, 1), payments_a_day: read(tx, 1), fee_now_sat_per_vbyte: isNum(fee?.halfHourFee) ? fee.halfHourFee : null, next_difficulty_change_pct: isNum(diff?.difficultyChange) ? { estimate: r1(diff.difficultyChange), blocks_to_go: diff.remainingBlocks, the_one_before_pct: r1(diff.previousRetarget) } : null };
  const missing = Object.entries(out).filter(([, v]) => v === null).map(([k]) => k);
  return { as_of: new Date().toISOString(), ...out, ...(missing.length ? { not_available: missing } : {}), sources: ["https://www.blockchain.com/explorer/charts", "https://mempool.space/mining"], how: "Seven-day averages against the past year. An address isn't a person, and one person can use many. More computing power means more is spent securing the network; it doesn't set the price." };
}
/** The latest seven-day average, how it compares with 90 days ago, and where it sits in the year. */
export function weekly(v: number[]) {
  const avg = v.map((_, i) => (i >= 6 ? v.slice(i - 6, i + 1).reduce((n, x) => n + x, 0) / 7 : NaN)).filter(isNum); if (avg.length < 100) return null;
  const now = avg[avg.length - 1]!, past = avg.slice(0, -1); return { seven_day_average: now >= 100 ? Math.round(now) : r1(now), ninety_days_pct: change(now, avg[avg.length - 91]), higher_than_pct_of_the_year: Math.round((past.filter((x) => x < now).length / past.length) * 100) };
}
