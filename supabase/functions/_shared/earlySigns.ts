// Public evidence that tends to appear before most people notice it: official filings that name a coin, votes still open, exchange
// notices, how borrowed money is placed, what the options market expects, and use moving against the price. All free, no AI, and all
// open to anyone, so nothing here is inside information. Each sign says which way it leans and how weak it is on its own.
import { clean } from "./dealPackage/content.ts";
import { politeGet } from "./polite.ts";

const DAY = 86_400_000, r1 = (n: number) => Math.round(n * 10) / 10, isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const day = (back = 0) => new Date(Date.now() - back * DAY).toISOString().slice(0, 10), on = (ms: unknown) => { const n = Number(ms); return n > 0 ? new Date(n).toISOString().slice(0, 10) : ""; };
const words = (v: unknown, n = 160) => clean(v).replace(/\s+/g, " ").slice(0, n), okx = async (path: string) => { const d = await politeGet(`https://www.okx.com/api/v5/${path}`); return d?.code === "0" && Array.isArray(d.data) ? d.data as any[] : null; };
const other = async (url: string, init: RequestInit = {}) => { try { const r = await fetch(url, { ...init, headers: { "User-Agent": "FlowPulse research", Accept: "application/json", ...(init.headers ?? {}) }, signal: AbortSignal.timeout(15_000) }); return r.ok ? await r.json() : null; } catch { return null; } };

export type Lean = "for" | "against" | "unclear";
export interface Sign { kind: "filings" | "votes" | "exchange" | "positioning" | "options" | "use_against_price"; lean: Lean; says: string; items?: { what: string; date: string; url: string }[]; source: string; weakness: string }
const str = { type: "string" }, tool = (name: string, description: string, properties: Record<string, unknown>, required: string[]) => ({ name, description, schema: { type: "object" as const, properties, required } });
export const EARLY_TOOLS = [
  tool("early_signs", "Public evidence on one coin that often comes before the headlines: US filings naming it (funds, companies buying it) against the month before, governance votes open now, exchange listing and removal notices, how borrowed money is placed against its own recent range, the move options expect (bitcoin and ethereum), and whether its use and price disagree. Free. Call it for every finalist before you form a view.", { coin: { ...str, description: "CoinGecko id" } }, ["coin"]),
  tool("whats_coming", "What is building across the whole crypto market: new US rules and notices, large governance votes closing soon, exchange listings and removals, and projects whose fees are rising while the coin falls, or the reverse. Free. Call it once at the start of any market view or search for ideas.", {}, []),
];
export const EARLY_NAMES = new Set(EARLY_TOOLS.map((t) => t.name));
export const runEarlyTool = (name: string, a: any): Promise<any> => (name === "early_signs" ? earlySigns(a) : whatsComing());

// ───────── Sums, kept apart so they can be tested ─────────
/** Where the newest figure sits among the earlier ones: 0 lowest, 100 highest. Null without three weeks of them. */
export function standing(values: number[]): number | null { const [now, ...past] = values; if (!isNum(now) || past.length < 20) return null; return Math.round(past.filter((x) => x < now).length / past.length * 100); }
/** The move the options market expects by a date, either way, about two times in three. */
export const expectedMove = (ivPct: number, days: number) => r1(ivPct * Math.sqrt(Math.max(days, 0) / 365));
/** Use and price only count as disagreeing when both moved a good deal, so ordinary noise isn't reported as a finding. */
export function disagreement(use: number | null, price: number | null): Lean | null { if (!isNum(use) || !isNum(price)) return null; if (use >= 20 && price <= -10) return "for"; if (use <= -20 && price >= 10) return "against"; return null; }
/** A coin's name in a title, as a whole word. Short tickers need capitals, so NEAR isn't found in "near". */
export function names(title: string, name: string, symbol: string): boolean { const safe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), S = symbol.toUpperCase(); return (S.length > 1 && new RegExp(`(^|[^A-Za-z0-9])${safe(S)}(USDT?|USDC)?([^A-Za-z0-9]|$)`).test(title)) || (name.length > 4 && new RegExp(`\\b${safe(name)}\\b`).test(title)); }
export function crowd(funding: number[], ratio: number[]): { lean: Lean; says: string } | null {
  const f = standing(funding), l = standing(ratio); if (f === null && l === null) return null; const yearly = isNum(funding[0]) ? r1(funding[0] * 3 * 365 * 100) : null;
  const long = (f ?? 50) >= 90 && (yearly ?? 0) > 10 && (l ?? 90) >= 70, short = (f ?? 50) <= 10 && (yearly ?? 0) < 0;
  return { lean: long ? "against" : short ? "for" : "unclear", says: `${yearly === null ? "" : `Holding a borrowed bet on a rise ${yearly >= 0 ? "costs" : "pays"} about ${Math.abs(yearly)}% a year now, higher than ${f ?? "?"}% of its recent readings. `}${l === null ? "" : `Accounts betting on a rise outnumber the others ${ratio[0]} to 1, higher than ${l}% of recent days. `}${long ? "Crowded on the way up: a fall could force selling." : short ? "Crowded on the way down: a rise could force buying." : "Nothing extreme."}`.trim() };
}

