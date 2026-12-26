// The analyst's lab: tools that give the FlowPulse Agent a memory of prices and past views, a valuation for each kind of asset,
// deeper company research and a view of the whole portfolio. Runs only when asked. Nothing is published or sent.
import { clean } from "../dealPackage/content.ts";
import type { ExpertSession } from "../investmentExpert.ts";
import { assetXray } from "../xray/asset.ts";
import { XRAY_CATEGORIES } from "../xray/categories.ts";
import { companyXray } from "../xray/company.ts";
import { r1 } from "../xray/countries.ts";
import { QUESTIONS, sit } from "./exam.ts";
import { business, check, collectable, MODEL_FOR, note, property, royalty, STEP, type Model } from "./models.ts";
import { portfolioFit } from "./portfolio.ts";
import { notSetUp, pictureOf, PriceStore } from "./prices.ts";
import { PAST_TEST, PAST_WORDS } from "./record.ts";
import { filingSearch, fundHoldings, salesByRegion, shortPositions } from "./research.ts";

const str = { type: "string" }, num = { type: "number" }, obj = (properties: Record<string, unknown>, required: string[]) => ({ type: "object", properties, required });
const fn = (name: string, description: string, properties: Record<string, unknown>, required: string[]) => ({ type: "function", function: { name, description, parameters: { type: "object", properties, required, additionalProperties: false } } });
const HOLDING = obj({ name: str, value: num, currency: str, category: { ...str, description: "stock, crypto, cash or a FlowPulse category" }, country: str, code: { ...str, description: "Listed holdings: share code with its ending, or BTC-USD style for coins" } }, ["name", "value", "currency", "category", "country"]);
export const LAB_TOOLS = [
  fn("price_memory", "FlowPulse's own record of confirmed prices worldwide for an item: range, countries, years and latest sales. Free. Call it before searching for sales. What it returns can be used in asset_xray and value_asset with each sale's own link.", { category: { type: "string", enum: XRAY_CATEGORIES }, words: { ...str, description: "Maker, model or reference, in few words" } }, ["category", "words"]),
  fn("value_asset", `A full valuation for one kind of asset, with every sum done for you. Give each figure with the page it is on. Figures without one are listed as assumptions.
property: price, rent_a_year, buying_costs_pct, empty_pct, running_costs_pct, works, loan_pct, loan_rate_pct, income_tax_pct, gains_tax_pct, selling_costs_pct, rent_growth_pct, years.
business: price, profit, proved_add_backs, unproved_add_backs, manager_wage, multiple_low, multiple_high (from similar sales), debt, cash, largest_customer_pct, owner_share_of_sales_pct.
royalty (also contracted energy income): incomes by year, price, years_left, required_return_pct, withholding_tax_pct.
note (bonds, loans, protected notes): price per 100, interest_pct, years, safe_rate_pct, default_a_year_pct, recovered_pct, fees_a_year_pct, protected_pct, issuer_borrowing_rate_pct, inflation_pct.
collectable (watches, cars, art, wine, bags, cards): sales, each compared with this item. Give all money in one currency, except collectable, which is in pounds.`, {
    model: { type: "string", enum: ["property", "business", "royalty", "note", "collectable"] }, name: str, currency: str, figures: { type: "object", description: "Name of each figure above, with its value and source_url", additionalProperties: obj({ value: num, source_url: str }, ["value"]) },
    incomes: { type: "array", maxItems: 20, items: obj({ year: num, amount: num, source_url: str }, ["year", "amount"]) },
    sales: { type: "array", maxItems: 20, items: obj({ item: str, price_gbp: num, date: str, basis: { type: "string", enum: ["sold", "hammer", "dealer", "asking"] }, url: str, condition: { ...num, description: `Is OUR item better than this one? -2 to 2, each step ${STEP.condition}%` }, papers: { ...num, description: `Our papers and history against it, -2 to 2, each step ${STEP.papers}%` }, rarity: { ...num, description: `Our version's rarity against it, -2 to 2, each step ${STEP.rarity}%` } }, ["item", "price_gbp", "date", "basis", "url"]) }, asking_gbp: num, trend_a_year_pct: { ...num, description: "Only from price_memory or a page you opened" } }, ["model", "name"]),
  fn("filing_search", "Search the full text of US company filings for words or exact phrases in double quotes. Finds suppliers, customers, risks, products and rivals across thousands of companies, including foreign ones that file there. Free.", { words: str, kind: { type: "string", enum: ["yearly", "quarterly", "events", "offers", "any"] }, years: num }, ["words"]),
  fn("fund_holdings", "What a large fund manager holds in US-listed shares, and what changed since the quarter before. Add a company to see that holding. Free.", { manager: { ...str, description: "Registered name, such as Berkshire Hathaway" }, company: str }, ["manager"]),
  fn("short_positions", "How much of a US or UK share is sold short, and how it has changed. For UK shares, give the company's name too. Free.", { symbol: str, company: str }, ["symbol"]),
  fn("sales_by_region", "Where a US-registered company makes its sales, from its latest yearly filing, with the change on the year. Free.", { symbol: str }, ["symbol"]),
  fn("portfolio_fit", "Look at a whole portfolio: concentration by holding, kind, country and currency, time to sell, which holdings move together, and four shock tests. Add an idea to see it before and after. Not saved. Use holdings the administrator gives you: never names of private clients.", { holdings: { type: "array", minItems: 2, maxItems: 60, items: HOLDING }, idea: HOLDING }, ["holdings"]),
  fn("xray_history", "X-rays already done, newest first, or every one for a code.", { code: str }, []),
  fn("recheck_xray", "Do a saved company X-ray again today and show what has changed since, beside what was said would prove it wrong. For an item, returns the old view and any prices saved since. Kept as a new record.", { code: str }, ["code"]),
];
export const LAB_NAMES = new Set(LAB_TOOLS.map((t) => t.function.name));
export const LAB_ACTION_NAMES = new Set(["sit_exam"]);
export const labLabel = (name: string, a: any): string | null => { const t = (v: unknown, n = 60) => clean(v).slice(0, n); return ({ price_memory: `Looked in our price records for ${t(a?.words)}`, value_asset: `Valued ${t(a?.name)} as a ${t(a?.model)}`, filing_search: `Searched company filings for ${t(a?.words)}`, fund_holdings: `Read what ${t(a?.manager)} holds`, short_positions: `Checked short positions in ${t(a?.symbol)}`, sales_by_region: `Read where ${t(a?.symbol)} makes its sales`, portfolio_fit: "Tested the whole portfolio", xray_history: "Looked up earlier X-rays", recheck_xray: `Rechecked ${t(a?.code)}` } as Record<string, string>)[name] ?? null; };

