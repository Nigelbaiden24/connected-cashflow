// The Asset X-ray: anything that isn't a listed share, in any country, judged by its own category's playbook. The AI gives a
// score and a quotation for each driver. Code checks the quotation, caps what isn't proved, and works out price and rating.
import { clean, numbersIn, publicHttps } from "../dealPackage/content.ts";
import { priceRange, type Basis, type Comp } from "../dealPackage/finance.ts";
import { ALLOWANCE, familyOf } from "../strategy/engine.ts";
import { rankOf } from "../intelligence/score.ts";
import { toPounds } from "../intelligence/changes.ts";
import { countryFacts, isNum, isoOf, nameOf, r1, type Io } from "./countries.ts";
import { PLAYBOOKS, type Playbook } from "./categories.ts";

const text = (v: unknown, n: number) => clean(v).slice(0, n), squash = (s: string) => clean(s).toLowerCase().replace(/[“”"'’‘]/g, "").replace(/\s+/g, " ");
/** Whether the words are on the page, as given. Short scraps don't count. */
export const quoted = (quote: string, page: string | null) => { const q = squash(quote); return !!page && q.length >= 20 && squash(page).includes(q); };
export interface Finding { key: string; label: string; weight: number; score: number; finding: string; quote: string; source_url: string | null; status: "proved" | "not proved" | "missing" }
/** Without a matching quotation a driver can't score above 45. Left out, it scores 20. */
export function judged(book: Playbook, given: any[], pageText: (u: string) => string | null): Finding[] {
  return book.drivers.map((d) => {
    const g = (given ?? []).find((x) => x?.key === d.key), url = publicHttps(g?.source_url), n = Number(g?.score); if (!g || !Number.isFinite(n)) return { key: d.key, label: d.label, weight: d.weight, score: 20, finding: "Not established.", quote: "", source_url: null, status: "missing" };
    const ok = !!url && quoted(String(g.quote ?? ""), pageText(url)) && rankOf(url) < 4;
    return { key: d.key, label: d.label, weight: d.weight, score: Math.round(Math.max(0, Math.min(ok ? 100 : 45, n))), finding: text(g.finding, 500), quote: ok ? text(g.quote, 300) : "", source_url: ok ? url : null, status: ok ? "proved" : "not proved" };
  });
}
export type Grade = "Strong" | "Good" | "Fair" | "Weak";
/** The weighted score, held down when little is proved, the price isn't supported, or a stopper was found. */
export function grade(f: Finding[], x: { stoppers: number; priced: boolean; needs_price: boolean }): { score: number; grade: Grade; proved_pct: number; held_back_by: string[] } {
  const total = f.reduce((s, d) => s + d.weight, 0), raw = f.reduce((s, d) => s + d.score * d.weight, 0) / total, proved = f.filter((d) => d.status === "proved").reduce((s, d) => s + d.weight, 0) / total, held: string[] = []; let cap = 100;
  const low = (to: number, why: string) => { held.push(why); cap = Math.min(cap, to); };
  if (x.stoppers) low(25, "A reason to stop was found."); if (proved < 0.4) low(45, "Less than 40% of what matters is proved."); else if (proved < 0.7) low(69, "Less than 70% of what matters is proved."); if (x.needs_price && !x.priced) low(59, "Its price isn't supported by three completed sales."); for (const d of f) if (d.key === "authenticity" && d.status !== "proved") low(49, "It isn't proved genuine.");
  const score = Math.round(Math.min(raw, cap)); return { score, grade: score >= 75 ? "Strong" : score >= 60 ? "Good" : score >= 45 ? "Fair" : "Weak", proved_pct: Math.round(proved * 100), held_back_by: held };
}
export interface Sale { item: string; price_gbp: number; was: string; date: string; basis: Basis; country: string; size: number | null; url: string }
/** What similar items sold for in each country, in pounds. */
export function byCountry(sales: Sale[]): { country: string; sales: number; middle_gbp: number; against_all_pct: number }[] {
  const sold = sales.filter((s) => s.basis === "sold" || s.basis === "hammer"), mid = (l: number[]) => { const s = [...l].sort((a, b) => a - b); return (s[(s.length - 1) >> 1]! + s[s.length >> 1]!) / 2; }, all = sold.length ? mid(sold.map((s) => s.price_gbp)) : 0, m = new Map<string, number[]>(); for (const s of sold) m.set(s.country, [...(m.get(s.country) ?? []), s.price_gbp]);
  return [...m].map(([country, l]) => ({ country, sales: l.length, middle_gbp: Math.round(mid(l)), against_all_pct: r1((mid(l) / all - 1) * 100) })).sort((a, b) => b.middle_gbp - a.middle_gbp);
}

export function guide(a: any) {
  const b = PLAYBOOKS[a?.category]; if (!b) return { error: `Categories: ${Object.keys(PLAYBOOKS).join(", ")}` };
  return { category: b.name, drivers: b.drivers, proof_needed: b.proof, where_prices_are_recorded: b.prices, where_it_trades: b.hubs, crossing_borders: b.border, reasons_to_stop: b.kills, ...(b.per ? { compare_price_per: b.per } : {}) };
}

export async function assetXray(a: any, io: Io & { pageText: (u: string) => string | null; facts: (kind: "crypto", code: string) => any }): Promise<any> {
  const category = String(a?.category ?? ""), book = PLAYBOOKS[category], name = text(a?.name, 160); if (!book) return { error: "Choose one of the categories in category_guide." }; if (name.length < 4) return { error: "Name the exact item, property or offer." };
  const coin = category === "crypto" ? io.facts("crypto", text(a?.code, 80).toLowerCase()) : null; if (category === "crypto" && !coin?.facts) return { error: "Look the coin up with crypto_facts first and give its CoinGecko id as code." };
  const here = isoOf(a?.country); if (!here && category !== "crypto") return { error: "Give the country it is in." };
  const cur = String(a?.currency ?? "GBP").toUpperCase(), price = Number(a?.price) || 0, size = Number(a?.size) > 0 ? Number(a.size) : null, listing = publicHttps(a?.listing_url), page = listing ? io.pageText(listing) : null;
  if (price && !(page && numbersIn(page).has(String(price)))) return { error: "The price must be on a listing or document you opened, exactly as stated there. Leave the price out if none is given." };
  const given = (Array.isArray(a?.sales) ? a.sales : []).slice(0, 25) as any[], money = [...new Set([cur, ...given.map((s) => String(s?.currency ?? "").toUpperCase()), String(a?.income?.currency ?? cur).toUpperCase()])].filter((c) => /^[A-Z]{3}$/.test(c)).slice(0, 10), rates = new Map((await Promise.all(money.map(async (c) => [c, await toPounds(c)] as const))).filter((r): r is [string, number] => !!r[1])), rate = rates.get(cur);
  if (price && !rate) return { error: `No exchange rate for ${cur} was found.` };
  const seen = new Set<string>(), sales = given.flatMap((s): Sale[] => { const u = publicHttps(s?.url), t = u ? io.pageText(u) : null, p = Number(s?.price), c = String(s?.currency ?? "").toUpperCase(), r = rates.get(c), k = `${u}|${p}|${s?.date}|${s?.item}`; if (!u || !t || !r || !(p > 0) || !numbersIn(t).has(String(p)) || seen.has(k) || !["sold", "hammer", "dealer", "asking"].includes(s?.basis)) return []; seen.add(k); const iso = isoOf(s?.country); return [{ item: text(s.item, 120), price_gbp: Math.round(p * r), was: `${c} ${p.toLocaleString("en-GB")}`, date: String(s.date ?? "").slice(0, 10), basis: s.basis, country: iso ? nameOf(iso) : "Not given", size: Number(s.size) > 0 ? Number(s.size) : null, url: u }]; });
  // Property, land and casks are compared by size when enough sales give one.
  const sized = size ? sales.filter((s) => s.size) : [], scaled = sized.length >= 3, comps: Comp[] = (scaled ? sized : sales).map((s) => ({ item: s.item, price: scaled ? Math.round((s.price_gbp / s.size!) * size!) : s.price_gbp, currency: "GBP", date: s.date, basis: s.basis, source: 0 })), found = priceRange(comps), range = found && found.sales >= 3 ? found : null;
  const family = familyOf(category), financial = family === "financial" || category === "crypto", needs = !financial && !["rent_to_rent", "rent_to_sa"].includes(category), gbp = price && rate ? Math.round(price * rate) : null, allowance = ALLOWANCE[family];
  const inc = a?.income, incUrl = publicHttps(inc?.source_url), incOk = inc && Number(inc.a_year) > 0 && incUrl && io.pageText(incUrl) && numbersIn(io.pageText(incUrl)!).has(String(Number(inc.a_year))), incRate = rates.get(String(inc?.currency ?? cur).toUpperCase()), income = incOk && incRate && gbp ? { a_year_gbp: Math.round(Number(inc.a_year) * incRate), before_costs_pct: r1((Number(inc.a_year) * incRate / gbp) * 100), after_allowance_pct: r1((Number(inc.a_year) * incRate * (1 - allowance.income / 100) / (gbp * (1 + allowance.buy / 100))) * 100), allowance: `${allowance.income}% of income for gaps and running costs, and ${allowance.buy}% of the price for buying costs`, source_url: incUrl } : null;
  const others = [...new Set(((Array.isArray(a?.compare_countries) ? a.compare_countries : []) as unknown[]).map(isoOf).filter((c): c is string => !!c && c !== here))].slice(0, 3), places = here ? await Promise.all([here, ...others].map((c) => countryFacts(c, io))) : [], home = places[0];
  const f = judged(book, a?.drivers, io.pageText), stops = (Array.isArray(a?.reasons_to_stop) ? a.reasons_to_stop : []).map((x: unknown) => text(x, 300)).filter((x: string) => x.length > 5).slice(0, 5), g = grade(f, { stoppers: stops.length, priced: !!range, needs_price: needs }), places_sold = byCountry(sales);
  const safe = home?.policy_rate?.value ?? null, asks = safe === null || !home ? null : r1(safe + home.extra_return_for_country_risk + (financial ? 5 : 3)), notes: string[] = [];
  if (given.length > sales.length) notes.push(`Sales left out because their price wasn't on a page that was opened: ${given.length - sales.length}.`); if (needs && places_sold.length < 2) notes.push("Prices come from fewer than two countries. This market is worldwide, so look for sales abroad."); if (book.per && size && !scaled) notes.push(`Fewer than three sales gave a size, so prices aren't compared per ${book.per}.`); if (coin) notes.push("No fair value is given for a coin, because there is no accepted way to work one out.");
  const discount = !range ? null : range.confidence === "High" ? 10 : range.confidence === "Medium" ? 20 : 30, gap = range && gbp ? r1((gbp / range.mid - 1) * 100) : null;
  return { xray: true, subject: "asset", code: name, name, model: text(a?.model, 80) || null, category, category_name: book.name, country: home?.country ?? "Worldwide", asking: price ? `${cur} ${price.toLocaleString("en-GB")}` : "Not stated", asking_gbp: gbp, listing_url: listing, rating: g, drivers: f, reasons_to_stop: stops,
    price: range ? { currency: "GBP", low: range.low, middle: range.mid, high: range.high, confidence: range.confidence, completed_sales: range.sales, recent: range.recent, notes: range.notes, ...(scaled ? { compared_per: book.per ?? "unit of size" } : {}), ...(gap === null ? {} : { asking_against_middle_pct: gap, position: gap <= -discount! ? "Well below similar sales. Find out why before treating it as a bargain." : gap < -5 ? "Below similar sales" : gap <= 5 ? "In line with similar sales" : "Above similar sales", worth_considering_below: Math.round(range.mid * (1 - discount! / 100)) }), selling_cost_allowance_pct: allowance.sell, left_after_selling_at_middle: Math.round(range.mid * (1 - allowance.sell / 100)) } : null,
    price_by_country: places_sold, sales, income, ...(asks === null ? {} : { return_to_ask_for: { a_year_pct: asks, made_of: [`Central bank rate ${safe}%`, `Country allowance ${home!.extra_return_for_country_risk}%`, `Harder to sell and less protected: ${financial ? 5 : 3}%`], note: "In the local currency. A starting point, not a rule." }, ...(income && category !== "crypto" ? { income_against_that: r1(income.after_allowance_pct - asks) } : {}) }), countries: places,
    ...(coin ? { coin: coin.facts } : {}), proof_needed: book.proof, crossing_borders: book.border, where_it_trades: book.hubs, notes, sources: [...new Set([listing && page ? listing : null, ...sales.map((s) => s.url), ...f.map((x) => x.source_url), income?.source_url].filter(Boolean))], limits: ["Similar isn't identical. Condition, papers and timing can change a price a great deal.", "Taxes, duty and ownership rules must be confirmed by a local adviser before buying."] };
}