// ───────── Each source ─────────
const PLAIN_WORD = /^(render|near|sky|maker|stellar|maple|flow|story|sei|sui|optimism|mantle|cosmos|compound|immutable|celestia|kite|river|stacks|beam|pump|plume|canton|midnight|provenance|gas|ontology|harmony|wormhole|sonic|safe|core|story|the graph|worldcoin|bonk|tron|cronos|flare|dash|neo|waves|horizen|decred|terra|drift|jupiter|kaia|orca|gate|venice token|trust wallet|basic attention token)$/i;
async function filings(name: string): Promise<Sign | null> {
  if (PLAIN_WORD.test(name)) return { kind: "filings", lean: "unclear", says: `"${name}" is also an everyday word, so filings naming the coin can't be counted reliably.`, source: "https://www.sec.gov/edgar/search/", weakness: "Use filing_search with the project's full name or a fund's name instead." };
  // Only new funds and company events are counted: quarterly and yearly reports all arrive in the same weeks, which would make every
  // coin look busy and then quiet.
  const q = encodeURIComponent(`"${name}"`), forms = encodeURIComponent("S-1,S-3,F-1,F-3,N-1A,485APOS,10-12G,8-K,6-K"), url = (from: number, to: number) => `https://efts.sec.gov/LATEST/search-index?q=${q}&forms=${forms}&dateRange=custom&startdt=${day(from)}&enddt=${day(to)}`;
  // This search fails at random and usually answers when asked again.
  const get = async (from: number, to: number) => { for (let i = 0; i < 4; i++) { const d = await other(url(from, to)); if (isNum(d?.hits?.total?.value)) return d; await new Promise((ok) => setTimeout(ok, 700)); } return null; };
  const now = await get(30, 0), before = now ? await get(60, 31) : null, n = now?.hits?.total?.value, was = before?.hits?.total?.value; if (!isNum(n) || !isNum(was)) return null;
  const seen = new Set<string>(), rank = (f: string) => (/^(S-1|N-1A|485APOS|19b-4|10-12G|F-1)/.test(f) ? 0 : /^(8-K|6-K)/.test(f) ? 1 : 2);
  const items = ((now.hits.hits ?? []) as any[]).map((h) => ({ s: h._source, id: String(h._id) })).sort((a, b) => rank(a.s.form) - rank(b.s.form) || String(b.s.file_date).localeCompare(a.s.file_date)).flatMap(({ s, id }) => { const who = words(s.display_names?.[0], 90).replace(/\s*\(CIK.*$/, ""), k = `${who}${s.form}`; if (!who || seen.has(k)) return []; seen.add(k); const [acc, file] = id.split(":"); return [{ what: `${who}: ${s.form}`, date: s.file_date, url: `https://www.sec.gov/Archives/edgar/data/${Number(s.ciks?.[0])}/${acc!.replace(/-/g, "")}/${file}` }]; }).slice(0, 6);
  return { kind: "filings", lean: n >= 5 && n > was * 1.5 ? "for" : "unclear", says: `${n}${now.hits.total.relation === "gte" ? " or more" : ""} US filings for new funds, share sales and company events named it in the last 30 days, against ${was} in the 30 before.`, items, source: "https://efts.sec.gov/LATEST/search-index", weakness: "A filing can be a fund applying, a company buying, or only a risk warning. Open it before using it. An application isn't an approval." };
}
/** Votes that moved away from the address the price service lists. Read on 2027-01-01. */
const SPACES: Record<string, string> = { aave: "aavedao.eth", uniswap: "uniswapgovernance.eth", "lido-dao": "lido-snapshot.eth", arbitrum: "arbitrumfoundation.eth", "cow-protocol": "cow.eth", "ethereum-name-service": "ens.eth", starknet: "starknet.eth", "1inch": "1inch.eth", morpho: "morpho.eth", gmx: "gmx.eth", "convex-finance": "cvx.eth", sushi: "sushigov.eth", balancer: "balancer.eth", ethena: "ethenagovernance.eth" };
const SNAP = "https://hub.snapshot.org/graphql", ask = (query: string) => other(SNAP, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query }) });
async function votes(space: string | null): Promise<Sign | null> {
  if (!space || !/^[a-z0-9.-]{3,80}$/i.test(space)) return null; const d = await ask(`{proposals(first:12,where:{space:"${space}"},orderBy:"end",orderDirection:desc){id title state end}}`), all = d?.data?.proposals as any[] | undefined; if (!all) return null;
  const recent = all.filter((p) => p.state !== "closed" || p.end * 1000 > Date.now() - 30 * DAY), open = recent.filter((p) => p.state !== "closed");
  return { kind: "votes", lean: "unclear", says: open.length ? `${open.length} governance ${open.length === 1 ? "vote is" : "votes are"} open or about to open.` : recent.length ? `No vote is open. ${recent.length} closed in the last 30 days.` : `No votes in the last 30 days at the address checked. The last one there ended ${all[0] ? on(all[0].end * 1000) : "before our records"}, so it may vote somewhere else.`, items: recent.slice(0, 6).map((p) => ({ what: `${words(p.title, 130)} (${p.state})`, date: on(p.end * 1000), url: `https://snapshot.box/#/s:${space}/proposal/${p.id}` })), source: `https://snapshot.box/#/s:${space}`, weakness: "Read each proposal: only those that change fees, buybacks, new supply or control matter to holders. Some projects vote elsewhere." };
}
async function notices(): Promise<{ title: string; date: string; url: string; removal: boolean }[] | null> {
  const [add, gone] = await Promise.all(["announcements-new-listings", "announcements-delistings"].map((t) => okx(`support/announcements?annType=${t}`))); if (!add && !gone) return null;
  const list = (rows: any[] | null, removal: boolean) => (rows?.[0]?.details ?? []).map((x: any) => ({ title: words(x.title), date: on(x.pTime), url: String(x.url), removal: removal && /delist/i.test(x.title) })); return [...list(add, false), ...list(gone, true)].filter((x) => x.date >= day(60)).sort((a, b) => b.date.localeCompare(a.date));
}
async function exchange(name: string, symbol: string): Promise<Sign | null> {
  const [n, pairs] = await Promise.all([notices(), politeGet("https://api.exchange.coinbase.com/products")]); if (!n && !Array.isArray(pairs)) return null;
  const mine = (n ?? []).filter((x) => names(x.title, name, symbol)).slice(0, 5), own = (Array.isArray(pairs) ? pairs : []).filter((p: any) => p.base_currency === symbol.toUpperCase()), limited = own.length > 0 && own.every((p: any) => p.trading_disabled || p.cancel_only || p.limit_only || p.status !== "online"), bad = limited || mine.some((x) => x.removal);
  return { kind: "exchange", lean: bad ? "against" : "unclear", says: `${mine.length ? `${mine.length} OKX ${mine.length === 1 ? "notice names" : "notices name"} it in the last 60 days.` : "No OKX notice names it in the last 60 days."} ${!Array.isArray(pairs) ? "" : limited ? "Coinbase has restricted trading in it." : own.length ? "It trades normally on Coinbase." : "It isn't traded on Coinbase's main exchange."}`.trim(), items: mine.map((x) => ({ what: x.title, date: x.date, url: x.url })), source: "https://www.okx.com/help/category/announcements", weakness: "Two exchanges only. A listing often brings a brief jump that fades. A removal notice is the stronger sign." };
}
async function positioning(symbol: string): Promise<Sign | null> {
  const c = symbol.toUpperCase(); if (!/^[A-Z0-9]{2,12}$/.test(c)) return null; const [f, l] = await Promise.all([okx(`public/funding-rate-history?instId=${c}-USDT-SWAP&limit=90`), okx(`rubik/stat/contracts/long-short-account-ratio?ccy=${c}&period=1D`)]), list = (rows: any[] | null, pick: (x: any) => unknown) => (rows ?? []).map((x) => Number(pick(x))).filter(isNum), r = crowd(list(f, (x) => x.fundingRate), list(l, (x) => x[1]).slice(0, 90)); if (!r) return null;
  return { kind: "positioning", ...r, source: `https://www.okx.com/trade-swap/${c.toLowerCase()}-usdt-swap`, weakness: "One exchange. Crowding can last for weeks, so it says where the pain would be, not when." };
}
async function options(id: string): Promise<Sign | null> {
  const c = ({ bitcoin: "BTC", ethereum: "ETH" } as Record<string, string>)[id]; if (!c) return null; const d = await politeGet(`https://www.deribit.com/api/v2/public/get_book_summary_by_currency?currency=${c}&kind=option`), rows = d?.result as any[] | undefined; if (!rows?.length) return null;
  const by = new Map<string, any[]>(); for (const x of rows) { const m = /^[A-Z]+-(\d{1,2}[A-Z]{3}\d{2})-(\d+)-([CP])$/.exec(x.instrument_name); if (m) by.set(m[1]!, [...(by.get(m[1]!) ?? []), { ...x, strike: Number(m[2]), call: m[3] === "C" }]); }
  const when = (e: string) => Date.parse(`${e.slice(0, -5)} ${e.slice(-5, -2)} 20${e.slice(-2)} 08:00 UTC`), oi = (a: any[]) => a.reduce((n, x) => n + (x.open_interest || 0), 0), dates = [...by].map(([e, a]) => ({ e, a, days: (when(e) - Date.now()) / DAY, open: oi(a) })).filter((x) => x.days > 3); if (!dates.length) return null;
  const pick = [...dates].sort((a, b) => b.open - a.open).slice(0, 2).sort((a, b) => a.days - b.days), told = pick.flatMap(({ a, days }) => { const spot = a[0].underlying_price, near = [...a].filter((x) => x.mark_iv > 0).sort((x, y) => Math.abs(x.strike - spot) - Math.abs(y.strike - spot))[0]; return near ? [`by ${on(Date.now() + days * DAY)}, a move of about ${expectedMove(near.mark_iv, days)}% either way`] : []; }), puts = oi(rows.filter((x) => /-P$/.test(x.instrument_name))), calls = oi(rows.filter((x) => /-C$/.test(x.instrument_name)));
  return { kind: "options", lean: "unclear", says: `Options expect ${told.join("; and ")}. There are ${calls ? r1(puts / calls) : "?"} contracts protecting against a fall for each one betting on a rise.`, source: `https://www.deribit.com/statistics/${c}/volatility-index`, weakness: "This is the size of move being paid for, about two times in three. It gives no direction." };
}
const key = (v: unknown) => String(v ?? "").toLowerCase().replace(/^parent#/, "").replace(/[^a-z0-9]/g, "");
/** Fees by project, with the versions of one project added together. */
async function fees(): Promise<Map<string, { now: number; before: number }> | null> {
  const d = await politeGet("https://api.llama.fi/overview/fees?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true", 30_000); if (!Array.isArray(d?.protocols)) return null; const out = new Map<string, { now: number; before: number }>();
  for (const p of d.protocols) { if (p.category === "Stablecoin Issuer") continue; const k = key(p.parentProtocol ?? p.displayName ?? p.name), x = out.get(k) ?? { now: 0, before: 0 }; x.now += isNum(p.total30d) ? p.total30d : 0; x.before += isNum(p.total60dto30d) ? p.total60dto30d : 0; out.set(k, x); } return out;
}
const grew = (x?: { now: number; before: number }) => (x && x.before >= 100_000 ? r1((x.now / x.before - 1) * 100) : null);
async function use(id: string, name: string, price30: number | null): Promise<Sign | null> {
  const all = await fees(), x = all?.get(key(name)) ?? all?.get(key(id)), g = grew(x); if (g === null || !isNum(price30)) return null; const d = disagreement(g, price30);
  return { kind: "use_against_price", lean: d ?? "unclear", says: `Fees paid by users ${g >= 0 ? "rose" : "fell"} ${Math.abs(g)}% in 30 days while the price ${price30 >= 0 ? "rose" : "fell"} ${Math.abs(r1(price30))}%. ${d === "for" ? "Use is growing while the price falls." : d === "against" ? "The price is rising while use falls." : "They don't clearly disagree."}`, source: "https://defillama.com/fees", weakness: "Fees jump with one busy week or with rewards, and may never reach holders. Check what holders receive." };
}

export async function earlySigns(a: any): Promise<any> {
  const id = String(a?.coin ?? "").trim().toLowerCase(); if (!/^[a-z0-9-]{1,60}$/.test(id)) return { error: "Give a CoinGecko id." };
  const c = await politeGet(`https://api.coingecko.com/api/v3/coins/${id}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false`); if (!c?.name) return { error: "The coin data service didn't answer, or there is no such coin. Check the id, try once more, then say it is unavailable." };
  const name = words(c.name, 60), symbol = String(c.symbol ?? ""), space = SPACES[id] ?? /snapshot\.(?:org|box)\/#\/(?:s:|eth\/)?([^/?\s]+)/.exec(String(c.links?.snapshot_url ?? ""))?.[1] ?? null, price30 = c.market_data?.price_change_percentage_30d;
  const safe = (p: Promise<Sign | null>) => p.catch(() => null), jobs: [Sign["kind"], Promise<Sign | null>][] = [["filings", safe(filings(name))], ["votes", safe(votes(space))], ["exchange", safe(exchange(name, symbol))], ["positioning", safe(positioning(symbol))], ["options", safe(options(id))], ["use_against_price", safe(use(id, name, isNum(price30) ? price30 : null))]];
  const got = await Promise.all(jobs.map(([, p]) => p)), signs = got.filter((x): x is Sign => !!x), missing = jobs.filter(([k], i) => !got[i] && !(k === "options" && !["bitcoin", "ethereum"].includes(id))).map(([k]) => k), n = (l: Lean) => signs.filter((s) => s.lean === l).length;
  return { as_of: new Date().toISOString(), coin: id, name, signs, count: { for: n("for"), against: n("against"), unclear: n("unclear") }, ...(missing.length ? { nothing_found_or_no_answer: missing } : {}), sources: [...new Set(signs.flatMap((s) => [s.source, ...(s.items ?? []).map((i) => i.url)]))].slice(0, 24),
    how: "All public. None of these has been proven to predict prices, and most coins most weeks show nothing. Two or more independent signs that agree deserve a closer look; one alone is a question to answer. Open the filing, vote or notice before you rely on it, and ask whether the price has moved already." };
}

export async function whatsComing(): Promise<any> {
  const rules = other(`https://www.federalregister.gov/api/v1/documents.json?conditions%5Bterm%5D=%22crypto+asset%22+%7C+%22digital+asset%22&conditions%5Bpublication_date%5D%5Bgte%5D=${day(30)}&order=newest&per_page=8&fields%5B%5D=title&fields%5B%5D=publication_date&fields%5B%5D=type&fields%5B%5D=html_url&fields%5B%5D=comments_close_on`);
  const big = ask(`{proposals(first:40,where:{state:"active"},orderBy:"scores_total",orderDirection:desc){id title end space{id name followersCount verified}}}`), rows = politeGet("https://api.coingecko.com/api/v3/coins/markets?vs_currency=gbp&order=market_cap_desc&per_page=250&page=1&price_change_percentage=30d");
  const [r, v, n, top, f] = await Promise.all([rules, big, notices().catch(() => null), rows, fees().catch(() => null)]);
  const gaps = Array.isArray(top) && f ? top.flatMap((c: any) => { const x = f.get(key(c.name)) ?? f.get(key(c.id)), g = grew(x), p = c.price_change_percentage_30d_in_currency, d = disagreement(g, p); return d && x!.now >= 500_000 ? [{ coin: c.id, name: words(c.name, 60), fees_30_days_pct: g!, price_30_days_pct: r1(p), fees_usd_m: r1(x!.now / 1e6), lean: d }] : []; }).sort((a: any, b: any) => b.fees_usd_m - a.fees_usd_m) : null;
  const out = {
    new_us_rules_and_notices: Array.isArray(r?.results) ? r.results.map((x: any) => ({ title: words(x.title, 200), type: x.type, date: x.publication_date, ...(x.comments_close_on ? { comments_close: x.comments_close_on } : {}), url: x.html_url })) : null,
    large_votes_open: Array.isArray(v?.data?.proposals) ? v.data.proposals.filter((p: any) => p.space?.verified && p.space.followersCount >= 5000).slice(0, 10).map((p: any) => ({ project: words(p.space.name, 60), title: words(p.title, 140), closes: on(p.end * 1000), url: `https://snapshot.box/#/s:${p.space.id}/proposal/${p.id}` })) : null,
    exchange_notices: n ? n.filter((x) => x.date >= day(21)).slice(0, 12).map(({ removal, ...x }) => ({ ...x, kind: removal ? "removal" : "listing or change" })) : null,
    use_rising_price_falling: gaps ? gaps.filter((x: any) => x.lean === "for").slice(0, 8) : null, price_rising_use_falling: gaps ? gaps.filter((x: any) => x.lean === "against").slice(0, 8) : null,
  }, missing = Object.entries(out).filter(([, x]) => x === null).map(([k]) => k);
  return { as_of: new Date().toISOString(), ...out, ...(missing.length ? { not_available: missing } : {}), sources: ["https://www.federalregister.gov/", "https://snapshot.box/", "https://www.okx.com/help/category/announcements", "https://defillama.com/fees", "https://www.coingecko.com/"],
    how: "All public. These are places to look, not picks. Projects are matched to coins by name, so some are missed. Check early_signs and what reaches holders before saying a gap between use and price means anything." };
}