export const LAB_BRIEF = `

MEMORY, VALUATION AND CHALLENGE
- ${PAST_WORDS} Never give "below our value" or "cheap" as a reason on its own. Say what the market has missed and why that should change.
- Physical items, property and businesses: call price_memory before searching for sales, then add newer sales from abroad. Prices you confirm in asset_xray, trade_case and price_check are kept for next time, so give the model, condition and country whenever you know them.
- After asset_xray, use value_asset where its model fits: ${Object.entries(Object.entries(MODEL_FOR).reduce((m, [c, k]) => ({ ...m, [k]: [...(m[k] ?? []), c] }), {} as Record<string, string[]>)).map(([k, l]) => `${k} for ${l.join(", ")}`).join("; ")}. Look up local taxes and borrowing costs. Its result goes into the X-ray report by itself.
- Companies: add sales_by_region, short_positions, and filing_search for customers, suppliers or rivals when they bear on the case. A famous holder or a large short position is a question to answer, not evidence.
- A second analyst checks each X-ray report and each submitted opportunity. Report its ruling and faults plainly. Don't argue with it or leave it out.
- "Has anything changed?" or "recheck": recheck_xray, then read what is new. Say plainly if the earlier view was wrong.
- Portfolio questions: portfolio_fit. It describes risk. It never tells a person what to buy or sell.`;

