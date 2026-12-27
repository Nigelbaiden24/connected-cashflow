// The Company X-ray: one method for a listed company on any major exchange in the world. Every ratio, rating and value is
// worked out here from its accounts. The AI supplies peers and may adjust growth and margin within limits set by its record.
import { countryOfCurrency, countryPremium, get, HAS_TEN_YEAR, isNum, longInflation, nameOf, r1, ruleOfLaw, tenYear, UA, WEB, type Io } from "./countries.ts";
import { tooOld } from "../fresh.ts";
import { MARKETS } from "../marketsExpert.ts";
import { filedFigures, secFacts } from "../officialData.ts";

type N = number | null;
export interface Year { end: string; revenue: N; gross: N; operating: N; net: N; ops: N; capex: N; fcf: N; debt: N; cash: N; equity: N; assets: N; shares: N; interest: N; dividends: N; tax: N; current_assets: N; current_debts: N; depreciation: N; minority: N }
export type Kind = "ordinary" | "cyclical" | "financial" | "property";
export interface Company { symbol: string; name: string; sector: string; industry: string; kind: Kind; country: string; accounts: string; price: number; currency: string; price_date: string; years: Year[]; prices: { t: number[]; p: number[] }; fx: number; shares: N; market_value: N; problem: string | null }
const COUNTRY: Record<string, string> = { ".L": "GB", ".DE": "DE", ".F": "DE", ".PA": "FR", ".AS": "NL", ".MI": "IT", ".MC": "ES", ".SW": "CH", ".ST": "SE", ".CO": "DK", ".OL": "NO", ".HE": "FI", ".BR": "BE", ".LS": "PT", ".IR": "IE", ".VI": "AT", ".WA": "PL", ".AT": "GR", ".IS": "TR", ".TA": "IL", ".T": "JP", ".HK": "HK", ".SS": "CN", ".SZ": "CN", ".NS": "IN", ".BO": "IN", ".KS": "KR", ".KQ": "KR", ".TW": "TW", ".TWO": "TW", ".SI": "SG", ".AX": "AU", ".NZ": "NZ", ".TO": "CA", ".V": "CA", ".SA": "BR", ".MX": "MX", ".SN": "CL", ".JO": "ZA", ".SR": "SA", ".QA": "QA", ".AE": "AE", ".JK": "ID", ".KL": "MY", ".BK": "TH" };
const ending = (s: string) => (s.includes(".") ? s.slice(s.lastIndexOf(".")) : ""), codeOf = (v: unknown) => { const s = String(v ?? "").trim().toUpperCase(); return /^[A-Z0-9][A-Z0-9.\-&]{0,14}$/.test(s) ? s : null; };
const LINES: Record<string, keyof Year> = { TotalRevenue: "revenue", GrossProfit: "gross", OperatingIncome: "operating", NetIncomeCommonStockholders: "net", OperatingCashFlow: "ops", CapitalExpenditure: "capex", FreeCashFlow: "fcf", TotalDebt: "debt", CashCashEquivalentsAndShortTermInvestments: "cash", StockholdersEquity: "equity", TotalAssets: "assets", OrdinarySharesNumber: "shares", InterestExpense: "interest", CashDividendsPaid: "dividends", TaxRateForCalcs: "tax", CurrentAssets: "current_assets", CurrentLiabilities: "current_debts", ReconciledDepreciation: "depreciation", MinorityInterest: "minority" };
export const BLANK: Omit<Year, "end"> = { revenue: null, gross: null, operating: null, net: null, ops: null, capex: null, fcf: null, debt: null, cash: null, equity: null, assets: null, shares: null, interest: null, dividends: null, tax: null, current_assets: null, current_debts: null, depreciation: null, minority: null };
export function kindOf(sector: string, industry: string): Kind {
  if (/^Financial/.test(sector) && /bank|insurance|capital markets|credit|mortgage|asset management|conglomerate/i.test(industry)) return "financial";
  if (/^Real Estate/.test(sector)) return "property";
  return /oil|gas|mining|metals|steel|copper|gold|silver|coal|aluminum|chemicals|agricultural|lumber|auto manufacturers|semiconductor|marine|airlines|homebuilding|residential construction/i.test(industry) ? "cyclical" : "ordinary";
}
/** Yearly accounts from the data provider's rows. Operating revenue and plain cash stand in when the fuller line is missing. */
export function yearsFrom(result: any[]): { years: Year[]; currency: string } {
  const by = new Map<string, Year>(); let currency = "";
  const put = (type: string, k: keyof Year, onlyIfEmpty = false) => { for (const v of result.find((x) => x?.meta?.type?.[0] === `annual${type}`)?.[`annual${type}`] ?? []) { const n = v?.reportedValue?.raw; if (!isNum(n)) continue; const y = by.get(v.asOfDate) ?? { end: v.asOfDate, ...BLANK }; if (!onlyIfEmpty || y[k] === null) (y as any)[k] = n; by.set(v.asOfDate, y); if (type !== "OrdinarySharesNumber" && type !== "TaxRateForCalcs" && v.currencyCode) currency = v.currencyCode; } };
  for (const [t, k] of Object.entries(LINES)) put(t, k); put("OperatingRevenue", "revenue", true); put("CashAndCashEquivalents", "cash", true);
  // Where total debt is left out, it is what is left of the invested capital once shareholders' money is taken off.
  for (const v of result.find((x) => x?.meta?.type?.[0] === "annualInvestedCapital")?.annualInvestedCapital ?? []) { const y = v && by.get(v.asOfDate), n = v?.reportedValue?.raw; if (y && y.debt === null && isNum(n) && isNum(y.equity) && n >= y.equity) y.debt = n - y.equity; }
  return { years: [...by.values()].filter((y) => y.revenue !== null || y.net !== null).sort((a, b) => (a.end < b.end ? -1 : 1)), currency };
}

