// Stocks and crypto for the investment expert, UK and worldwide: where to look, live prices, valuation maths and a verdict
// that the evidence can lower. The AI chooses what to research and explains it. Prices come from market data, arithmetic is
// done here, and a company figure only counts if it is on a page that was opened. Nothing here runs by itself.
// The same file is in FlowPulse and RecRoute (supabase/functions/_shared/marketsExpert.ts): change both together.

import { tooOld } from "./fresh.ts";

export interface Found { title: string; url: string; description?: string }
export interface MarketsIO {
  /** Web search. null means the service didn't answer. */
  search(query: string): Promise<Found[] | null>;
  /** The text of a page already opened in this conversation, or null. */
  pageText(url: string): Promise<string | null> | string | null;
  /** What has been looked up so far, for the verdict. */
  evidence(): Promise<Evidence> | Evidence;
}
export interface Evidence { priced: string[]; valued: string[]; coins: string[]; pages: string[] }

// ───────── Markets ─────────
type Market = { name: string; index: string; suffix: string; filings: string; notes: string };
export const MARKETS: Record<string, Market> = {
  uk: { name: "United Kingdom", index: "^FTSE", suffix: ".L", filings: "RNS announcements (londonstockexchange.com, investegate.co.uk), Companies House, the company's results pages", notes: "Prices are quoted in pence. Stamp duty of 0.5% usually applies to main-market shares and not to AIM. AIM and small companies can be hard to sell. Many large companies earn mostly abroad, so sterling matters." },
  us: { name: "United States", index: "^GSPC", suffix: "", filings: "10-K, 10-Q and 8-K filings at sec.gov, the company's investor relations pages", notes: "Dollar exposure for a UK buyer. Dividend withholding tax is usually cut to 15% with a W-8BEN form. A few very large companies drive the index." },
  europe: { name: "Europe", index: "^STOXX", suffix: ".DE .PA .AS .MI .MC .SW .ST .CO .OL .HE .BR", filings: "company results pages, Euronext, Deutsche Börse and SIX notices, national regulators", notes: "Several currencies, different dividend taxes by country, and transaction taxes in France, Italy and Spain." },
  japan: { name: "Japan", index: "^N225", suffix: ".T", filings: "TDnet and EDINET, English results on company sites, jpx.co.jp", notes: "Governance reform and share buybacks, cash-rich balance sheets, yen exposure, financial years mostly ending in March." },
  china_hk: { name: "China and Hong Kong", index: "^HSI", suffix: ".HK .SS .SZ", filings: "hkexnews.hk, exchange notices, 20-F filings for US listings", notes: "State policy, VIE structures that don't give ownership of the operating company, sanctions and delisting risk." },
  india: { name: "India", index: "^NSEI", suffix: ".NS .BO", filings: "nseindia.com, bseindia.com, company results pages", notes: "Strong growth is often already in the price. Foreign individuals usually need a fund or a US or London listing. Rupee exposure." },
  asia_pacific: { name: "Korea, Taiwan, Singapore and Australia", index: "^AXJO", suffix: ".KS .TW .SI .AX", filings: "asx.com.au, sgx.com, company results pages", notes: "Cyclical exporters, miners and chipmakers. Taiwan and Korea carry geopolitical risk." },
  canada: { name: "Canada", index: "^GSPTSE", suffix: ".TO .V", filings: "sedarplus.ca, company results pages", notes: "Banks, energy and mining. Venture-listed miners often issue new shares." },
  emerging: { name: "Other emerging markets", index: "EEM", suffix: ".SA .MX .JO .SR .JK", filings: "exchange notices, 20-F filings, company results pages", notes: "Currency, politics, governance and access can matter more than the company." },
};
const STYLES: Record<string, { stock: string; crypto: string }> = {
  quality: { stock: "high return on capital consistent free cash flow growth", crypto: "established network real fee revenue growing users" },
  value: { stock: "trading below peers and its own history earnings upgrade buyback", crypto: "low price to fees revenue compared with peers" },
  growth: { stock: "revenue growth accelerating raised guidance order book", crypto: "fastest growing fees total value locked active users" },
  income: { stock: "dividend covered by free cash flow raised dividend low debt", crypto: "staking yield paid from fees rather than new tokens" },
  turnaround: { stock: "new management recovery debt reduced return to profit", crypto: "protocol relaunch fees recovering after decline" },
  small_companies: { stock: "small cap director buying profitable niche leader", crypto: "smaller token real revenue little dilution audited" },
  theme: { stock: "suppliers and beneficiaries order growth", crypto: "infrastructure protocol adoption" },
};

