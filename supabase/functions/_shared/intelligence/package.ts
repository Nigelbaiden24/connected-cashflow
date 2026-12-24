// Turns an approved opportunity into a document, from its saved record only. No AI: what the administrator approved is what is
// written, and anything that wasn't established is listed as such.
import { money, NOTICE, type Block, type DealDoc } from "../dealPackage/content.ts";
import { TIER_WORD, type Tier } from "./score.ts";

/** What a reader would expect to see for each type. Missing ones are named, never filled in. */
export const EXPECTED: Record<string, string[]> = {
  stock: ["Sector", "Competitive position", "Peers"], crypto: ["Network", "Token economics", "Unlocks", "Narrative stage"],
  tangible: ["Edition", "Condition", "Grade", "Authentication", "Seller", "Provenance", "Number made", "Demand", "Counterfeit risk", "Exit route", "Time to sell"],
};
const KIND = { fact: "Fact", inference: "Inference", speculation: "Speculation" } as Record<string, string>, RANK = ["", "Primary", "Established", "Industry", "Social"];
const day = (v: unknown) => new Date(String(v)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
const even = (n: number) => Array.from({ length: n }, () => 100 / n);

export function opportunityDoc(c: any): DealDoc {
  const r = c.research ?? {}, b: Block[] = [], h = (text: string) => b.push({ t: "h", text }), p = (text?: string | null) => { if (text) b.push({ t: "p", text }); }, ul = (items?: string[]) => { if (items?.length) b.push({ t: "ul", items }); }, table = (head: string[], rows: string[][], widths = even(head.length)) => { if (rows.length) b.push({ t: "table", head, rows, widths }); };
  const cur = c.price_currency ?? "GBP", price = c.price ? money(Number(c.price), cur) : "Not recorded", details = (r.details ?? []) as { label: string; value: string }[], y = r.year, t = r.trade, gbp = (n: number) => money(n, "GBP");
  h("The opportunity"); p(r.thesis); h("Why it may be mispriced"); p(r.why_mispriced); h("Why now"); p(r.why_now || "No convincing reason was established.");
  if (r.market_context || r.conditions) { h("Market context"); p(r.market_context); if (r.conditions) table(["Conditions", `Reading on ${day(r.conditions_at ?? c.created_at)}`], Object.entries(r.conditions as Record<string, { reading: string }>).map(([k, v]) => [k.charAt(0).toUpperCase() + k.slice(1), v.reading]), [40, 60]); }
  if (r.underlying_value) { h("Underlying value"); p(r.underlying_value); }
  const f = r.facts ?? {}, v = f.valued, rows: string[][] = [];
  const add = (label: string, x: unknown, after = "") => { if (x !== null && x !== undefined && x !== "") rows.push([label, `${x}${after}`]); };
  if (c.asset_type === "stock") { add("Exchange", f.exchange); add("Market value", v?.market_value); add("Price to earnings", v?.multiples?.price_to_earnings); add("Enterprise value to EBITDA", v?.multiples?.enterprise_value_to_ebitda); add("Price to sales", v?.multiples?.price_to_sales); add("Free cash flow yield", v?.multiples?.free_cash_flow_yield_pct, "%"); add("Revenue growth a year", v?.health?.revenue_growth_a_year_pct, "%"); add("Operating margin", v?.health?.operating_margin_pct, "%"); add("Net debt to EBITDA", v?.health?.net_debt_to_ebitda); add("Return on equity", v?.health?.return_on_equity_pct, "%"); add("Profit growth the price assumes", v?.growth_the_price_assumes_a_year_pct, "% a year"); add("One-year return to date", f.one_year_pct, "%"); add("Biggest fall in five years", f.biggest_fall_pct, "%"); add("Traded a day", r.traded === null || r.traded === undefined ? null : `about £${r.traded}m`); }
  if (c.asset_type === "crypto") { add("Market value", f.size_gbp_m, "m pounds"); add("Fully diluted value", f.full_size_gbp_m, "m pounds"); add("Supply already released", f.supply_released_pct, "%"); add("Traded a day, share of size", f.traded_daily_pct, "%"); add("Fees a year", f.fees_gbp_m_a_year, "m pounds"); add("Revenue kept a year", f.revenue_kept_gbp_m_a_year, "m pounds"); add("Below its peak", f.below_peak_pct, "%"); }
  for (const d of details) rows.push([d.label, d.value]);
  if (rows.length) { h("Key facts"); table(["", "As recorded"], rows, [38, 62]); }
  const have = details.map((d) => d.label.toLowerCase()), lacking = (EXPECTED[c.asset_type] ?? []).filter((x) => !have.some((l) => l.includes(x.toLowerCase().split(" ")[0]!)));
  if (lacking.length) p(`Not established: ${lacking.join(", ").toLowerCase()}.`);
  if (t) {
    h("Buying and reselling"); table(["Cost", "Pounds"], [...(t.costs as [string, number][]).map(([k, n]) => [k, gbp(n)]), ["Total to own it", gbp(t.landed)]], [65, 35]);
    table(["Case", "Sale price", "Profit after costs", "Return"], [["Conservative", gbp(Math.min(t.range.low, t.range.mid * 0.9)), gbp(t.net.low), `${t.net_pct.low}%`], ["Realistic", gbp(t.range.mid), gbp(t.net.mid), `${t.net_pct.mid}%`], ["Optimistic", gbp(t.range.high), gbp(t.net.high), `${t.net_pct.high}%`]]);
    p(`Breaks even at ${gbp(t.break_even_sale)}.${t.highest_price ? ` The highest price that still reaches ${t.target}% a year in the realistic case is ${gbp(t.highest_price)}.` : ""} Time to sell assumed: ${t.months} months.`); if (t.assumed?.length) p(`Allowances used because the cost wasn't known: ${t.assumed.join("; ")}.`);
    h("Comparable sales"); table(["Item", "Price", "Date", "Type"], (t.comps as any[]).slice(0, 15).map((x) => [x.item, `${gbp(x.price_gbp)} (${x.was})`, x.date || "Not given", x.basis === "asking" ? "Asking price" : x.basis === "dealer" ? "Dealer price" : "Completed sale"]), [46, 24, 14, 16]);
  }
  if (y) {
    h("Twelve-month cases"); table(["Case", "Estimated change", "Likelihood", "What it assumes"], (["bull", "base", "bear"] as const).map((k) => [k.charAt(0).toUpperCase() + k.slice(1), y[k], `${y.probabilities[k]}%`, y.why?.[k] ?? ""]), [12, 20, 14, 54]);
    p(`Weighted by likelihood, the cases imply about ${y.expected}. ${(y.basis ?? []).join(" ")} ${(y.notes ?? []).join(" ")}`.trim());
  }
  h("Catalysts"); if (r.catalysts?.length) table(["What could move the price", "Months from the research date", "Source"], r.catalysts.map((x: any) => [x.what, x.window.replace("-", " to "), x.confirmed ? "Page read" : "Not confirmed"]), [60, 22, 18]); else p("None was established.");
  if (r.second_order) { h("Knock-on effects"); p(r.second_order); }
  h("What could make us wrong?"); p(r.challenge?.strongest_case_against); p(r.challenge?.other_explanation); ul(r.challenge?.hidden_risks);
  h("What would change our view?"); ul(r.challenge?.would_change_our_view); h("What would prove it wrong"); ul(r.invalidation); if (r.invalidation_price) p(`A price of ${money(Number(r.invalidation_price), cur)} or less.`);
  if (r.compared_with?.length) { h("Compared with"); table(["Alternative", "Why it looked weaker"], r.compared_with.map((x: any) => [x.name, x.why_weaker]), [32, 68]); }
  if (r.limits?.length) { h("What held it back"); ul(r.limits); }
  if (r.monitor?.length) { h("What to watch"); ul(r.monitor); }
  h("Evidence"); table(["Claim", "Type", "For or against", "Source", "Date"], (r.evidence ?? []).map((e: any, i: number) => [e.claim, KIND[e.kind] ?? "", e.supports === "against" ? "Against" : "For", e.source_url ? `${RANK[e.source_rank] ?? ""} [${i + 1}]` : "Our reading", e.data_date || e.published || "Not given"]), [48, 12, 12, 15, 13]);
  if (r.conflicts?.length) { p("Where sources disagree:"); ul(r.conflicts); }
  const urls = (r.evidence ?? []).map((e: any, i: number) => [String(i + 1), e.source_url]).filter(([, u]: string[]) => u); if (r.critical_source_url) urls.push(["Against", r.critical_source_url]);
  if (urls.length) { h("Sources"); table(["", "Address"], urls, [12, 88]); }
  b.push({ t: "note", title: "Important information", text: `${NOTICE} Figures are estimates made on ${day(c.created_at)} and may be out of date.${c.asset_type === "tangible" ? "" : " Shares and cryptoassets: this document must not be sent to the public or to clients unless an FCA-authorised firm has approved it or an exemption applies."}` });
  const risk = (r.scores?.downside_risk ?? 80) >= 70 ? "High" : (r.scores?.downside_risk ?? 80) >= 45 ? "Medium to high" : "Medium";
  return { kicker: "Opportunity research", title: String(c.name), subtitle: [c.code !== c.name ? c.code : "", c.market].filter(Boolean).join(", ") || undefined, date: day(c.created_at), facts: [["Price when researched", price], ["Tier", `${c.tier}, ${TIER_WORD[c.tier as Tier].toLowerCase()}`], ["Overall score", `${c.score} out of 100`], ["Confidence in the evidence", c.confidence], ["Risk", risk], ["Reassess within", `${c.horizon_months} months`]], blocks: b, footer: "Research only, not financial advice." };
}