export async function company(symbol: string, io: Io): Promise<Company | null> {
  const types = [...Object.keys(LINES), "OperatingRevenue", "CashAndCashEquivalents", "InvestedCapital"].map((k) => `annual${k}`).join(","), e = encodeURIComponent(symbol);
  const [f, c, s] = await Promise.all([get(`https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${e}?type=${types}&period1=1262304000&period2=${Math.floor(Date.now() / 1000)}`, WEB), get(`https://query1.finance.yahoo.com/v8/finance/chart/${e}?range=5y&interval=1wk&events=split`, WEB), get(`https://query1.finance.yahoo.com/v1/finance/search?q=${e}&quotesCount=3&newsCount=0`, WEB)]);
  const x = c?.chart?.result?.[0], m = x?.meta; if (!isNum(m?.regularMarketPrice)) return null;
  const minor = ["GBp", "ZAc", "ILA"].includes(m.currency), currency = ({ GBp: "GBP", ZAc: "ZAR", ILA: "ILS" } as Record<string, string>)[m.currency] ?? String(m.currency ?? ""), price = m.regularMarketPrice / (minor ? 100 : 1), q = (s?.quotes ?? []).find((z: any) => z.symbol === symbol) ?? {}, { years, currency: accounts } = yearsFrom(f?.timeseries?.result ?? []);
  const t: number[] = [], p: number[] = [], adj = x.indicators?.adjclose?.[0]?.adjclose ?? x.indicators?.quote?.[0]?.close ?? []; (x.timestamp ?? []).forEach((z: number, i: number) => { if (isNum(adj[i]) && adj[i] > 0) { t.push(z); p.push(adj[i]); } });
  const last = years.at(-1), counted = [...years].reverse().find((y) => y.shares), splits = Object.values((x.events?.splits ?? {}) as Record<string, any>).filter((z) => counted && z.date * 1000 > Date.parse(counted.end)).reduce((n: number, z) => n * (z.numerator / z.denominator), 1), shares = counted?.shares ? counted.shares * splits : null;
  const rate = !accounts || accounts === currency ? 1 : (await get(`https://query1.finance.yahoo.com/v8/finance/chart/${currency}${accounts}=X?range=5d&interval=1d`, WEB))?.chart?.result?.[0]?.meta?.regularMarketPrice ?? 0;
  const value = shares && rate ? price * rate * shares : null, book = last?.equity && value ? value / last.equity : null, us = !ending(symbol);
  const priced = isNum(m.regularMarketTime) ? new Date(m.regularMarketTime * 1000).toISOString().slice(0, 10) : "";
  const problem = tooOld(priced) ? `The last price found is from ${priced || "an unknown date"}, which is too old to use. Read the exchange's own site.` : !last ? "No accounts were found for this code." : us && accounts !== "USD" ? `This is a US listing of a company that reports in ${accounts}. One US share may stand for several ordinary shares, so use its home listing.` : !rate ? `No exchange rate from ${currency} to ${accounts} was found.` : !value ? "The number of shares wasn't found." : book !== null && last.equity! > 0 && (book < 0.03 || book > 400) ? "The share count and price don't fit together, which often means several classes of share. Value it from the filing with value_stock." : null;
  const out: Company = { symbol, name: String(m.longName ?? q.longname ?? symbol), sector: String(q.sector ?? ""), industry: String(q.industry ?? "").replace(/—/g, " "), kind: kindOf(String(q.sector ?? ""), String(q.industry ?? "")), country: us ? "US" : COUNTRY[ending(symbol)] ?? countryOfCurrency(currency) ?? "US", accounts: accounts || currency, price, currency, price_date: isNum(m.regularMarketTime) ? new Date(m.regularMarketTime * 1000).toISOString().slice(0, 10) : "", years, prices: { t, p }, fx: rate, shares, market_value: value, problem };
  if (years.length) io.record(page(symbol), `${out.name} (${symbol}). ${out.industry}. Yearly accounts in ${out.accounts}, millions.\n${years.map((y) => `Year to ${y.end}: ${(Object.entries(y) as [string, any][]).filter(([k, v]) => k !== "end" && k !== "tax" && isNum(v)).map(([k, v]) => `${k.replace(/_/g, " ")} ${r1(v / 1e6)}m`).join(", ")}`).join("\n")}\nShare price ${currency} ${r2(price)} on ${out.price_date}.`);
  return out;
}
export const page = (symbol: string) => `https://finance.yahoo.com/quote/${encodeURIComponent(symbol)}/financials`;