export const MARKETS_BRIEF = `
STOCKS AND CRYPTO (you cover these as fully as physical assets, in the UK and worldwide)
The administrator uses this research to decide what to follow and which reports to write. You identify listed companies and cryptoassets worth investigating, say how good the case is and why, and show what would prove it wrong. Hold them to the same standard as a deal: evidence first, arithmetic from the tools, every return after costs and compared with something simpler.

WHERE TO LOOK
- Never treat the United States as the whole market. When no market is named, look at the UK first and at least two other regions, then compare the best from each. Markets: ${Object.entries(MARKETS).map(([k, m]) => `${k} (${m.name}; share codes ${m.suffix || "with no ending"}; go to ${m.filings})`).join("; ")}.
- What to know about each: ${Object.values(MARKETS).map((m) => `${m.name}: ${m.notes}`).join(" ")}
- Good hunting grounds: raised guidance the price hasn't followed; directors buying with their own money; spin-offs; new managers with a record; suppliers to a boom rather than the famous name; companies whose cash flow is far better than their profit; sectors sold off for a reason that doesn't apply to every member. Think one step on: who sells to, competes with or depends on the obvious winner?

WHAT MAKES A STOCK A GOOD INVESTMENT: answer each with evidence
1. Business: what it sells, to whom, and why customers can't easily leave. 2. Numbers: revenue and profit over at least three years, margins, return on capital, and cash flow against profit. 3. Balance sheet: net debt against EBITDA, interest cover, when debt falls due, new shares issued. 4. Management: record, own shareholding, pay, how they have spent money. 5. Price: multiples against its own past and its peers, and the growth the price already assumes. 6. Catalyst: what could change opinions, and when. 7. What the market may be missing, and why you might be the one who is wrong.
Warning signs: profit without cash, repeated "one-off" costs, rising debt with falling margins, constant share issues, one customer, auditor or finance director leaving, promotion instead of results.
Value each type properly: banks and insurers on book value and return on equity, property on net asset value and debt, miners and energy on a normal commodity price, not today's, and loss-making companies on cash left and new shares needed.

WHAT MAKES A CRYPTOASSET A GOOD INVESTMENT: answer each with evidence
1. Purpose: what it does that needs a token. 2. Use: fees and revenue paid by users, not rewards paid to them. 3. Who gets the value: do holders receive anything, or only the company? 4. Supply: circulating against total, unlock dates, who holds most. 5. Liquidity: could it be sold in a bad week? 6. Security: audits, past exploits, who controls the keys and bridges. 7. Law: its position in the UK, EU and US. 8. Position in the cycle: most coins fall with bitcoin, often much further. Bitcoin has no cash flow: judge it on scarcity, adoption, holders and macro conditions, and say that is what you're doing.
Refuse to rank as a candidate any coin with anonymous controllers of its funds, supply held by a few wallets, yields nobody can explain, or volume that is mostly promotion.

THE METHOD, for "find me stocks", "find me crypto" or "is X a good investment?"
1. market_ideas in the regions that fit, for a long list. These are leads. Drop most of them quickly and say why.
2. price_history for the best four to six: returns, falls and the comparison with their own index, in sterling too. For coins, crypto_facts as well.
3. Read primary sources for the best two or three: the latest results or filing, then one independent critical view. For each, search for the case against it.
4. value_stock with figures from those pages. Never work out a multiple, growth rate or return yourself.
5. investment_case for each finalist. It checks your evidence and may lower your verdict. Report the verdict it returns, not the one you sent.
6. Answer with a ranked table (name and code, market, verdict, why in one line, biggest risk), then for each finalist: why it stands out, the numbers, what the price already assumes, low, middle and high cases, the catalyst, the risks, and what would prove it wrong. If nothing is good enough, say so. A short honest list beats a full one.
Three finalists at most per request.

SAYING IT PROPERLY
"Strong candidate" means the evidence is good enough to take further. It is a research view, not an instruction to buy, and it isn't suited to any one person. Never set a price target, promise a return or say something can't lose. Shares and cryptoassets promoted to the public in the UK are regulated: material for clients needs an FCA-authorised firm's approval or a valid exemption, so say this when the administrator wants to publish or send a pick.`;

// ───────── Maths ─────────
const r1 = (n: number) => Math.round(n * 10) / 10;
const yearly = (total: number, years: number) => (Math.pow(total, 1 / years) - 1) * 100;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export interface Series { t: number[]; p: number[] }
/** Returns with dividends reinvested, swings and falls, from weekly prices. */
export function performance(s: Series) {
  const n = s.p.length; if (n < 10) return null;
  const last = s.p[n - 1]!, end = s.t[n - 1]!, YEAR = 365.25 * 86_400;
  const since = (y: number) => {
    const target = end - y * YEAR; if (s.t[0]! > target + 21 * 86_400) return null;
    let i = 0; while (i < n - 1 && s.t[i + 1]! <= target) i++;
    return last / s.p[i]!;
  };
  let peak = 0, worst = 0; for (const p of s.p) { peak = Math.max(peak, p); worst = Math.min(worst, p / peak - 1); }
  const moves = s.p.slice(1).map((p, i) => Math.log(p / s.p[i]!)), mean = moves.reduce((a, b) => a + b, 0) / moves.length;
  const swing = Math.sqrt(moves.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, moves.length - 1)) * Math.sqrt(52) * 100;
  const y1 = since(1), y3 = since(3), y5 = since(4.95);
  return { one_year_pct: y1 && r1((y1 - 1) * 100), three_years_a_year_pct: y3 && r1(yearly(y3, 3)), five_years_a_year_pct: y5 && r1(yearly(y5, 4.95)), yearly_swing_pct: r1(swing), biggest_fall_pct: r1(worst * 100), below_peak_pct: r1((last / peak - 1) * 100) };
}

const UNIT: Record<string, number> = { "": 1, k: 1e3, m: 1e6, bn: 1e9, tn: 1e12 };
export interface Figure { value: number; unit?: string; source_url: string }
/** Whether a figure is written on a page, as given. */
export function onPage(f: Figure, text: string | null): boolean {
  if (!text) return false;
  const want = Math.abs(f.value);
  for (const m of text.matchAll(/\d[\d,]*(?:\.\d+)?/g)) if (Number(m[0].replace(/,/g, "")) === want) return true;
  return false;
}
const amount = (f?: Figure) => (f && isNum(f.value) ? f.value * (UNIT[f.unit ?? ""] ?? 1) : null);

export interface Case { growth_pct: number; exit_multiple: number }
export interface Facts { market_cap: number; revenue: number | null; revenue_earlier?: number | null; years_between?: number; operating_profit?: number | null; ebitda?: number | null; net_profit?: number | null; free_cash_flow?: number | null; net_debt?: number | null; interest_cost?: number | null; dividends?: number | null; book_equity?: number | null; share_change_pct_a_year?: number }