const KEPT: Record<string, (a: any) => { category: string; sales: any[] }> = {
  asset_xray: (a) => ({ category: a?.category, sales: (a?.sales ?? []).map((s: any) => ({ model: a?.model, ...s })) }),
  trade_case: (a) => ({ category: a?.category, sales: a?.sales ?? [] }),
  price_check: (a) => ({ category: a?.category, sales: (a?.comparables ?? []).map((s: any) => ({ currency: a?.currency, ...s })) }),
};
const MISSING = "X-ray records aren't set up yet: database update 20261227090000 needs applying.";
/** What differs between two X-rays of a company, in plain words. */
export function changesIn(a: any, b: any): string[] {
  const out: string[] = [], word = (l: string, x: any, y: any) => { if (x && y && x !== y) out.push(`${l}: ${x} then, ${y} now.`); }, move = (l: string, x: any, y: any, least: number, u = "") => { if (typeof x === "number" && typeof y === "number" && Math.abs(y - x) >= least) out.push(`${l}: ${x}${u} then, ${y}${u} now.`); };
  if (a.value?.price && b.value?.price) out.push(`Price: ${a.value.currency} ${a.value.price} then, ${b.value.price} now (${r1((b.value.price / a.value.price - 1) * 100)}%).`); if (a.value?.middle && b.value?.middle && Math.abs(b.value.middle / a.value.middle - 1) >= 0.05) out.push(`Middle value: ${a.value.middle} then, ${b.value.middle} now.`);
  word("Competitive strength", a.competitive_strength?.rating, b.competitive_strength?.rating); word("Financial health", a.financial_health?.rating, b.financial_health?.rating); word("Uncertainty", a.uncertainty?.rating, b.uncertainty?.rating); word("Latest accounts", a.record?.at(-1)?.year_to, b.record?.at(-1)?.year_to);
  for (const [k, l, n, u] of [["operating_margin_pct", "Operating margin", 1, "%"], ["return_on_capital_pct", "Return on capital", 1.5, "%"], ["net_debt_to_ebitda", "Net debt to yearly cash profit", 0.4, ""], ["price_to_earnings", "Price to earnings", 2, ""]] as const) move(l, a.measures?.[k], b.measures?.[k], n, u); move("Cost of capital", a.required_return?.cost_of_capital, b.required_return?.cost_of_capital, 0.4, "%"); return out;
}