// ───────── Sums ─────────
const r2 = (n: number) => Math.round(n * 100) / 100;
export const has = (l: N[]): number[] => l.filter(isNum), mean = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null), median = (l: number[]) => { const s = [...l].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1]! + s[s.length >> 1]!) / 2 : null; }, clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const over = (a: N, b: N) => (isNum(a) && isNum(b) && b > 0 ? a / b : null), pc = (a: N, b: N) => { const x = over(a, b); return x === null ? null : r1(x * 100); };
const taxOf = (y: Year) => (isNum(y.tax) && y.tax > 0.05 && y.tax < 0.5 ? y.tax : 0.25);
/** Money tied up in the business. Very light companies are given a floor so the return isn't absurd. */
export const capital = (y: Pick<Year, "equity" | "debt" | "cash" | "revenue">): N => (isNum(y.equity) ? Math.max(y.equity + (y.debt ?? 0) - (y.cash ?? 0), 0.08 * (y.revenue ?? 0)) || null : null);
export const returnOnCapital = (y: Pick<Year, "operating" | "equity" | "debt" | "cash" | "revenue"> & { tax?: N }): N => { const c = capital(y); return isNum(y.operating) && c ? r1(clamp((y.operating * (1 - taxOf(y as Year)) / c) * 100, -100, 100)) : null; };
export const growth = (first: N, last: N, years: number): N => (isNum(first) && isNum(last) && first > 0 && last > 0 && years >= 1 ? r1((Math.pow(last / first, 1 / years) - 1) * 100) : null);
const span = (a: Year, b: Year) => Math.round((Date.parse(b.end) - Date.parse(a.end)) / (365.25 * 86_400_000));

export function measures(c: Company) {
  const y = c.years.at(-1), first = c.years.find((x) => isNum(x.revenue)); if (!y) return null;
  const mv = c.problem ? null : c.market_value, net = isNum(y.debt) ? y.debt - (y.cash ?? 0) : null, ebitda = isNum(y.operating) && isNum(y.depreciation) ? y.operating + y.depreciation : null, ev = mv !== null && net !== null ? mv + net + Math.max(0, y.minority ?? 0) : null;
  return { sales_growth_pct: first && first !== y ? growth(first.revenue, y.revenue, span(first, y)) : null, operating_margin_pct: c.kind === "financial" ? null : pc(y.operating, y.revenue), return_on_capital_pct: c.kind === "financial" ? null : returnOnCapital(y), return_on_equity_pct: pc(y.net, y.equity), net_debt_to_ebitda: c.kind === "financial" || net === null || !ebitda || ebitda <= 0 ? null : r1(net / ebitda),
    price_to_earnings: isNum(y.net) && y.net > 0 ? r1(over(mv, y.net) ?? NaN) || null : null, ev_to_operating_profit: c.kind === "financial" ? null : isNum(y.operating) && y.operating > 0 && ev !== null ? r1(ev / y.operating) : null, price_to_book: over(mv, y.equity) === null ? null : r1(over(mv, y.equity)!), free_cash_yield_pct: c.kind === "financial" ? null : pc(y.fcf, mv) };
}
export type Measures = NonNullable<ReturnType<typeof measures>>;
/** Higher is better for these; for the rest, lower is. */
const UP = new Set(["sales_growth_pct", "operating_margin_pct", "return_on_capital_pct", "return_on_equity_pct", "free_cash_yield_pct"]);
export function against(own: Measures, peers: Measures[]) {
  return (Object.keys(own) as (keyof Measures)[]).flatMap((k) => { const l = has(peers.map((p) => p[k])), v = own[k]; if (!isNum(v) || l.length < 2) return []; const ahead = l.filter((x) => (UP.has(k) ? v > x : v < x)).length; return [{ measure: k, company: v, peer_middle: r1(median(l)!), rank: l.length - ahead + 1, of: l.length + 1 }]; });
}

/** What shares are expected to return above a safe rate over time. Usual estimates run from about 3.5% to 5.5%. */
const REWARD = 4;
export interface Rate { cost_of_capital: number; cost_of_equity: number; long_growth: number; parts: string[] }
/** What an investor should ask for, in the currency of the accounts. */
export function required(x: { us_ten_year: number; us_inflation: number; inflation: number; beta: number; premium: number; debt_share: number; debt_cost: number; own?: { pct: number; source: string } | null }): Rate {
  const safe = Math.max(1.5, x.own ? x.own.pct : x.us_ten_year + x.inflation - x.us_inflation), beta = clamp(0.67 * x.beta + 0.33, 0.8, 1.5), equity = safe + REWARD * beta + x.premium, share = clamp(x.debt_share, 0, 0.5), debt = clamp(x.debt_cost, safe + 0.5, safe + 5) * 0.75, all = equity * (1 - share) + debt * share;
  return { cost_of_capital: r1(all), cost_of_equity: r1(equity), long_growth: r1(clamp(x.inflation + 1, 1, Math.min(7, safe - 0.5))), parts: [`Safe rate ${r1(safe)}%: ${x.own ? x.own.source : "the ten-year US yield, adjusted for the gap in ten-year average inflation"}`, "Long-term growth is ten-year average inflation plus 1%, kept below the safe rate", `Reward for owning shares ${REWARD}% times ${r1(beta)}, for how far this share moves with its market, drawn part of the way back to the average`, `Allowance for the country's legal protection ${x.premium}%`, `Debt makes up ${Math.round(share * 100)}% of its funding`] };
}