/** Multiples, health checks, the growth the price assumes, and what three cases would return over five years. All in one currency. */
export function valuation(f: Facts, cases?: { low: Case; middle: Case; high: Case }) {
  const over = (a: number | null | undefined, b: number | null | undefined) => (isNum(a) && isNum(b) && b > 0 ? r1(a / b) : null), share = (a: number | null | undefined, b: number | null | undefined) => (isNum(a) && isNum(b) && b > 0 ? r1((a / b) * 100) : null);
  const ev = isNum(f.net_debt) ? f.market_cap + f.net_debt : null, notes: string[] = [];
  const growth = isNum(f.revenue) && isNum(f.revenue_earlier) && f.revenue_earlier > 0 && (f.years_between ?? 0) >= 1 ? r1(yearly(f.revenue / f.revenue_earlier, f.years_between!)) : null;
  const multiples = { price_to_earnings: over(f.market_cap, f.net_profit), price_to_sales: over(f.market_cap, f.revenue), enterprise_value_to_ebitda: over(ev, f.ebitda), price_to_book: over(f.market_cap, f.book_equity), free_cash_flow_yield_pct: share(f.free_cash_flow, f.market_cap), dividend_yield_pct: share(f.dividends, f.market_cap) };
  const health = { revenue_growth_a_year_pct: growth, operating_margin_pct: share(f.operating_profit, f.revenue), cash_flow_to_profit_pct: share(f.free_cash_flow, f.net_profit), net_debt_to_ebitda: isNum(f.net_debt) && f.net_debt <= 0 ? "net cash" : over(f.net_debt, f.ebitda), interest_cover: over(f.operating_profit, f.interest_cost), return_on_equity_pct: share(f.net_profit, f.book_equity) };
  if (isNum(health.cash_flow_to_profit_pct) && health.cash_flow_to_profit_pct < 60) notes.push("Much of the profit isn't turning into cash. Find out why.");
  if (isNum(health.net_debt_to_ebitda) && health.net_debt_to_ebitda > 3) notes.push("Debt is high against earnings.");
  if (isNum(health.interest_cover) && health.interest_cover < 3) notes.push("Profit covers the interest less than three times.");
  if (isNum(f.dividends) && isNum(f.free_cash_flow) && f.dividends > f.free_cash_flow) notes.push("The dividend is larger than free cash flow.");
  const profit = isNum(f.net_profit) && f.net_profit > 0 ? f.net_profit : null;
  // Profit growth needed for 9% a year over ten years, if the shares then trade on 15 times earnings. Dividends are left out.
  const assumed = profit ? r1((Math.pow((f.market_cap * Math.pow(1.09, 10)) / (profit * 15), 0.1) - 1) * 100) : null;
  const base = profit ?? f.revenue, on = profit ? "earnings" : "sales", dilution = Math.max(-5, Math.min(30, f.share_change_pct_a_year ?? 0)) / 100, income = (f.dividends ?? 0) / f.market_cap;
  let outcomes: { case: string; growth_pct: number; exit_multiple: number; a_year_pct: number }[] | undefined;
  if (cases && base) {
    const { low, middle, high } = cases, now = f.market_cap / base;
    if (!(low.growth_pct < middle.growth_pct && middle.growth_pct < high.growth_pct)) throw new Error("The low case needs slower growth than the middle case, and the middle case slower than the high case.");
    if (low.exit_multiple > now || low.exit_multiple > middle.exit_multiple) throw new Error(`The low case must end on a lower multiple than today's ${r1(now)} times ${on}, and no higher than the middle case.`);
    outcomes = ([["low", low], ["middle", middle], ["high", high]] as const).map(([name, c]) => {
      const g = Math.max(-50, Math.min(60, c.growth_pct)) / 100, worth = base * Math.pow(1 + g, 5) * Math.max(0, c.exit_multiple) / Math.pow(1 + dilution, 5) / f.market_cap;
      return { case: name, growth_pct: c.growth_pct, exit_multiple: c.exit_multiple, a_year_pct: r1(worth > 0 ? yearly(worth, 5) + income * 100 : -100) };
    });
    if (middle.exit_multiple > now * 1.25) notes.push("The middle case relies on the shares becoming more highly rated, not only on the business growing.");
    if (outcomes[0]!.a_year_pct >= 0) notes.push("Even the low case makes money, which usually means it isn't low enough.");
  }
  return { multiples, health, growth_the_price_assumes_a_year_pct: assumed, assumed_how: assumed === null ? "No profit, so it can't be worked out." : "Yearly profit growth for ten years needed to return 9% a year, ending on 15 times earnings, before dividends.", ...(outcomes ? { five_year_cases: outcomes, cases_how: `Growth in ${on} for five years, the exit multiple of ${on}, change in share count, plus today's dividend. Before dealing costs, tax and currency moves.` } : {}), notes, ...(profit ? {} : { caution: "It isn't profitable, so any value depends on future funding and profit. Check how long its cash lasts." }) };
}

