// Every figure a deal's documents use, worked out once, so the PDF, Word and Excel files can't disagree with each other.
// Pure code. A cost nobody has entered is never treated as free: predictions use the same prudent allowance as the deal
// page (strategy/engine.ts), and the documents name each one.
import { ALLOWANCE, familyOf } from "../strategy/engine.ts";
import { clean, groupOf, money, priceOf, type Deal, type Source } from "./content.ts";
import { type Basis, breakEven, type Comp, type Costs, costsOf, type Forecast, forecast, growthRates, type Growth, pct, priceRange, type Range, type Terms, tidy, whenOf } from "./finance.ts";
import type { Figures } from "./research.ts";

export type FileSource = Source & { listing?: boolean };
/** The saved deal page analysis, for the internal comparison only. */
export interface PageAnalysis { best: string | null; price: number; at?: string; market?: { mid: number } | null; options: { key: string; name: string; years: number; cases: { name: string; annual: number }[] }[] }
export interface SaleCase { name: string; sale: number; received: number; spent: number; net: number; annual: number }
export interface Worked {
  price: number; currency: string; regulated: boolean; costs: Costs; filled: Terms; full: Costs; assumed: string[];
  range: Range | null; rates: Growth[]; hold: Forecast | null; resale: SaleCase[] | null; whyNoResale: string; whyNoHold: string; gap: number | null;
}

const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
export const isListing = (s: FileSource | undefined, all: FileSource[]): boolean => !!s && (!!s.listing || all.some((k) => k.listing && !!hostOf(k.url) && hostOf(k.url) === hostOf(s.url)));

