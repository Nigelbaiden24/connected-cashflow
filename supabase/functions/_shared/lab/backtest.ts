// The past test: runs the X-ray's own sums on US accounts exactly as they had been filed on a date, then compares what they
// said with what happened. Nothing filed after that date is used. Run by hand (scripts/past-test.mjs), never by the agent.
import { filedFigures } from "../officialData.ts";
import { assumptions, beta, BLANK, edgeOf, has, required, returnOnCapital, strength, swing, uncertainty, valueInputs, worth, type Kind, type Strength, type Year } from "../xray/company.ts";

/** Only what had been filed by the date. */
export function asKnown(facts: any, date: string): any {
  const cut = (set: any) => Object.fromEntries(Object.entries(set ?? {}).map(([tag, v]: [string, any]) => [tag, { units: Object.fromEntries(Object.entries(v.units ?? {}).map(([u, l]: [string, any]) => [u, l.filter((f: any) => f.filed <= date)]).filter(([, l]) => (l as any[]).length)) }]));
  return { facts: Object.fromEntries(Object.entries(facts?.facts ?? {}).map(([k, set]) => [k, cut(set)])) };
}
const PRETAX = ["IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest", "IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments", "IncomeLossFromContinuingOperationsBeforeIncomeTaxesDomestic"];
/** One more heading on the same date, for filers who label things differently. */
function find(facts: any, tags: string[], end: string, flow: boolean): number | null {
  for (const t of tags) { const l = ((facts.facts["us-gaap"]?.[t]?.units?.USD ?? []) as any[]).filter((f) => f.end === end && (flow ? f.start && Date.parse(f.end) - Date.parse(f.start) > 340 * 86_400_000 && Date.parse(f.end) - Date.parse(f.start) < 385 * 86_400_000 : !f.start)); if (l.length) return l.reduce((a, b) => (b.filed > a.filed ? b : a)).val; }
  return null;
}
/** All borrowing at the year end. Null when no heading for long-term debt was used at all. */
function debtOf(g: (l: string) => number | null, more: (t: string[], flow: boolean) => number | null): number | null {
  const later = g("Long-term debt due after a year") ?? more(["LongTermDebtAndCapitalLeaseObligations", "LongTermNotesPayable", "SeniorLongTermNotes", "LongTermDebtAndFinanceLeaseObligations"], false), soon = g("Long-term debt due within a year") ?? more(["LongTermDebtAndCapitalLeaseObligationsCurrent", "DebtCurrent"], false), whole = g("Long-term debt, including the part due within a year") ?? more(["LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities", "DebtInstrumentCarryingAmount"], false);
  const long = later !== null ? later + (soon ?? 0) : whole; return long === null ? null : long + (g("Short-term borrowing") ?? 0);
}
export interface Series { t: number[]; close: number[]; total: number[]; splits: { t: number; ratio: number }[] }
const at = (s: Series, time: number) => { let i = -1; for (let k = 0; k < s.t.length && s.t[k]! <= time; k++) i = k; return i >= 0 && time - s.t[i]! < 14 * 86400 ? i : -1; };
export interface Call { symbol: string; date: string; ratio: number; strength: Strength; uncertainty: string; one: number | null; three: number | null }
/** What the X-ray would have said that day, and the return since against the market, dividends included. */
export function callOn(x: { symbol: string; kind: Kind; facts: any; price: Series; market: Series; ten: number; inflation: number }, date: string): Call | string {
  const time = Date.parse(date) / 1000, i = at(x.price, time), m = at(x.market, time); if (i < 0 || m < 0) return "no price";
  const f = filedFigures(asKnown(x.facts, date), 12); if (!f?.years.length) return "no accounts"; if (!f.shares) return "no share count"; if (Date.parse(date) - Date.parse(f.years[0]!.end) > 500 * 86_400_000) return "accounts too old";
  const known = asKnown(x.facts, date), years: Year[] = f.years.map((v: any) => { const g = (l: string) => v.rows.find((r: any) => r.label === l)?.val ?? null, more = (tags: string[], flow: boolean) => find(known, tags, v.end, flow), cash = g("Cash") ?? more(["CashCashEquivalentsAndShortTermInvestments"], false), before = more(PRETAX, true), interest = g("Interest cost") ?? more(["InterestExpenseNonoperating", "InterestAndDebtExpense"], true);
    return { end: v.end, ...BLANK, revenue: g("Revenue"), operating: g("Operating profit") ?? (before !== null ? before + (interest ?? 0) : null), net: g("Net profit"), equity: g("Shareholders' equity") ?? more(["StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"], false), cash, debt: debtOf(g, more) }; }).reverse(), y = years.at(-1)!;
  if (y.debt === null || !y.revenue || y.operating === null) return "missing figures";
  // Prices are adjusted for later splits, so the share count of the day is too.
  const shares = f.shares.val * x.price.splits.filter((s) => s.t > Date.parse(f.shares!.end) / 1000).reduce((n, s) => n * s.ratio, 1), price = x.price.close[i]!, value = shares * price, back = (s: Series, k: number) => ({ t: s.t.slice(Math.max(0, k - 260), k + 1), p: s.total.slice(Math.max(0, k - 260), k + 1) }), own = back(x.price, i), b = beta(own, back(x.market, m));
  const rate = required({ us_ten_year: x.ten, us_inflation: x.inflation, inflation: x.inflation, own: { pct: x.ten, source: "" }, beta: b ?? 1, premium: 0, debt_share: y.debt / (y.debt + value), debt_cost: 5 }), returns = years.flatMap((v) => { const p = returnOnCapital(v); return p === null ? [] : [{ end: v.end, pct: p }]; }), s = strength(returns, rate.cost_of_capital), earned = returns.reduce((n, r) => n + r.pct, 0) / (returns.length || 1);
  const recent = years.slice(-4); let a; try { a = assumptions(recent, x.kind, null, rate.long_growth); } catch { return "no assumptions"; } if (!a || a.middle.margin_pct <= 0) return "no profit";
  const v = valueInputs(recent, rate, s.rating, edgeOf(s.rating, earned, rate.cost_of_capital), { net_debt: y.debt - (y.cash ?? 0), minority: 0, shares, per_share: 1 }), mid = worth(a.middle, v); if (!(mid > 0)) return "no value";
  const margins = has(recent.map((q) => (q.operating !== null && q.revenue ? (q.operating / q.revenue) * 100 : null))), avg = margins.reduce((n, q) => n + q, 0) / margins.length, u = uncertainty({ swing: swing(own.p), margin_swing: avg > 0 ? ((Math.max(...margins) - Math.min(...margins)) / avg) * 100 : null, leverage: null, width: (worth(a.high, v) - worth(a.low, v)) / mid, years: returns.length, premium: 0, cyclical: x.kind === "cyclical" });
  const since = (n: number) => { const end = time + n * 365.25 * 86400, j = at(x.price, end), k = at(x.market, end); return j < 0 || k < 0 ? null : (Math.pow(x.price.total[j]! / x.price.total[i]!, 1 / n) - Math.pow(x.market.total[k]! / x.market.total[m]!, 1 / n)) * 100; };
  return { symbol: x.symbol, date, ratio: price / mid, strength: s.rating, uncertainty: u.rating, one: since(1), three: since(3) };
}