export type Verdict = "strong_candidate" | "watch" | "avoid";
export interface CaseInput { asset_type: "stock" | "crypto"; code: string; verdict: Verdict; reasons: { point: string; source_url: string }[]; against: string[]; proves_it_wrong: string[]; critical_source_url?: string }
const same = (a: string, b: string) => a.replace(/#.*$/, "").replace(/\/$/, "") === b.replace(/#.*$/, "").replace(/\/$/, "");
/** Why a verdict of strong candidate can't stand, if anything. */
export function caseLimits(c: CaseInput, e: Evidence): string[] {
  const out: string[] = [], code = c.code.toUpperCase(), read = (u?: string) => !!u && e.pages.some((p) => same(p, u)), has = (l: string[]) => l.some((x) => x.toUpperCase() === code);
  if (c.asset_type === "stock") {
    if (!has(e.priced)) out.push("Its price history hasn't been looked up.");
    if (!has(e.valued)) out.push("It hasn't been valued from its own published figures.");
  } else if (!has(e.coins)) out.push("Its supply, liquidity and fees haven't been looked up.");
  const backed = c.reasons.filter((x) => read(x.source_url));
  if (backed.length < 3) out.push(`${backed.length} of the reasons rest on a page that was opened. Three are needed.`);
  const hosts = new Set(backed.map((x) => { try { return new URL(x.source_url).hostname.replace(/^www\./, ""); } catch { return ""; } }));
  if (backed.length >= 3 && hosts.size < 2) out.push("All the evidence comes from one website.");
  if (!read(c.critical_source_url)) out.push("No independent page arguing against it was read.");
  if (c.against.length < 3) out.push("Fewer than three risks are given.");
  if (c.proves_it_wrong.length < 2) out.push("It doesn't say what would prove it wrong.");
  return out;
}

// ───────── Data ─────────
const get = async (url: string) => { try { const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" }, signal: AbortSignal.timeout(12_000) }); return r.ok ? await r.json() : null; } catch { return null; } };
const symbolOf = (v: unknown) => { const s = String(v ?? "").trim().toUpperCase(); return /^[\^]?[A-Z0-9][A-Z0-9.\-=]{0,14}$/.test(s) ? s : null; };
const marketOf = (symbol: string): Market => { const end = symbol.includes(".") ? symbol.slice(symbol.lastIndexOf(".")) : ""; return (end && Object.values(MARKETS).find((m) => m.suffix.split(" ").includes(end))) || MARKETS.us!; };
interface Quote extends Series { symbol: string; name: string; currency: string; price: number; exchange: string; date: string }
async function quote(symbol: string, range = "5y"): Promise<Quote | null> {
  const x = (await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1wk`))?.chart?.result?.[0], m = x?.meta; if (!isNum(m?.regularMarketPrice)) return null;
  if (isNum(m.regularMarketTime) && tooOld(new Date(m.regularMarketTime * 1000).toISOString())) return null; // an old price is no price
  const adj = x.indicators?.adjclose?.[0]?.adjclose ?? x.indicators?.quote?.[0]?.close ?? [], t: number[] = [], p: number[] = [];
  (x.timestamp ?? []).forEach((s: number, i: number) => { if (isNum(adj[i]) && adj[i] > 0) { t.push(s); p.push(adj[i]); } });
  const pence = m.currency === "GBp" || m.currency === "ZAc" || m.currency === "ILA", cur = m.currency === "GBp" ? "GBP" : m.currency === "ZAc" ? "ZAR" : m.currency === "ILA" ? "ILS" : String(m.currency ?? "");
  return { symbol, name: String(m.longName ?? m.shortName ?? symbol), currency: cur, price: m.regularMarketPrice / (pence ? 100 : 1), exchange: String(m.fullExchangeName ?? ""), date: isNum(m.regularMarketTime) ? new Date(m.regularMarketTime * 1000).toISOString().slice(0, 10) : "", t, p };
}
/** The same prices as a sterling buyer would have seen them. */
export function inSterling(s: Series, fx: Series): Series {
  const t: number[] = [], p: number[] = []; let j = 0;
  s.t.forEach((x, i) => { while (j < fx.t.length - 1 && fx.t[j + 1]! <= x) j++; if (fx.t.length && fx.t[j]! <= x + 7 * 86_400) { t.push(x); p.push(s.p[i]! * fx.p[j]!); } });
  return { t, p };
}
const page = (symbol: string) => `https://finance.yahoo.com/quote/${encodeURIComponent(symbol)}`;
const short = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const list = (v: unknown, n: number) => (Array.isArray(v) ? v : []).map((x) => short(x, 300)).filter(Boolean).slice(0, n);

// ───────── What a coin's own past says about the next year ─────────
const WEEK = 7 * 86_400, FIVE = 5 * 365.25 * 86_400;
/** Every one-year holding in the record: how often it lost, and a poor, middle and good result. Overlapping years, so not independent. */
export function yearsHeld(s: Series) {
  const out: number[] = [];
  for (let i = 0, j = 0; i < s.p.length; i++) { while (j < s.p.length && s.t[j]! < s.t[i]! + 52 * WEEK) j++; if (j >= s.p.length) break; out.push(s.p[j]! / s.p[i]!); }
  if (out.length < 52) return null;
  out.sort((a, b) => a - b); const at = (q: number) => out[Math.round(q * (out.length - 1))]!;
  return { holdings: out.length, lost_pct: r1((out.filter((x) => x < 1).length / out.length) * 100), poor: at(0.1), middle: at(0.5), good: at(0.9), worst: out[0]! };
}
export function outlook(s: Series, amounts: number[]) {
  const n = s.p.length, end = s.t[n - 1] ?? 0, from = s.t.findIndex((t) => t >= end - FIVE), recent = { t: s.t.slice(from), p: s.p.slice(from) }, all = yearsHeld(s), held = yearsHeld(recent); if (!all || !held) return null;
  const closing = new Map<number, number>(); s.t.forEach((t, i) => closing.set(new Date(t * 1000).getUTCFullYear(), s.p[i]!));
  const years = [...closing], by_year = Object.fromEntries(years.slice(1).map(([y, p], i) => [y, r1((p / years[i]![1] - 1) * 100)]));
  let peak = 0, fall = 0; for (const p of s.p) { peak = Math.max(peak, p); fall = Math.min(fall, p / peak - 1); }
  const pct = (x: number) => r1((x - 1) * 100), gbp = (x: number) => Math.round(x);
  return {
    record_from: new Date(s.t[0]! * 1000).toISOString().slice(0, 10), by_year_pct: by_year, biggest_fall_pct: r1(fall * 100),
    whole_record: { one_year_holdings_that_lost_pct: all.lost_pct, middle_pct: pct(all.middle) },
    next_year_range: { from: "one-year holdings in the last five years", lost_pct: held.lost_pct, poor_pct: pct(held.poor), middle_pct: pct(held.middle), good_pct: pct(held.good) },
    amounts: amounts.map((a) => ({ put_in: a, poor_year: gbp(a * held.poor), middle_year: gbp(a * held.middle), good_year: gbp(a * held.good), if_the_biggest_fall_repeats: gbp(a * (1 + fall)) })),
  };
}

// ───────── Tools ─────────
const str = { type: "string" }, num = { type: "number" }, obj = (properties: Record<string, unknown>, required: string[]) => ({ type: "object", properties, required });
const FIG = { ...obj({ value: { ...num, description: "As written on the page, e.g. 12.4" }, unit: { type: "string", enum: ["", "k", "m", "bn", "tn"] }, source_url: { type: "string", description: "The page you opened that states it" } }, ["value", "source_url"]) };
const CASE = obj({ growth_pct: num, exit_multiple: { type: "number", minimum: 0 } }, ["growth_pct", "exit_multiple"]);
const FIGURES = ["shares", "revenue", "revenue_earlier", "operating_profit", "ebitda", "net_profit", "free_cash_flow", "net_debt", "interest_cost", "dividends", "book_equity"] as const;
export const MARKET_TOOLS: { name: string; description: string; schema: { type: "object"; properties: Record<string, unknown>; required: string[] } }[] = [
  { name: "market_ideas", description: "A long list of stocks or crypto worth a closer look. Stocks: searches company announcements, results and analysis in up to three regions of the world. Crypto: screens the largest 250 coins by size, trading and dilution, and searches for the theme. Results are leads, not picks.",
    schema: { type: "object", properties: { asset_type: { type: "string", enum: ["stock", "crypto"] }, markets: { type: "array", maxItems: 3, items: { type: "string", enum: Object.keys(MARKETS) }, description: "Stocks only. Default: UK, US and Europe" }, style: { type: "string", enum: Object.keys(STYLES) }, theme: { type: "string", description: "A sector or idea, e.g. 'grid equipment' or 'tokenised assets'" } }, required: ["asset_type"] } },
  { name: "price_history", description: "Live prices and five-year record for up to six shares or indices anywhere in the world, against their home index and in sterling: yearly returns with dividends, swings, biggest fall. Use the exchange ending: SHEL.L London, SAP.DE Frankfurt, 7203.T Tokyo, 0700.HK Hong Kong, RELIANCE.NS India, BHP.AX Australia, none for the US.",
    schema: { type: "object", properties: { symbols: { type: "array", minItems: 1, maxItems: 6, items: str } }, required: ["symbols"] } },
  { name: "value_stock", description: "Values one company from figures on pages you opened: multiples, margins, debt, cash conversion, the growth its price already assumes, and low, middle and high five-year returns. Copy each figure as the page states it. It fetches the share price and exchange rate itself. Leave out what you can't find.",
    schema: { type: "object", properties: { symbol: { type: "string", description: "The home listing, not a US depositary receipt" }, currency: { type: "string", description: "The currency the company reports in, e.g. GBP" }, period: { type: "string", description: "e.g. Year to December 2025" }, ...Object.fromEntries(FIGURES.map((k) => [k, FIG])), years_between: { type: "number", description: "Years from revenue_earlier to revenue" }, share_change_pct_a_year: { type: "number", description: "Yearly change in the number of shares" }, low: CASE, middle: CASE, high: CASE }, required: ["symbol", "currency", "shares", "revenue"] } },
  { name: "crypto_facts", description: "Live facts for up to five cryptoassets: size, circulating against full supply, trading, falls from the peak, returns against bitcoin, and for protocols the fees users pay, what the project keeps and what reaches holders. Give CoinGecko ids (e.g. bitcoin, aave, chainlink) or names.",
    schema: { type: "object", properties: { coins: { type: "array", minItems: 1, maxItems: 5, items: str } }, required: ["coins"] } },
  { name: "crypto_outlook", description: "History and a range for the next year for up to four coins, in pounds, from their real weekly prices: each calendar year, the biggest fall, how often a one-year holding lost money, and what given amounts could become in a poor, middle and good year. Use it for every finalist, for bitcoin beside them, and whenever amounts are mentioned.",
    schema: { type: "object", properties: { coins: { type: "array", minItems: 1, maxItems: 4, items: str, description: "CoinGecko ids" }, amounts: { type: "array", maxItems: 5, items: { type: "number", minimum: 1 }, description: "Pounds. Default 1,000, 10,000 and 50,000" } }, required: ["coins"] } },
  { name: "investment_case", description: "Record your conclusion on one stock or coin. Your evidence is checked: strong_candidate is lowered to watch if it isn't there. Use the verdict that comes back.",
    schema: { type: "object", properties: { asset_type: { type: "string", enum: ["stock", "crypto"] }, name: str, code: { type: "string", description: "Share code as used in price_history, or the CoinGecko id" }, verdict: { type: "string", enum: ["strong_candidate", "watch", "avoid"] }, summary: { type: "string", description: "Why, in two sentences" }, reasons: { type: "array", minItems: 1, maxItems: 6, items: obj({ point: str, source_url: str }, ["point", "source_url"]) }, overlooked: { type: "string", description: "What the market may be missing" }, catalysts: { type: "array", maxItems: 5, items: str }, against: { type: "array", maxItems: 6, items: str, description: "The case against, and the risks" }, proves_it_wrong: { type: "array", maxItems: 5, items: str }, critical_source_url: { type: "string", description: "An independent page you opened that argues against it" } }, required: ["asset_type", "name", "code", "verdict", "summary", "reasons", "against", "proves_it_wrong"] } },
];
export const MARKET_NAMES = new Set(MARKET_TOOLS.map((t) => t.name));
export const marketLabel = (name: string, a: any): string => {
  const names = (v: unknown) => (Array.isArray(v) ? v : []).map((x) => short(x, 20)).join(", ");
  if (name === "market_ideas") return a?.asset_type === "crypto" ? "Screened the crypto market" : `Looked for companies: ${(Array.isArray(a?.markets) && a.markets.length ? a.markets : ["uk", "us", "europe"]).map((m: string) => MARKETS[m]?.name ?? m).join(", ")}`;
  if (name === "price_history") return `Checked prices: ${names(a?.symbols)}`;
  if (name === "value_stock") return `Valued ${short(a?.symbol, 20)}`;
  if (name === "crypto_outlook") return `Worked out history and the range ahead: ${names(a?.coins)}`;
  if (name === "crypto_facts") return `Checked supply, trading and fees: ${names(a?.coins)}`;
  return `Judged the case for ${short(a?.name, 60)}`;
};

export async function runMarketTool(name: string, a: any, io: MarketsIO): Promise<any> {
  switch (name) {
    case "market_ideas": return await ideas(a, io);
    case "price_history": return await prices(a);
    case "value_stock": return await value(a, io);
    case "crypto_facts": return await coins(a);
    case "crypto_outlook": return await ahead(a);
    case "investment_case": return await judge(a, io);
  }
  return { error: `Unknown tool ${name}` };
}

async function ideas(a: any, io: MarketsIO) {
  const year = new Date().getFullYear(), theme = short(String(a?.theme ?? "").replace(/\S+@\S+/g, ""), 80), style = STYLES[a?.style] ?? null;
  if (a?.asset_type === "crypto") {
    const [rows, found] = await Promise.all([get("https://api.coingecko.com/api/v3/coins/markets?vs_currency=gbp&order=market_cap_desc&per_page=250&page=1&price_change_percentage=30d,1y"), io.search(`${theme || "crypto protocol"} ${style?.crypto ?? "real revenue adoption"} analysis ${year}`)]);
    const picked = Array.isArray(rows) ? rows.map(coinRow).filter((c) => c && !STABLE.test(`${c.id} ${c.name}`) && c.size_gbp_m >= 50 && (c.traded_daily_pct ?? 0) >= 1 && (c.supply_released_pct ?? 100) >= 50 && !pegged(c)) : [];
    return { screened: Array.isArray(rows) ? rows.length : 0, passed: picked.slice(0, 40).map((c) => `${c!.id}: £${c!.size_gbp_m}m, ${c!.supply_released_pct ?? "?"}% of supply out, ${c!.traded_daily_pct}% traded a day, 1 year ${c!.one_year_pct ?? "?"}%`), passed_how: "At least £50m in size, 1% of it traded a day and half the full supply already out. Coins pegged to a currency or wrapping another coin are left out. This says nothing about quality.", articles: found ?? [], ...(Array.isArray(rows) ? {} : { note: "The coin list didn't answer. Say so." }) };
  }
  const where = [...new Set((Array.isArray(a?.markets) ? a.markets : []).filter((m: string) => m in MARKETS))].slice(0, 3) as string[], keys = where.length ? where : ["uk", "us", "europe"];
  const lists = await Promise.all(keys.map(async (k) => ({ market: MARKETS[k]!.name, index: MARKETS[k]!.index, share_codes: MARKETS[k]!.suffix || "no ending", primary_sources: MARKETS[k]!.filings, found: await io.search(`${MARKETS[k]!.name} listed company ${theme} ${style?.stock ?? "raised guidance results strong cash flow"} shares ${year}`) })));
  return { markets: lists.map((l) => ({ ...l, found: (l.found ?? []).slice(0, 6) })), ...(lists.every((l) => l.found === null) ? { note: "The search service didn't answer, or today's limit is used up. Say so; don't name companies from memory as if you had searched." } : { reminder: "Leads only. An article praising a share is often written by someone who owns it." }) };
}

async function prices(a: any) {
  const symbols = [...new Set((Array.isArray(a?.symbols) ? a.symbols : []).map(symbolOf).filter(Boolean))].slice(0, 6) as string[]; if (!symbols.length) return { error: "Give share codes such as SHEL.L or MSFT." };
  const quotes = await Promise.all(symbols.map((s) => quote(s))), ok = quotes.filter((q): q is Quote => !!q);
  const extra = [...new Set([...ok.map((q) => marketOf(q.symbol).index), ...ok.filter((q) => q.currency && q.currency !== "GBP").map((q) => `${q.currency}GBP=X`)])];
  const more = new Map((await Promise.all(extra.map((s) => quote(s)))).filter((q): q is Quote => !!q).map((q) => [q.symbol, q]));
  return {
    shares: ok.map((q) => {
      const index = marketOf(q.symbol).index, home = more.get(index), fx = more.get(`${q.currency}GBP=X`), own = performance(q), theirs = home && home.symbol !== q.symbol ? performance(home) : null, gbp = fx ? performance(inSterling(q, fx)) : null;
      return { symbol: q.symbol, name: q.name, exchange: q.exchange, price: `${q.currency} ${q.price.toLocaleString("en-GB", { maximumFractionDigits: 4 })}`, date: q.date, ...own, ...(gbp ? { in_sterling: { one_year_pct: gbp.one_year_pct, five_years_a_year_pct: gbp.five_years_a_year_pct } } : {}), ...(theirs ? { home_index: { code: index, one_year_pct: theirs.one_year_pct, five_years_a_year_pct: theirs.five_years_a_year_pct, biggest_fall_pct: theirs.biggest_fall_pct } } : {}), source: page(q.symbol) };
    }),
    ...(ok.length < symbols.length ? { not_found: symbols.filter((s) => !ok.some((q) => q.symbol === s)), hint: "Check the exchange ending." } : {}),
    how: "Weekly prices with dividends reinvested, except that most indices leave dividends out, which flatters the share. Past returns don't predict future ones.",
  };
}

async function value(a: any, io: MarketsIO) {
  const symbol = symbolOf(a?.symbol), currency = String(a?.currency ?? "").toUpperCase(); if (!symbol || !/^[A-Z]{3}$/.test(currency)) return { error: "Give the share code and the currency the company reports in." };
  const good: Record<string, Figure> = {}, refused: string[] = [];
  for (const k of FIGURES) {
    const f = a?.[k]; if (!f || !isNum(f.value)) continue;
    if (onPage(f, await io.pageText(String(f.source_url ?? "")))) good[k] = f; else refused.push(k);
  }
  const shares = amount(good.shares), revenue = amount(good.revenue);
  if (!shares || shares <= 0 || revenue === null) return { error: `The number of shares and the revenue must be on a page you opened with read_web_page.${refused.length ? ` Not found on the page given: ${refused.join(", ")}.` : ""} Open the results or filing, use find to reach the figures, and copy them exactly with their unit.` };
  const q = await quote(symbol); if (!q) return { error: "No live price was found for that code. Check the exchange ending." };
  const fx = q.currency === currency ? 1 : (await quote(`${q.currency}${currency}=X`))?.price; if (!fx) return { error: `No exchange rate from ${q.currency} to ${currency} was found.` };
  const n = (k: string) => amount(good[k]), cases = a?.low && a?.middle && a?.high ? { low: a.low, middle: a.middle, high: a.high } : undefined;
  try {
    const out = valuation({ market_cap: q.price * fx * shares, revenue, revenue_earlier: n("revenue_earlier"), years_between: a?.years_between, operating_profit: n("operating_profit"), ebitda: n("ebitda"), net_profit: n("net_profit"), free_cash_flow: n("free_cash_flow"), net_debt: n("net_debt"), interest_cost: n("interest_cost"), dividends: n("dividends"), book_equity: n("book_equity"), share_change_pct_a_year: a?.share_change_pct_a_year }, cases);
    return { valued: true, symbol, name: q.name, period: short(a?.period, 60) || "not stated", price: `${q.currency} ${r1(q.price * 100) / 100}`, price_date: q.date, market_value: `${currency} ${Math.round((q.price * fx * shares) / 1e6).toLocaleString("en-GB")}m`, ...out, ...(refused.length ? { left_out: refused, left_out_why: "Not found on the page given." } : {}), caution_all: "Estimates from your own assumptions, not promises. Check the market value against a second source: a wrong share count makes everything wrong." };
  } catch (e) { return { error: (e as Error).message }; }
}

const STABLE = /\b(usd|usdt|usdc|dai|tether|stable|wrapped|bridged|staked|restaked|peg|gold|t-?bill|treasury)\b|usd|^w(btc|eth|bnb)|steth|weeth|reth|cbbtc/i;
function coinRow(c: any) {
  if (!c?.id || !isNum(c.market_cap)) return null;
  const full = isNum(c.max_supply) && c.max_supply > 0 ? c.max_supply : c.total_supply;
  return { id: String(c.id), name: String(c.name), symbol: String(c.symbol ?? "").toUpperCase(), price_gbp: c.current_price, size_gbp_m: Math.round(c.market_cap / 1e6), full_size_gbp_m: isNum(c.fully_diluted_valuation) ? Math.round(c.fully_diluted_valuation / 1e6) : null, supply_released_pct: isNum(full) && full > 0 ? r1((c.circulating_supply / full) * 100) : null, supply_has_a_limit: isNum(c.max_supply), traded_daily_pct: c.market_cap > 0 ? r1((c.total_volume / c.market_cap) * 100) : null, below_peak_pct: isNum(c.ath_change_percentage) ? r1(c.ath_change_percentage) : null, thirty_days_pct: isNum(c.price_change_percentage_30d_in_currency) ? r1(c.price_change_percentage_30d_in_currency) : null, one_year_pct: isNum(c.price_change_percentage_1y_in_currency) ? r1(c.price_change_percentage_1y_in_currency) : null };
}
/** A price that hasn't moved in a year is held to a currency or fund, whatever the coin is called. */
const pegged = (c: { one_year_pct: number | null; thirty_days_pct: number | null }) => Math.abs(c.one_year_pct ?? 99) < 6 && Math.abs(c.thirty_days_pct ?? 99) < 1;
/** DefiLlama's own names where they differ from CoinGecko's. Several are added together. */
const FEE_NAMES: Record<string, string[]> = { "pancakeswap-token": ["pancakeswap"], "jupiter-exchange-solana": ["jupiter"], "pump-fun": ["pump"], binancecoin: ["bsc"], "avalanche-2": ["avalanche"], "lido-dao": ["lido"], near: ["near", "near-intents"], "aerodrome-finance": ["aerodrome"] };
/** Added up over the last 30 days, in dollars. Null when no record exists, which isn't the same as nothing. */
async function thirtyDays(id: string, type: string): Promise<number | null> {
  const all = (await Promise.all((FEE_NAMES[id] ?? [id]).map((n) => get(`https://api.llama.fi/summary/fees/${encodeURIComponent(n)}?dataType=${type}`)))).map((x) => x?.total30d).filter(isNum);
  return all.length ? all.reduce((n, x) => n + x, 0) : null;
}
async function coins(a: any) {
  const wanted = [...new Set((Array.isArray(a?.coins) ? a.coins : []).map((x: unknown) => short(x, 50).toLowerCase()).filter(Boolean))].slice(0, 5) as string[]; if (!wanted.length) return { error: "Name at least one coin." };
  const ids = await Promise.all(wanted.map(async (w) => { const hits = (await get(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(w)}`))?.coins ?? []; return hits.find((h: any) => h.id === w)?.id ?? hits.find((h: any) => String(h.symbol).toLowerCase() === w || String(h.name).toLowerCase() === w)?.id ?? hits[0]?.id ?? w.replace(/[^a-z0-9-]+/g, "-"); }));
  const [rows, rate] = await Promise.all([get(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=gbp&ids=${[...new Set([...ids, "bitcoin"])].map(encodeURIComponent).join(",")}&price_change_percentage=30d,1y`), quote("USDGBP=X")]);
  if (!Array.isArray(rows)) return { error: "The coin data service didn't answer. Try once more, then say it is unavailable." };
  const all = rows.map(coinRow).filter((c): c is NonNullable<typeof c> => !!c), btc = all.find((c) => c.id === "bitcoin"), mine = all.filter((c) => ids.includes(c.id));
  const out = await Promise.all(mine.map(async (c) => {
    // Fees are what users pay; revenue is the part the protocol keeps. Coins that aren't protocols have neither.
    const [fees, revenue, holders] = await Promise.all(["dailyFees", "dailyRevenue", "dailyHoldersRevenue"].map((t) => thirtyDays(c.id, t)));
    const yearGbp = (x: number | null) => (x !== null && rate ? Math.round(((x / 30) * 365 * rate.price) / 1e5) / 10 : null), paid = yearGbp(fees), kept = yearGbp(revenue), received = yearGbp(holders), warnings: string[] = [];
    if (paid && paid >= 1 && received !== null && received < paid * 0.01) warnings.push("Users pay fees but almost nothing reached holders in the last 30 days. Find out whether payments were paused or never existed.");
    if (c.supply_released_pct !== null && c.supply_released_pct < 60) warnings.push("A large share of the supply is still to be released, which can weigh on the price. Find the release dates.");
    if ((c.traded_daily_pct ?? 0) < 1) warnings.push("Little is traded, so selling could be hard.");
    if (c.size_gbp_m < 100) warnings.push("It is small and easily moved by a few holders.");
    return { ...c, against_bitcoin_one_year_pct: btc && c.id !== "bitcoin" && isNum(c.one_year_pct) && isNum(btc.one_year_pct) ? r1(((1 + c.one_year_pct / 100) / (1 + btc.one_year_pct / 100) - 1) * 100) : null, fees_gbp_m_a_year: paid, revenue_kept_gbp_m_a_year: kept, reaches_holders_gbp_m_a_year: received, reaches_holders_pct_of_size: received !== null && c.size_gbp_m > 0 ? r1((received / c.size_gbp_m) * 100) : null, size_to_revenue: kept && kept > 0 ? r1(c.size_gbp_m / kept) : null, ...(warnings.length ? { warnings } : {}), sources: [`https://www.coingecko.com/en/coins/${c.id}`, ...(fees !== null ? (FEE_NAMES[c.id] ?? [c.id]).map((n) => `https://defillama.com/protocol/${n}`) : [])] };
  }));
  return { coins: out, ...(out.length < wanted.length ? { note: "Some weren't found. Check the CoinGecko id." } : {}), how: "Fees and revenue are the last 30 days scaled to a year, and are blank where none are reported. What reaches holders is mostly coins bought back or destroyed, before counting new coins issued, so compare it with new supply. Confirm you have the right coin: names are often copied." };
}

/** Yahoo's code where the plain ticker belongs to another coin. Any other code must match CoinGecko's price before it is used. */
const YAHOO: Record<string, string> = { uniswap: "UNI7083", sky: "SKY33038" };
async function ahead(a: any) {
  const ids = [...new Set((Array.isArray(a?.coins) ? a.coins : []).map((x: unknown) => short(x, 50).toLowerCase()).filter((x: string) => /^[a-z0-9-]+$/.test(x)))].slice(0, 4) as string[]; if (!ids.length) return { error: "Give CoinGecko ids. Look them up with crypto_facts first." };
  const given = (Array.isArray(a?.amounts) ? a.amounts : []).filter((x: unknown) => isNum(x) && x > 0 && x < 1e8).slice(0, 5) as number[], amounts = given.length ? given : [1000, 10_000, 50_000];
  const rows = await get(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=gbp&ids=${ids.join(",")}`); if (!Array.isArray(rows)) return { error: "The coin data service didn't answer. Try once more, then say it is unavailable." };
  const coins = await Promise.all(ids.map(async (id) => {
    const c = rows.find((r: any) => r?.id === id); if (!c || !isNum(c.current_price)) return { id, error: "Not found. Check the CoinGecko id." };
    // Some coins are only quoted in dollars: those are turned into pounds at each week's rate.
    const name = YAHOO[id] ?? String(c.symbol).toUpperCase(); let code = `${name}-GBP`, q = await quote(code, "10y"), rate = 1;
    if (!q) { code = `${name}-USD`; const [usd, fx] = await Promise.all([quote(code, "10y"), quote("USDGBP=X", "10y")]); if (usd && fx) { q = { ...usd, ...inSterling(usd, fx) }; rate = fx.price; } }
    const out = q && Math.abs((q.price * rate) / c.current_price - 1) < 0.1 ? outlook(q, amounts) : null;
    return out ? { id, price_gbp: c.current_price, date: q!.date, ...out, source: page(code) } : { id, error: "No price record that matches this coin, or too short a one to judge. Say its history couldn't be checked." };
  }));
  return { coins, how: "A range from the past, not a forecast. Four in five one-year holdings of the last five years ended between the poor and good figures; the rest were worse or better. The periods overlap and cover few market cycles, and early gains came when coins were far smaller. Leaves out dealing costs and tax. Say all of this in plain words when you use it." };
}

async function judge(a: any, io: MarketsIO) {
  const verdict = (["strong_candidate", "watch", "avoid"].includes(a?.verdict) ? a.verdict : "watch") as Verdict, type = a?.asset_type === "crypto" ? "crypto" : "stock";
  const input: CaseInput = { asset_type: type, code: short(a?.code, 60), verdict, reasons: (Array.isArray(a?.reasons) ? a.reasons : []).map((x: any) => ({ point: short(x?.point, 400), source_url: String(x?.source_url ?? "") })).filter((x: { point: string }) => x.point).slice(0, 6), against: list(a?.against, 6), proves_it_wrong: list(a?.proves_it_wrong, 5), critical_source_url: String(a?.critical_source_url ?? "") };
  const limits = caseLimits(input, await io.evidence()), lowered = verdict === "strong_candidate" && limits.length > 0;
  return { case_recorded: true, name: short(a?.name, 120), code: input.code, verdict: lowered ? "watch" : verdict, ...(lowered ? { lowered_from: "strong_candidate", why_lowered: limits } : limits.length ? { gaps: limits } : {}), summary: short(a?.summary, 600), overlooked: short(a?.overlooked, 400) || null, catalysts: list(a?.catalysts, 5), against: input.against, proves_it_wrong: input.proves_it_wrong, note: `A research view, not a personal recommendation.${lowered ? " Close the gaps and call this again, or report it as one to watch and say what is missing." : ""}` };
}