export type Strength = "Strong" | "Some" | "None shown";
/** Whether it has earned more than its cost of capital, for how long and how steadily. Needs eight years for the top rating. */
export function strength(returns: { end: string; pct: number }[], cost: number): { rating: Strength; why: string[] } {
  const l = returns.map((r) => r.pct), avg = mean(l); if (l.length < 3 || avg === null) return { rating: "None shown", why: ["Fewer than three years of returns could be worked out."] };
  const beat = l.filter((x) => x > cost).length, share = beat / l.length, extra = avg - cost, half = l.length >> 1, trend = mean(l.slice(half))! - mean(l.slice(0, half))!;
  const why = [`It earned more than its ${cost}% cost of capital in ${beat} of ${l.length} years.`, `Its average return on capital was ${r1(avg)}%.`];
  if (trend < -4) why.push(`Returns are falling: down ${r1(-trend)} points between the first and second half of the record.`);
  if (share >= 0.9 && extra >= 8 && trend > -6 && l.length >= 8) return { rating: "Strong", why };
  if (share >= 0.75 && extra >= 2) { if (l.length < 8) why.push("Eight years are needed for the top rating, so it is held at Some."); return { rating: "Some", why }; }
  return { rating: "None shown", why };
}

export interface Assume { growth_pct: number; margin_pct: number }
export interface ValueIn { revenue: number; tax: number; sales_to_capital: number; cost: number; long_growth: number; edge: number; steady: number; net_debt: number; minority: number; shares: number; per_share: number }
/** Ten years of cash flow with growth fading to the long-term rate, then a steady state. Growth has to be paid for. */
export function worth(a: Assume, v: ValueIn, cost = v.cost, g = v.long_growth): number {
  let rev = v.revenue, total = 0; const m = a.margin_pct / 100;
  for (let t = 1; t <= 10; t++) { const rate = t <= v.steady ? a.growth_pct : a.growth_pct + (g - a.growth_pct) * ((t - v.steady) / (10 - v.steady)), before = rev; rev *= 1 + rate / 100; total += (rev * m * (1 - v.tax) - Math.max(0, rev - before) / v.sales_to_capital) / Math.pow(1 + cost / 100, t); }
  const profit = rev * (1 + g / 100) * m * (1 - v.tax), end = (profit * (1 - Math.min(0.9, g / (cost + v.edge)))) / ((cost - g) / 100);
  return Math.max(0, ((total + end / Math.pow(1 + cost / 100, 10) - v.net_debt - v.minority) / v.shares) * v.per_share);
}
/** Extra return kept on new money: part of what has been earned so far, and none without a shown advantage. */
export const edgeOf = (rating: Strength, earned: number, cost: number) => (rating === "None shown" ? 0 : r1(clamp((earned - cost) * (rating === "Strong" ? 0.75 : 0.5), 0, rating === "Strong" ? 25 : 15)));
/** The inputs to the sums, from the accounts. The past test uses this too, so what is tested is what is used. */
export function valueInputs(years: Year[], rate: Rate, rating: Strength, edge: number, x: Pick<ValueIn, "net_debt" | "minority" | "shares" | "per_share">): ValueIn {
  const y = years.at(-1)!, caps = has(years.map((v) => { const k = capital(v); return k && isNum(v.revenue) ? v.revenue / k : null; }));
  return { revenue: y.revenue!, tax: taxOf(y), sales_to_capital: clamp(median(caps) ?? 1.5, 0.3, 5), cost: rate.cost_of_capital, long_growth: rate.long_growth, edge, steady: rating === "Strong" ? 5 : 3, ...x };
}
/** The starting growth at which the sums give today's price. */
export function impliedGrowth(price: number, margin_pct: number, v: ValueIn): number | null {
  const at = (g: number) => worth({ growth_pct: g, margin_pct }, v), up = at(40) > at(-20); if (!up) return null; let lo = -20, hi = 40; if (at(lo) > price || at(hi) < price) return null;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (at(m) > price) hi = m; else lo = m; } return r1((lo + hi) / 2);
}
/** Low, middle and high assumptions from its own record. A request may move them, but only so far. */
export function assumptions(years: Year[], kind: Kind, asked: any, long: number): { low: Assume; middle: Assume; high: Assume; notes: string[] } | null {
  const y = years.filter((x) => isNum(x.revenue) && isNum(x.operating)), last = y.at(-1); if (y.length < 3 || !last) return null;
  const margins = y.map((x) => (x.operating! / x.revenue!) * 100), avg = mean(margins)!, best = Math.max(...margins), worst = Math.min(...margins), past = growth(y[0]!.revenue, last.revenue, span(y[0]!, last)) ?? 0, notes: string[] = [];
  const usual = kind === "cyclical" ? avg : (avg + margins.at(-1)!) / 2, record = clamp(past, -5, 25), pace = kind === "cyclical" ? clamp(0.25 * record + 0.75 * (long + 0.5), 0, 12) : 0.6 * record + 0.4 * (long + 1); if (kind === "cyclical") notes.push("Its profits rise and fall with a cycle, so an average margin is used and recent growth counts for little.");
  const base = { low: { growth_pct: r1(Math.min(pace * 0.5, pace - 2.5)), margin_pct: r1(Math.min(worst, usual * 0.8)) }, middle: { growth_pct: r1(pace), margin_pct: r1(usual) }, high: { growth_pct: r1(Math.max(pace * 1.4, pace + 2.5)), margin_pct: r1(Math.max(best, usual * 1.1)) } };
  const LIMIT = { low: [r1(Math.max(pace - 1, pace * 0.75)), r1(usual * 0.92)], middle: [r1(Math.max(pace * 1.25, pace + 2)), r1(best)], high: [r1(Math.max(pace * 1.8, pace + 6)), r1(best * 1.2)] } as const;
  for (const k of ["low", "middle", "high"] as const) for (const [f, i] of [["growth_pct", 0], ["margin_pct", 1]] as const) { const w = Number(asked?.[k]?.[f]); if (asked?.[k]?.[f] === undefined || !Number.isFinite(w)) continue; const cap = LIMIT[k][i]; if (w > cap) notes.push(`The ${k} case's ${f === "growth_pct" ? "growth" : "margin"} was lowered from ${w}% to ${cap}%, the most its record supports.`); base[k][f] = Math.max(-30, Math.min(w, cap)); }
  if (!(base.low.growth_pct <= base.middle.growth_pct && base.middle.growth_pct <= base.high.growth_pct && base.low.margin_pct <= base.middle.margin_pct && base.middle.margin_pct <= base.high.margin_pct)) throw new Error("Each case needs growth and margins no lower than the one below it.");
  return { ...base, notes };
}