const mean = (l: number[]) => (l.length ? Math.round((l.reduce((a, b) => a + b, 0) / l.length) * 10) / 10 : null);
const ranks = (l: number[]) => { const o = l.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]), out = new Array<number>(l.length); o.forEach(([, i], k) => { out[i] = k; }); return out; };
/** From -1 to 1. Above 0 means the cheaper a share looked, the better it then did. */
export function cheapnessPays(calls: Call[], span: "one" | "three"): { average: number | null; dates: number; right_way: number } {
  const by = new Map<string, Call[]>(); for (const c of calls) if (c[span] !== null) by.set(c.date, [...(by.get(c.date) ?? []), c]); const l = [...by.values()].filter((g) => g.length >= 10).map((g) => { const a = ranks(g.map((c) => -c.ratio)), b = ranks(g.map((c) => c[span]!)), m = (g.length - 1) / 2; let n = 0, p = 0, q = 0; a.forEach((v, i) => { n += (v - m) * (b[i]! - m); p += (v - m) ** 2; q += (b[i]! - m) ** 2; }); return n / Math.sqrt(p * q); });
  return { average: l.length ? Math.round((l.reduce((a, b) => a + b, 0) / l.length) * 100) / 100 : null, dates: l.length, right_way: l.filter((v) => v > 0).length };
}
export function summary(calls: Call[]) {
  // Thirds are taken within each date, so a cheap or dear market doesn't decide the group.
  const third = new Map<Call, string>(); for (const g of new Set(calls.map((c) => c.date))) { const l = calls.filter((c) => c.date === g).sort((a, b) => a.ratio - b.ratio); l.forEach((c, i) => third.set(c, i < l.length / 3 ? "Cheapest third" : i < (2 * l.length) / 3 ? "Middle third" : "Dearest third")); }
  const row = (name: string, l: Call[]) => { const o = l.flatMap((c) => c.one ?? []), t = l.flatMap((c) => c.three ?? []); return { group: name, calls: l.length, one_year_against_market: mean(o), three_years_against_market_a_year: mean(t), beat_market_over_three_years_pct: t.length ? Math.round((t.filter((v) => v > 0).length / t.length) * 100) : null }; };
  return { calls: calls.length, companies: new Set(calls.map((c) => c.symbol)).size, dates: [...new Set(calls.map((c) => c.date))].sort(), by_price: ["Cheapest third", "Middle third", "Dearest third"].map((n) => row(n, calls.filter((c) => third.get(c) === n))), by_strength: ["Strong", "Some", "None shown"].map((n) => row(n, calls.filter((c) => c.strength === n))), order: { one_year: cheapnessPays(calls, "one"), three_years: cheapnessPays(calls, "three") } };
}