/** Adds the sales already confirmed on the deal page, and drops price history that only the seller claims. */
export function joinEvidence(deal: Deal, f: Figures, sources: FileSource[]): { figures: Figures; sources: FileSource[] } {
  const d = deal.product_details ?? {}, cur = deal.price_currency || "GBP", all = [...sources], comps = [...f.comps];
  const key = (c: { price: number; date?: string }) => `${Math.round(c.price)}|${String(c.date ?? "").slice(0, 7)}`, seen = new Set(comps.map(key));
  const saved = [...(Array.isArray(d.assessment?.comps) ? d.assessment.comps : []), ...(Array.isArray(d.price_evidence) ? d.price_evidence : [])] as any[];
  for (const c of saved) {
    const currency = String(c?.currency ?? "GBP"), price = currency === cur ? Number(c?.price) : cur === "GBP" ? Number(c?.gbp) : 0, basis = (c?.basis === "listed" ? "asking" : c?.basis) as Basis;
    if (!(price > 0) || !["sold", "hammer", "dealer", "asking"].includes(basis) || !/^https:\/\//.test(String(c?.url ?? "")) || seen.has(key({ price, date: c.date })) || comps.length >= 16) continue;
    if (all.some((s) => s.listing && s.url === c.url)) continue; // the listing isn't evidence of its own value
    let at = all.findIndex((s) => s.url === c.url);
    if (at < 0) { all.push({ title: hostOf(c.url), url: c.url, read: true }); at = all.length - 1; }
    seen.add(key({ price, date: c.date })); comps.push({ item: clean(c.item).slice(0, 140), price, currency: cur, date: String(c.date ?? ""), basis, source: at + 1 });
  }
  const outside = (i: number) => i > 0 && !isListing(all[i - 1], all);
  comps.sort((a, b) => (whenOf(b.date) || 0) - (whenOf(a.date) || 0));
  return { figures: { ...f, comps, points: f.points.filter((p) => outside(p.source)), changes: f.changes.filter((p) => outside(p.source)) }, sources: all };
}

/** Fills only what is blank, with a cautious allowance, and says so. */
export function prudent(price: number, t: Terms, category: string, currency: string): { filled: Terms; assumed: string[] } {
  const a = ALLOWANCE[familyOf(category)], out: Terms = { ...t }, assumed: string[] = [], m = (n: number) => money(Math.round(n), currency);
  if (!(price > 0)) return { filled: out, assumed };
  if ((t.fee_pct !== undefined || t.fee_fixed !== undefined) && t.fee_vat_pct === undefined) { out.fee_vat_pct = 20; assumed.push("VAT at 20% on our fee"); }
  const buy = price * a.buy / 100, known = (t.delivery ?? 0) + (t.other_buying ?? 0);
  if (t.delivery === undefined && buy > known) { out.other_buying = buy; assumed.push(`${m(buy)} for delivery, checks and other buying costs (${a.buy}% of the price)`); }
  const yearly = price * a.yearly / 100, kept = (t.storage_year ?? 0) + (t.insurance_year ?? 0) + (t.servicing_year ?? 0);
  if ([t.storage_year, t.insurance_year, t.servicing_year].some((v) => v === undefined) && yearly > kept) { out.servicing_year = (t.servicing_year ?? 0) + yearly - kept; assumed.push(`${m(yearly)} a year for storage, insurance and upkeep (${a.yearly}% of the price)`); }
  if (t.selling_pct === undefined && a.sell) { out.selling_pct = a.sell; assumed.push(`${a.sell}% of the sale price to sell it`); }
  return { filled: out, assumed };
}

export function workOut(deal: Deal, terms: Terms, f: Figures): Worked {
  const p = priceOf(deal), currency = p.currency, price = p.amount ?? 0, regulated = groupOf(deal.category) === "security", kind = String(deal.product_details?.price_kind ?? "");
  const { filled, assumed } = prudent(price, terms, deal.category, currency), costs = costsOf(price, terms), full = costsOf(price, filled), range = priceRange(f.comps, currency), rates = growthRates(f.points, f.changes);
  const part = ["raise_target", "minimum_investment"].includes(kind), blocked = regulated ? "This deal may be a regulated investment, and predictions for those should only come from a firm authorised by the Financial Conduct Authority."
    : !price ? "The price isn't known." : part ? "Only a minimum stake or fundraising target is known, not the price of the whole item." : "";
  const hold = blocked ? null : forecast(price, filled, rates, range), strong = !!range && range.used >= 3 && range.confidence !== "Low";
  const whyNoResale = blocked || (p.kind === "estimate" ? "The price is our own estimate from similar sales, so it can't show whether the item is cheap or dear." : strong ? "" : "Fewer than three recent, similar prices agree closely enough to say what it would sell for today.");
  let resale: SaleCase[] | null = null;
  if (!whyNoResale && range) {
    // Low, middle and high are the same sale prices the deal page uses. The first row asks: what if there is no bargain?
    const row = (name: string, sale: number): SaleCase => { const s = tidy(sale), received = tidy(sale * (1 - (full.selling ?? 0) / 100)), spent = tidy(full.buying + full.yearly); return { name, sale: s, received, spent, net: received - spent, annual: (s * (1 - (full.selling ?? 0) / 100)) / (full.buying + full.yearly) - 1 }; };
    resale = [row("Sells for the price paid", price), row("Low", Math.min(range.low, range.mid * 0.9)), row("Middle", range.mid), row("High", range.high)];
  }
  return { price, currency, regulated, costs, filled, full, assumed, range, rates, hold, resale, whyNoResale, gap: range && price ? price / range.mid - 1 : null,
    whyNoHold: hold ? "" : blocked || "Fewer than two reliable price changes, each over at least two years, were found, and a guess would mislead you. A specialist's view can be added in the deal's figures." };
}

export type Strength = "Good" | "Partial" | "Not yet";
/** How well each part of the case is proven. Only papers that have arrived count as proof. */
export function evidenceTable(deal: Deal, w: Worked, f: Figures, held: { no: number }[]): [string, string, Strength][] {
  const has = (n: number) => held.some((h) => h.no === n), r = w.range, tangible = groupOf(deal.category) === "tangible", stated = (g: string) => f.facts.some((k) => k.group === g);
  const usable = w.rates.filter((k) => k.years >= 2).length, paper = (label: string, no: number, got: string, group?: string): [string, string, Strength] => [label, has(no) ? `${got} added to the file` : group && stated(group) ? "Stated by the source, not independently checked" : "Nothing independent yet", has(no) ? "Good" : group && stated(group) ? "Partial" : "Not yet"];
  return [
    ["Price today", !r ? "Too few completed sales found" : `${r.sales} completed ${r.sales === 1 ? "sale" : "sales"}, ${r.recent} in the last two years`, !r ? "Not yet" : r.confidence === "High" ? "Good" : r.confidence === "Medium" ? "Partial" : "Not yet"],
    ["Price history", usable ? `${usable} sourced ${usable === 1 ? "change" : "changes"} over two years or more` : "No reliable figures found", usable >= 3 ? "Good" : usable ? "Partial" : "Not yet"],
    paper("Seller's right to sell", 14, "Ownership papers", "provenance"),
    ...(tangible ? [paper("Genuine", 11, "Certificate", "authenticity"), paper("Condition", 12, "Condition report", "condition"), paper("Not stolen or claimed", 13, "Search result")] : [paper("Condition", 12, "Condition report", "condition")]),
    paper("Independent valuation", 16, "Valuation"),
  ];
}

/** What an admin should know before sending the folder. Shown as warnings on the folder and in document 44. */
export function reviewNotes(deal: Deal, w: Worked, f: Figures, page?: PageAnalysis | null, now = Date.now()): string[] {
  const out: string[] = [], sales = f.comps.filter((c) => c.basis === "sold" || c.basis === "hammer"), newest = Math.max(0, ...sales.map((c) => whenOf(c.date)).filter(Number.isFinite)), m = (n: number) => money(n, w.currency);
  if (sales.length && now - newest > 2 * 31_557_600_000) out.push("The newest completed sale is more than two years old. Look for a recent one before relying on the price.");
  if (w.gap !== null && w.gap < -0.3) out.push(`The price is ${pct(-w.gap, 0)} below the middle of similar prices. Find out why before calling it a bargain.`);
  if (w.gap !== null && w.gap > 0.1) out.push(`The price is ${pct(w.gap, 0)} above the middle of similar prices.`);
  if (w.assumed.length && (w.hold || w.resale)) out.push(`Some costs haven't been entered, so predictions use allowances: ${w.assumed.join("; ")}. Enter the real figures under Figures.`);
  if (!w.regulated && w.price && w.filled.fee_pct === undefined && w.filled.fee_fixed === undefined) out.push("Our fee hasn't been entered, so the total to buy and the predictions leave it out.");
  if (page && w.currency === "GBP" && page.price > 0 && Math.abs(page.price / w.price - 1) > 0.02) out.push(`The deal page analysis used a price of ${m(page.price)}, but the deal now says ${m(w.price)}. Analyse the deal again.`);
  const theirs = page?.options.find((o) => o.key === "resale")?.cases[1]?.annual, ours = w.resale?.find((c) => c.name === "Middle")?.annual;
  if (theirs !== undefined && ours !== undefined && Math.abs(theirs - ours) > 0.05) out.push(`The deal page shows ${pct(theirs)} for a quick resale and the report shows ${pct(ours)}. Document 44 explains the difference.`);
  return out;
}

/** Drops a drafted sentence that says the price is cheap or dear when the sums say otherwise. */
export function claimHolds(text: string, w: Worked): boolean {
  const cheap = /\b(below|under|cheaper than|less than|discount to)\b[^.]{0,40}\b(market|sales?|comparables?|similar|average|range|value)\b/i, dear = /\b(above|over|dearer than|more than|premium to)\b[^.]{0,40}\b(market|recent sales?|comparable sales?|similar sales?|average|range)\b/i;
  if (!/\b(price|priced|offered|asking|costs?)\b/i.test(text)) return true;
  if (cheap.test(text)) return w.gap !== null && w.gap < 0;
  if (dear.test(text)) return w.gap !== null && w.gap > 0;
  return true;
}

/** The last look at each finished document: broken text, blanks where a figure should be, or a seller's detail in a client paper. */
export function faultsIn(name: string, words: string[], audience: string, hidden: string[]): string[] {
  const all = words.join("\n"), out: string[] = [];
  const broken = all.match(/\b(undefined|NaN|null|Infinity)\b|Invalid Date|\[object /);
  if (broken) out.push(`${name} contains a broken value (${broken[0]}).`);
  if (audience === "open" || audience === "client") { const leak = hidden.find((h) => h.length > 3 && all.toLowerCase().includes(h.toLowerCase())); if (leak) out.push(`${name} names the seller or listing. Don't send it until that is fixed.`); }
  return out;
}
export { breakEven };