export function health(c: Company): { rating: "Strong" | "Adequate" | "Weak" | "Not rated"; points: string[]; warnings: string[] } {
  const y = c.years.at(-1)!, points: string[] = [], warnings: string[] = []; if (c.kind === "financial") return { rating: "Not rated", points: ["Banks and insurers need their capital ratios and bad loans, which are in their own reports."], warnings };
  let n = 0, of = 0; const test = (v: N, good: (v: number) => boolean, bad: (v: number) => boolean, say: (v: number) => string) => { if (v === null) return; of += 2; n += good(v) ? 2 : bad(v) ? 0 : 1; (bad(v) ? warnings : points).push(say(v)); };
  const net = isNum(y.debt) ? y.debt - (y.cash ?? 0) : null, ebitda = isNum(y.operating) && isNum(y.depreciation) ? y.operating + y.depreciation : null, prop = c.kind === "property";
  if (net !== null && net <= 0) { of += 2; n += 2; points.push("It has more cash than debt."); } else if (net !== null && ebitda !== null) { if (ebitda <= 0) { of += 2; warnings.push("It has debt but no operating cash profit."); } else test(r1(net / ebitda), (v) => v < (prop ? 6 : 1.5), (v) => v > (prop ? 10 : 3.5), (v) => `Net debt is ${v} times yearly cash profit.`); }
  test(over(y.operating, y.interest) === null ? null : r1(over(y.operating, y.interest)!), (v) => v >= 8, (v) => v < 3, (v) => `Profit covers interest ${v} times.`);
  if (!prop) test(over(y.current_assets, y.current_debts) === null ? null : r1(over(y.current_assets, y.current_debts)!), (v) => v >= 1.2, (v) => v < 0.7, (v) => `Short-term assets are ${v} times short-term bills.`);
  const f = has(c.years.map((x) => x.fcf)); if (f.length >= 3) test(f.filter((v) => v > 0).length / f.length, (v) => v === 1, (v) => v < 0.5, () => `Free cash flow was positive in ${f.filter((v) => v > 0).length} of ${f.length} years.`);
  const profit = has(c.years.map((x) => x.net)).reduce((a, b) => a + b, 0), cash = has(c.years.map((x) => x.ops)).reduce((a, b) => a + b, 0); if (profit > 0 && cash > 0) test(r1(cash / profit), (v) => v >= 1, (v) => v < 0.7, (v) => `Over the record, cash from operations was ${v} times profit.`);
  return { rating: of < 4 ? "Not rated" : n / of >= 0.75 ? "Strong" : n / of >= 0.45 ? "Adequate" : "Weak", points, warnings };
}
export function stewardship(c: Company): string[] {
  const y = c.years, a = y.find((x) => x.shares), b = [...y].reverse().find((x) => x.shares), out: string[] = [], sum = (k: keyof Year) => has(y.map((x) => x[k] as N)).reduce((p, q) => p + Math.abs(q), 0);
  if (a && b && a !== b) { const ch = r1((b.shares! / a.shares! - 1) * 100); out.push(Math.abs(ch) > 25 ? `The share count changed by ${ch}%. Check for a split, a merger or a large share issue.` : ch > 3 ? `It issued shares: ${ch}% more than in ${a.end.slice(0, 4)}, which dilutes owners.` : ch < -1 ? `It bought back shares: ${-ch}% fewer than in ${a.end.slice(0, 4)}.` : "The share count has been steady."); }
  const paid = sum("dividends"), free = has(y.map((x) => x.fcf)).reduce((p, q) => p + q, 0); if (paid && free > 0 && c.kind !== "financial") out.push(`Dividends took ${Math.round((paid / free) * 100)}% of free cash flow over the record.${paid > free ? " It paid out more than it generated." : ""}`);
  const f = y.find((x) => capital(x) && isNum(x.operating)), l = y.at(-1)!, up = f && capital(l) ? capital(l)! - capital(f)! : 0; if (f && f !== l && isNum(l.operating) && up > 0.1 * capital(f)!) out.push(`Each extra 100 put into the business brought ${r1(((l.operating! - f.operating!) * (1 - taxOf(l)) / up) * 100)} more yearly profit after tax.`);
  return out;
}
/** The price if it were rated like its rivals. A second opinion, which carries over any over- or under-pricing of the whole group. */
export function againstRivals(own: Measures, peers: Measures[], price: number): { low: number; high: number; from: string[] } | null {
  const l = ([["price_to_earnings", "price to earnings"], ["ev_to_operating_profit", "business value to operating profit"], ["price_to_book", "price to book value"]] as const).flatMap(([k, n]) => { const o = own[k], p = has(peers.map((x) => x[k])); if (!isNum(o) || o <= 0 || p.length < 3 || (k === "price_to_book" && own.operating_margin_pct !== null)) return []; const m = median(p)!; return [{ at: r2((price * m) / o), say: `${n}: rivals ${r1(m)}, this company ${o}` }]; });
  return l.length ? { low: Math.min(...l.map((x) => x.at)), high: Math.max(...l.map((x) => x.at)), from: l.map((x) => x.say) } : null;
}
/** How far any value could be out, and the discount to ask for because of it. */
export function uncertainty(x: { swing: N; margin_swing: N; leverage: N; width: N; years: number; premium: number; cyclical?: boolean }): { rating: "Low" | "Medium" | "High" | "Very high"; discount_pct: number } {
  let n = 0; n += x.swing === null ? 1 : x.swing > 45 ? 2 : x.swing > 28 ? 1 : 0; n += x.margin_swing === null ? 1 : x.margin_swing > 60 ? 2 : x.margin_swing > 25 ? 1 : 0; n += x.leverage !== null && x.leverage > 3 ? 1 : 0; n += x.width === null ? 1 : x.width > 1.6 ? 2 : x.width > 0.9 ? 1 : 0; n += x.years < 5 ? 1 : 0; n += x.premium >= 2 ? 1 : 0; n += x.cyclical ? 1 : 0;
  return n <= 1 ? { rating: "Low", discount_pct: 20 } : n <= 3 ? { rating: "Medium", discount_pct: 30 } : n <= 5 ? { rating: "High", discount_pct: 40 } : { rating: "Very high", discount_pct: 50 };
}
/** Price divided by middle value for 48 large companies on every continent, worked out the same way on 26 December 2026.
 *  High interest rates make the sums cautious, so a company is also placed against these. Work them out again each year. */