export class LabDesk {
  readonly prices: PriceStore; private valued = new Map<string, any>();
  constructor(private sb: any, private userId: string, private session: ExpertSession) { this.prices = new PriceStore(sb, userId); }
  private io() { const s = this.session; return { record: (u: string, t: string) => s.record(u, t), meet: (t: string) => s.meet(t) }; }
  /** After a pricing step has worked, its confirmed prices are kept. */
  async after(name: string, a: any, result: any): Promise<number> { const k = KEPT[name]; if (!k || !result || result.error) return 0; const { category, sales } = k(a); return category ? await this.prices.keep(category, sales, (u) => this.session.pageText(u)) : 0; }
  valuation(name: string): any { return this.valued.get(clean(name).toLowerCase()) ?? null; }
  async run(name: string, a: any): Promise<any> {
    switch (name) {
      case "price_memory": return await this.prices.memory(a, this.io().record);
      case "value_asset": return this.value(a);
      case "filing_search": return await filingSearch(a, this.io());
      case "fund_holdings": return await fundHoldings(a, this.io());
      case "short_positions": return await shortPositions(a, this.io());
      case "sales_by_region": return await salesByRegion(a, this.io());
      case "portfolio_fit": return await portfolioFit(a);
      case "xray_history": return await this.history(a);
      case "recheck_xray": return await this.recheck(a);
    }
    return { error: `Unknown tool ${name}` };
  }
  private value(a: any): any {
    const model = a?.model as Model, name = clean(a?.name).slice(0, 160), page = (u: string) => this.session.pageText(u), currency = model === "collectable" ? "GBP" : String(a?.currency ?? "GBP").toUpperCase().slice(0, 3); if (name.length < 3) return { error: "Name it exactly as in asset_xray." }; const c = check(a?.figures ?? {}, page); let out: any;
    try {
      if (model === "property") out = property(c); else if (model === "business") out = business(c); else if (model === "note") out = note(c);
      else if (model === "royalty") { const l = (Array.isArray(a?.incomes) ? a.incomes : []) as any[], bad = Object.entries(check(Object.fromEntries(l.map((x, i) => [`payment ${x?.year ?? i}`, { value: x?.amount, source_url: x?.source_url }])), page)); out = royalty(l.map((x) => ({ year: Number(x?.year), amount: Number(x?.amount) })), c); c.proved.push(...(bad.find(([k]) => k === "proved")![1] as string[])); c.assumed.push(...(bad.find(([k]) => k === "assumed")![1] as string[])); }
      else if (model === "collectable") { const l = ((Array.isArray(a?.sales) ? a.sales : []) as any[]).filter((s) => s?.price_gbp > 0 && page(String(s?.url ?? ""))); out = collectable(l, Number(a?.asking_gbp) || null, Number(a?.trend_a_year_pct) || 0); c.proved.push(`${l.length} sales on opened pages`); }
      else return { error: "Choose a model." };
    } catch (e) { return { error: (e as Error).message }; }
    const n = c.proved.length + c.assumed.length, result = { valued: true, model, name, currency, ...out, figures_proved: c.proved, figures_assumed: c.assumed, reliability: n && c.proved.length / n >= 0.7 ? "Most figures are sourced" : n && c.proved.length / n >= 0.4 ? "About half the figures are sourced" : "Mostly assumptions: a rough guide only" }; this.valued.set(name.toLowerCase(), result); return { ...result, caution: "A model for internal research. Tax depends on the buyer and must be confirmed locally." };
  }
  /** Keeps a finished X-ray. The report is never held up by it. */
  async keep(x: any, view: Record<string, unknown>, documentId: string | null): Promise<void> { await this.sb.from("xray_records").insert({ subject: x.subject, code: x.code, name: x.name, category: x.category ?? "stock", result: x, view, document_id: documentId, created_by: this.userId }).then(() => {}, () => {}); }
  private async rows(code?: string, n = 30): Promise<any> { let q = this.sb.from("xray_records").select("*"); if (code) q = q.ilike("code", code.replace(/[%_\\]/g, "\\$&")); const { data, error } = await q.order("created_at", { ascending: false }).limit(n); return error ? { error: notSetUp(error.message) ? MISSING : error.message } : data; }
  private async history(a: any) { const l = await this.rows(clean(a?.code) || undefined); if (l.error) return l; return { xrays: l.map((r: any) => ({ code: r.code, name: r.name, category: r.category, kind: r.kind, on: r.created_at.slice(0, 10), rating: r.result.rating?.grade ?? r.result.competitive_strength?.rating, price: r.result.value?.price ?? r.result.asking ?? null, ...(clean(a?.code) ? { view: r.view } : {}) })), past_test: PAST_WORDS }; }
  private async recheck(a: any): Promise<any> {
    const code = clean(a?.code); if (!code) return { error: "Give the code or exact name." }; const l = await this.rows(code, 20); if (l.error) return l; const first = l.find((r: any) => r.kind === "study"); if (!first) return { error: "No saved X-ray was found under that code. Look in xray_history." };
    const old = first.result, on = first.created_at.slice(0, 10), view = first.view ?? {};
    if (first.subject === "asset") { const got = await this.prices.find({ category: first.category, words: view.model || old.name }), since = "rows" in got ? got.rows.filter((r: any) => r.created_at > first.created_at) : []; return { name: old.name, studied_on: on, rating_then: old.rating, price_then: old.price, asking_then: old.asking, said_would_prove_it_wrong: view.wrong ?? [], prices_saved_since: since.length ? pictureOf(since as any) : "None", next: "Look for newer sales and whether it is still for sale, then run asset_xray again with what you find." }; }
    const io = this.io(), now = await companyXray({ symbol: old.code, peers: (old.peers ?? []).map((p: any) => p.symbol) }, io); if (!now.xray) return now; const changes = changesIn(old, now), { error } = await this.sb.from("xray_records").insert({ subject: "company", code: old.code, name: now.name, category: "stock", kind: "recheck", follows: first.id, result: now, view: { changes }, created_by: this.userId });
    return { name: now.name, studied_on: on, changes: changes.length ? changes : ["Nothing of note has changed in the figures."], said_would_prove_it_wrong: view.wrong ?? [], against_it_then: view.against ?? [], value_now: now.value ? { price: now.value.price, low: now.value.low, middle: now.value.middle, high: now.value.high, price_implies: now.value.price_implies } : now.not_valued, ...(error ? { not_saved: notSetUp(error.message) ? MISSING : error.message } : {}), next: "Read what is new, then say for each point whether it has happened." };
  }
}
export async function runLabAction(sb: any, name: string, a: any, userId: string): Promise<unknown> { if (name === "sit_exam") return await sit(sb, userId, a); throw new Error(`Unknown action ${name}`); }
export { assetXray, PAST_TEST, QUESTIONS };