export const BASKET = { date: "December 2026", companies: 48, quarter: 1.1, half: 1.61, three_quarters: 2.08 };
export const placed = (ratio: number) => `On the same sums it is ${ratio <= BASKET.quarter ? "among the cheapest quarter" : ratio <= BASKET.half ? "cheaper than most" : ratio <= BASKET.three_quarters ? "dearer than most" : "among the dearest quarter"} of ${BASKET.companies} large companies worldwide (${BASKET.date}). Half of them cost more than ${BASKET.half} times their middle value, so these sums are cautious.`;
export function position(price: number, middle: number, discount: number): string {
  const gap = (price / middle - 1) * 100; return gap <= -discount ? "Well below our middle value, by more than the discount asked for" : gap < -10 ? "Below our middle value, but not by enough for the uncertainty" : gap <= 10 ? "Around our middle value" : gap <= discount ? "Above our middle value" : "Well above our middle value";
}
export const swing = (p: number[]) => { if (p.length < 60) return null; const l = p.slice(1).map((v, i) => Math.log(v / p[i]!)), m = mean(l)!; return r1(Math.sqrt(l.reduce((s, v) => s + (v - m) ** 2, 0) / (l.length - 1)) * Math.sqrt(52) * 100); };
export function beta(a: { t: number[]; p: number[] }, b: { t: number[]; p: number[] }): number | null {
  const week = (t: number) => Math.round(t / 604_800), m = new Map(b.t.map((t, i) => [week(t), b.p[i]!])), x: [number, number][] = a.t.flatMap((t, i) => { const v = m.get(week(t)); return v ? [[a.p[i]!, v] as [number, number]] : []; }); if (x.length < 100) return null;
  const r = x.slice(1).map((v, i) => [v[0] / x[i]![0] - 1, v[1] / x[i]![1] - 1] as const), ma = mean(r.map((v) => v[0]))!, mb = mean(r.map((v) => v[1]))!, cov = r.reduce((s, v) => s + (v[0] - ma) * (v[1] - mb), 0), va = r.reduce((s, v) => s + (v[1] - mb) ** 2, 0); return va > 0 ? r1(cov / va) : null;
}

/** The whole X-ray. */
export async function companyXray(a: any, io: Io): Promise<any> {
  const symbol = codeOf(a?.symbol); if (!symbol) return { error: "Give the share code with its exchange ending, such as 7203.T, SAP.DE, RELIANCE.NS or MSFT." };
  const wanted = [...new Set((Array.isArray(a?.peers) ? a.peers : []).map(codeOf).filter((p: string | null) => p && p !== symbol))].slice(0, 6) as string[], c = await company(symbol, io); if (!c) return { error: "No share was found under that code. Check the exchange ending." };
  if (c.problem || c.years.length < 3) return { error: c.problem ?? "Fewer than three years of accounts were found.", name: c.name };
  const index = Object.values(MARKETS).find((m) => ending(symbol) && m.suffix.split(" ").includes(ending(symbol)))?.index ?? (ending(symbol) ? "ACWI" : "^GSPC"), money = countryOfCurrency(c.accounts) ?? "US";
  const [found, home, tnx, usInf, inf, law, sec, own10] = await Promise.all([Promise.all(wanted.map((p) => company(p, io))), get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(index)}?range=5y&interval=1wk`, WEB), get("https://query1.finance.yahoo.com/v8/finance/chart/%5ETNX?range=5d&interval=1d", WEB), longInflation("US"), longInflation(money), ruleOfLaw(c.country), ending(symbol) ? null : secFacts(symbol), tenYear(c.accounts)]);
  const ten = tnx?.chart?.result?.[0]?.meta?.regularMarketPrice; if (!isNum(ten) || usInf === null) return { error: "Today's interest rates or inflation didn't load, so nothing can be valued. Try again shortly." };
  const notes: string[] = []; if (inf === null) notes.push(`Long-term inflation for ${c.accounts} wasn't found, so the US figure is used.`);
  if (!own10 && HAS_TEN_YEAR.has(c.accounts)) notes.push(`The official ${c.accounts} government yield didn't load, so the safe rate is an estimate. Run it again later before relying on the value.`);
  const y = c.years.at(-1)!, hx = home?.chart?.result?.[0], hp = hx ? { t: hx.timestamp as number[], p: (hx.indicators?.quote?.[0]?.close ?? []) as number[] } : null, b = hp ? beta(c.prices, { t: hp.t.filter((_, i) => hp.p[i]), p: hp.p.filter(Boolean) }) : null, premium = countryPremium(law);
  if (b === null) notes.push("How it moves with its market couldn't be measured, so an average share is assumed.");
  if ((inf ?? 0) > 12) return { error: `Inflation in ${c.accounts} is too high for these sums to mean much. Look for a dollar-reporting peer or value it from the filing.` };
  const rate = required({ us_ten_year: ten, us_inflation: usInf, inflation: inf ?? usInf, own: c.accounts === "USD" ? { pct: ten, source: "the ten-year US government yield" } : own10, beta: b ?? 1, premium, debt_share: c.kind === "financial" ? 0 : (y.debt ?? 0) / ((y.debt ?? 0) + c.market_value!), debt_cost: (over(y.interest, y.debt) ?? 0.06) * 100 });
  // A longer record from US filings, where there is one.
  const long = sec ? filedFigures(sec, 12) : null, older = (long?.years ?? []).map((v: any) => { const g = (l: string) => v.rows.find((r: any) => r.label === l)?.val ?? null, nd = v.worked.find((w: any) => w.label === "Net debt")?.val ?? null, cash = g("Cash"); return { end: v.end as string, operating: g("Operating profit"), revenue: g("Revenue"), equity: g("Shareholders' equity"), debt: nd !== null && cash !== null ? nd + cash : null, cash }; }).filter((v: any) => v.end < c.years[0]!.end && !c.years.some((q) => Math.abs(Date.parse(q.end) - Date.parse(v.end)) < 40 * 86_400_000)).reverse();
  const fin = c.kind === "financial", returns = [...older, ...c.years].flatMap((v: any) => { const p = fin ? pc(v.net ?? null, v.equity) : returnOnCapital(v); return p === null ? [] : [{ end: v.end as string, pct: p }]; }), hurdle = fin ? rate.cost_of_equity : rate.cost_of_capital, strong = strength(returns, hurdle);
  const own = measures(c)!, peers = found.flatMap((p) => (p && p.years.length >= 2 ? [{ symbol: p.symbol, name: p.name, country: nameOf(p.country), industry: p.industry, same_industry: p.industry === c.industry, ...measures(p)!, ...(p.problem ? { note: p.problem } : {}) }] : []));
  if (wanted.length < 3) notes.push("Fewer than three rivals were given. Name four to six, from every region they compete in."); if (peers.length && peers.every((p) => p.country === nameOf(c.country)) && peers.length > 1) notes.push("All the rivals are from one country. Add foreign ones if the business competes abroad.");
  const h = health(c), net = isNum(y.debt) ? y.debt - (y.cash ?? 0) : null, earned = mean(returns.map((v) => v.pct)) ?? 0,
    // A proven advantage fades slowly: new money keeps earning part of the extra return seen so far.
    edge = edgeOf(strong.rating, earned, rate.cost_of_capital), margins = has(c.years.map((v) => pc(v.operating, v.revenue))), avgM = mean(margins), marginSwing = margins.length >= 3 && avgM && avgM > 0 ? ((Math.max(...margins) - Math.min(...margins)) / avgM) * 100 : null;
  let value: any = null, why: string | null = null;
  try {
    if (c.kind === "property") why = "Property companies are worth what their buildings are worth. Compare the price with net asset value in its latest report; cash flow sums mislead here.";
    else if (fin) {
      const roe = has(c.years.map((v) => pc(v.net, v.equity))), mid = mean(roe); if (!(isNum(y.equity) && y.equity > 0 && mid && mid > 0)) why = "It hasn't earned a steady return on its shareholders' money, so it can't be valued this way.";
      else { const g = Math.min(rate.long_growth, rate.cost_of_equity - 3), at = (r: number) => r2(Math.max(0, clamp((r - g) / (rate.cost_of_equity - g), 0, 5) * (y.equity! / c.shares!) / c.fx)), fade = (r: number) => rate.cost_of_equity + (r - rate.cost_of_equity) * 0.7; value = { method: "Return on shareholders' equity against the return investors ask for, applied to book value. Suits banks and insurers.", low: at(fade(Math.min(...roe)) - 1), middle: at(fade(mid)), high: at(fade(Math.max(...roe)) + 1), assumptions: { return_on_equity_pct: [Math.min(...roe), r1(mid), Math.max(...roe)], long_term_growth_pct: g } }; }
    } else {
      const s = assumptions(c.years, c.kind, a, rate.long_growth); if (!s) why = "Too few years of sales and profit were found."; else if (s.middle.margin_pct <= 0) why = "It doesn't make an operating profit on average, so any value rests on a guess about the future. Judge its cash, its backers and its path to profit instead."; else if (net === null) why = "Its debt wasn't found, so the value of the shares can't be worked out.";
      else {
        const v = valueInputs(c.years, rate, strong.rating, edge, { net_debt: net, minority: Math.max(0, y.minority ?? 0), shares: c.shares!, per_share: 1 / c.fx }), per = (k: Assume, d = 0, g = 0) => r2(worth(k, v, v.cost + d, v.long_growth + g)), implied = impliedGrowth(c.price, s.middle.margin_pct, v);
        value = { method: "Ten years of cash flow with growth fading to the long-term rate, then a steady state.", low: per(s.low), middle: per(s.middle), high: per(s.high), assumptions: { low: s.low, middle: s.middle, high: s.high, tax_pct: r1(v.tax * 100), sales_per_unit_of_capital: r1(v.sales_to_capital), long_term_growth_pct: v.long_growth, return_on_new_money_at_the_end_pct: r1(v.cost + edge) }, sensitivity: { cost_of_capital: [r1(v.cost - 1), v.cost, r1(v.cost + 1)], long_growth: [r1(v.long_growth - 0.5), v.long_growth, r1(v.long_growth + 0.5)], values: [-0.5, 0, 0.5].map((g) => [-1, 0, 1].map((d) => per(s.middle, d, g))) }, price_implies: implied === null ? "Today's price can't be matched by any growth from -20% to 40% at the middle margin." : `Today's price needs sales growth of about ${implied}% a year at first, fading over ten years, at a ${s.middle.margin_pct}% margin.` }; notes.push(...s.notes);
        if (value.middle === 0) { why = "Debt is worth more than the business in the middle case, so the shares can't be given a sensible value."; value = null; }
      }
    }
  } catch (e) { return { error: (e as Error).message }; }
  const rivals = againstRivals(own, peers.filter((p) => !p.note), c.price); if (value && rivals) value.from_rivals = rivals;
  const moves = swing(c.prices.p), u = uncertainty({ swing: moves, margin_swing: marginSwing, leverage: own.net_debt_to_ebitda, width: value ? (value.high - value.low) / value.middle : null, years: returns.length, premium, cyclical: c.kind === "cyclical" });
  if (value) Object.assign(value, { currency: c.currency, price: r2(c.price), price_against_middle_pct: r1((c.price / value.middle - 1) * 100), position: position(c.price, value.middle, u.discount_pct), against_others: placed(c.price / value.middle), buy_consideration_below: r2(value.middle * (1 - u.discount_pct / 100)) });
  return { xray: true, subject: "company", code: symbol, name: c.name, sector: c.sector, industry: c.industry, kind: c.kind, listed_in: nameOf(c.country), accounts_currency: c.accounts, market_value: `${c.accounts} ${Math.round(c.market_value! / 1e6).toLocaleString("en-GB")}m`, price_date: c.price_date,
    record: c.years.map((v) => ({ year_to: v.end, revenue_m: isNum(v.revenue) ? Math.round(v.revenue / 1e6) : null, ...(fin ? {} : { operating_profit_m: isNum(v.operating) ? Math.round(v.operating / 1e6) : null, free_cash_flow_m: isNum(v.fcf) ? Math.round(v.fcf / 1e6) : null }), net_profit_m: isNum(v.net) ? Math.round(v.net / 1e6) : null, return_pct: fin ? pc(v.net, v.equity) : returnOnCapital(v) })),
    competitive_strength: { rating: strong.rating, why: strong.why, years: returns.length, returns, measured_by: fin ? "Return on equity" : "Return on capital" }, financial_health: h, use_of_money: stewardship(c), required_return: rate, value, ...(why ? { not_valued: why } : {}), uncertainty: { ...u, yearly_price_swing_pct: moves }, measures: own, peers, against_peers: against(own, peers), ...(found.some((p) => !p) ? { peers_not_found: wanted.filter((_, i) => !found[i]) } : {}), notes, source_url: page(symbol), sources: [page(symbol), ...peers.map((p) => page(p.symbol))],
    limits: ["Accounts come from a data provider. Check the main figures against the company's own report.", "The country is where it is listed, which may not be where it earns its money.", "A model, not a target. Small changes in the assumptions move it a lot, as the table shows."] };
}
export { UA };
