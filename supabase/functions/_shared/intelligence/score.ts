// The judgement behind an opportunity: evidence audit, 12-month cases, buy-and-resell sums, scores, tiers and track record.
// Pure code. The AI researches and proposes; the caps, critical failures and tier are decided here, so one high score
// can't carry a weak case and "nothing good enough" is a normal answer.
import { numbersIn } from "../dealPackage/content.ts";
import { ALLOWANCE, type Family } from "../strategy/engine.ts";
import { tierOf } from "../researchStandard.ts";

export type AssetKind = "stock" | "crypto" | "tangible";
export type Tier = "A" | "B" | "C" | "D";
export const TIER_WORD: Record<Tier, string> = { A: "High conviction", B: "Attractive, watch", C: "Speculative", D: "Rejected" };
export const CORE = ["fundamental_quality", "valuation", "catalyst", "market_timing", "risk_reward", "evidence", "liquidity", "structural_advantage", "market_inefficiency", "plausibility", "downside_risk", "conviction"] as const;
export const PHYSICAL = ["authenticity", "provenance", "resale_liquidity", "cost_efficiency", "scarcity", "demand"] as const;
export type Dimension = (typeof CORE)[number] | (typeof PHYSICAL)[number];
export type Scores = Partial<Record<Dimension, number>>;

const DAY = 86_400_000, r1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(n)));
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** Estimates are shown as a band of five points or more, never as a single exact figure. */
export function band(pct: number): string {
  const lo = Math.floor(pct / 5) * 5, hi = lo + 5;
  return `${lo}% to ${hi}%`;
}

// ───────── Evidence ─────────
export type ClaimKind = "fact" | "inference" | "speculation";
export interface Claim { claim: string; kind: ClaimKind; source_url: string; published?: string; data_date?: string; supports: "for" | "against" }
export interface CheckedClaim extends Claim { verified: boolean; source_rank: 1 | 2 | 3 | 4; age_days: number | null; fresh: boolean; note?: string }
export interface EvidenceStats { facts: number; hosts: number; primary: number; fresh: number; against: number; demoted: number; speculative: number }
/** Recognised salerooms and sold-price records: good second-tier evidence for physical items. */
const SALEROOM = /(^|\.)(sothebys\.com|christies\.com|bonhams\.com|phillips\.com|ha\.com|rmsothebys\.com|goodingco\.com|spink\.com|noonans\.co\.uk|antiquorum\.swiss|goldin\.co|pwccmarketplace\.com|psacard\.com|pcgs\.com|ngccoin\.com|liv-ex\.com|whiskyauctioneer\.com|classic\.com|the-saleroom\.com|liveauctioneers\.com|chrono24\.[a-z.]+|ebay\.[a-z.]+|stockx\.com|pricecharting\.com)$/i;
const DATA = /(^|\.)(finance\.yahoo\.com|coingecko\.com|defillama\.com)$/i;
const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
export function rankOf(url: string): 1 | 2 | 3 | 4 {
  const t = tierOf(url), h = hostOf(url);
  return t === 3 && (SALEROOM.test(h) || DATA.test(h)) ? 2 : t;
}
/** How old evidence may be before it stops counting as current. */
export const FRESH_DAYS: Record<AssetKind, number> = { crypto: 45, stock: 200, tangible: 730 };
/** Every figure in a claim must be on the page it cites. Years and very small counts are ignored. */
export function figuresOnPage(claim: string, page: string): boolean {
  const have = numbersIn(page);
  return [...claim.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, ""))).filter((n) => n > 10 && !(Number.isInteger(n) && n >= 1900 && n <= 2100) || !Number.isInteger(n)).every((n) => have.has(String(n)));
}
/** A fact counts only if its page was opened and carries its figures. Otherwise it is marked down to an inference. */
export function auditEvidence(claims: Claim[], pageText: (url: string) => string | null, kind: AssetKind, now = Date.now()): { claims: CheckedClaim[]; stats: EvidenceStats } {
  const out = claims.map((c): CheckedClaim => {
    const text = c.source_url ? pageText(c.source_url) : null, when = Date.parse(c.data_date || c.published || ""), age = Number.isFinite(when) && when <= now + DAY ? Math.max(0, Math.round((now - when) / DAY)) : null;
    const base = { ...c, source_rank: rankOf(c.source_url), age_days: age, fresh: age !== null && age <= FRESH_DAYS[kind] };
    if (c.kind !== "fact") return { ...base, verified: false };
    if (!text) return { ...base, kind: "inference", verified: false, note: "Marked down: its page wasn't opened." };
    if (!figuresOnPage(c.claim, text)) return { ...base, kind: "inference", verified: false, note: "Marked down: a figure in it isn't on the page." };
    if (base.source_rank === 4) return { ...base, kind: "inference", verified: false, note: "Marked down: social media and forums can suggest a lead, not prove it." };
    return { ...base, verified: true };
  });
  const facts = out.filter((c) => c.verified);
  return { claims: out, stats: { facts: facts.length, hosts: new Set(facts.map((c) => hostOf(c.source_url))).size, primary: facts.filter((c) => c.source_rank === 1).length, fresh: facts.filter((c) => c.fresh).length, against: out.filter((c) => c.supports === "against").length, demoted: out.filter((c) => c.note).length, speculative: out.filter((c) => c.kind === "speculation").length } };
}
/** The most the evidence score can be. */
export function evidenceCap(s: EvidenceStats, x: { criticalRead: boolean; conflicts: number }): number {
  return clamp(15 + Math.min(5, s.facts) * 8 + (s.hosts >= 3 ? 12 : s.hosts === 2 ? 7 : 0) + (s.primary ? 12 : 0) + (s.fresh >= 2 ? 8 : 0) + (x.criticalRead ? 13 : 0) - Math.min(3, x.conflicts) * 5);
}

// ───────── Twelve months ─────────
export interface YearCase { growth_pct: number; rating_change_pct: number; probability_pct: number; why?: string }
export interface YearResult {
  bear: string; base: string; bull: string; expected: string; reward_to_risk: number | null; numbers: { bear: number; base: number; bull: number; expected: number };
  probabilities: { bear: number; base: number; bull: number }; basis: string[]; notes: string[];
}
/** Bear, base and bull over about a year: growth in what the asset earns, change in the multiple paid for it, income and dilution. */
export function yearCases(kind: "stock" | "crypto", c: { bear: YearCase; base: YearCase; bull: YearCase }, x: { swing_pct?: number | null; size_gbp_m?: number | null; income_pct?: number; dilution_pct?: number }): YearResult {
  const all = [c.bear, c.base, c.bull], p = all.map((k) => Number(k?.probability_pct));
  if (all.some((k) => !isNum(k?.growth_pct) || !isNum(k?.rating_change_pct)) || p.some((n) => !(n > 0))) throw new Error("Each case needs growth, a change in rating and a probability above zero.");
  if (Math.abs(p[0]! + p[1]! + p[2]! - 100) > 1) throw new Error("The three probabilities must add up to 100.");
  if (p[2]! > 35) throw new Error("The bull case can't be given more than 35%. If it is that likely, it is the base case.");
  if (p[0]! < 20) throw new Error("The bear case needs at least 20%. Bad years are common.");
  const income = Math.max(0, Math.min(15, x.income_pct ?? 0)), dilution = Math.max(-5, Math.min(100, x.dilution_pct ?? 0)) / 100;
  const [bear, base, bull] = all.map((k) => r1(((1 + Math.max(-95, k.growth_pct) / 100) * (1 + Math.max(-95, k.rating_change_pct) / 100) / (1 + dilution) - 1) * 100 + income)) as [number, number, number];
  if (!(bear < base && base < bull)) throw new Error("The bear case must come out below the base case, and the base case below the bull case.");
  // An ordinary bad year is roughly one yearly swing. A bear case milder than that isn't a bear case.
  const floor = kind === "crypto" ? Math.max(35, Math.min(80, (x.swing_pct ?? 0) * 0.8), (x.size_gbp_m ?? 1e6) < 1000 ? 50 : 0) : Math.max(12, Math.min(70, (x.swing_pct ?? 25) * 0.8));
  if (bear > -floor) throw new Error(`The bear case comes out at ${Math.round(bear)}%. For this asset a bad year is a fall of ${Math.round(floor)}% or more, so make it harsher.`);
  const expected = r1((bear * p[0]! + base * p[1]! + bull * p[2]!) / 100), up = [bear, base, bull].reduce((n, v, i) => n + Math.max(0, v) * p[i]!, 0), down = [bear, base, bull].reduce((n, v, i) => n + Math.max(0, -v) * p[i]!, 0), notes: string[] = [];
  if (c.base.rating_change_pct > 20) notes.push("The base case relies on a much higher rating, not only on growth.");
  if (base > (kind === "crypto" ? 80 : 40)) notes.push("The base case is unusually high for one year. Treat it with care.");
  if (expected <= 0) notes.push("Weighted by likelihood, the expected result is a loss.");
  return { bear: band(bear), base: band(base), bull: band(bull), expected: band(expected), reward_to_risk: down > 0 ? r1(up / down) : null, numbers: { bear, base, bull, expected }, probabilities: { bear: p[0]!, base: p[1]!, bull: p[2]! },
    basis: [`Each case is growth multiplied by the change in rating${dilution ? `, less ${r1(dilution * 100)}% new supply` : ""}${income ? `, plus ${r1(income)}% income` : ""}. Before dealing costs, tax and currency moves.`, "The probabilities are judgements, not measurements."], notes };
}

// ───────── Buying and reselling a physical item ─────────
export interface TradeCosts { buyer_premium_pct?: number; import_vat_pct?: number; duty_pct?: number; shipping?: number; insurance?: number; authentication?: number; refurbishment?: number; storage?: number; other?: number; selling_pct?: number }
export interface TradeInput { price: number; auction: boolean; cross_border: boolean; foreign_currency: boolean; family: Family; months: number; sale: { low: number; mid: number; high: number }; costs: TradeCosts }
export interface TradeResult { landed: number; gross_spread: number; net: { low: number; mid: number; high: number }; net_pct: { low: number; mid: number; high: number }; expected_pct: number; reward_to_risk: number | null; cost_share_pct: number; break_even_sale: number; highest_price: number | null; costs: [string, number][]; assumed: string[] }
/** Everything in one currency. A cost that isn't given gets a prudent allowance, named in the result. */
export function tradeSums(x: TradeInput, target_pct = 7): TradeResult {
  const c = x.costs, a = ALLOWANCE[x.family], assumed: string[] = [], n = (v: unknown, lo = 0, hi = 1e9) => (isNum(v) && v >= lo && v <= hi ? v : null);
  const or = (v: number | null, fallback: number, what: string) => { if (v !== null) return v; if (fallback) assumed.push(what); return fallback; };
  const premium = or(n(c.buyer_premium_pct, 0, 40), x.auction ? 30 : 0, "Buyer's premium of 30%, including its VAT"), vat = or(n(c.import_vat_pct, 0, 30), x.cross_border ? 20 : 0, "Import VAT of 20%. Some collectables qualify for a lower rate: check"), duty = or(n(c.duty_pct, 0, 50), x.cross_border ? 4 : 0, "Import duty of 4%");
  const selling = or(n(c.selling_pct, 0, 60), a.sell, `Selling costs of ${a.sell}%`), fx = x.foreign_currency ? 1.5 : 0, years = Math.max(1, x.months) / 12;
  const flat = (k: keyof TradeCosts, share: number, what: string) => or(n(c[k]), Math.round(x.price * share) / 100, `${what} of ${share}% of the price`);
  const shipping = flat("shipping", x.cross_border ? 2 : 1, "Shipping"), insurance = flat("insurance", r1(1 * years), "Insurance"), authentication = flat("authentication", 1.5, "Authentication"), storage = flat("storage", r1(0.5 * years), "Storage"), work = n(c.refurbishment) ?? 0, other = n(c.other) ?? 0;
  if (fx) assumed.push("Currency costs of 1.5%");
  const share = (1 + premium / 100) * (1 + duty / 100) * (1 + vat / 100) * (1 + fx / 100), extra = shipping * (1 + duty / 100) * (1 + vat / 100) + insurance + authentication + storage + work + other;
  const landed = x.price * share + extra, keep = 1 - selling / 100, low = Math.min(x.sale.low, x.sale.mid * 0.9), net = (sale: number) => Math.round(sale * keep - landed), pc = (v: number) => r1((v / landed) * 100);
  const nets = { low: net(low), mid: net(x.sale.mid), high: net(x.sale.high) }, pcts = { low: pc(nets.low), mid: pc(nets.mid), high: pc(nets.high) };
  const weights = [0.3, 0.5, 0.2], vals = [pcts.low, pcts.mid, pcts.high], up = vals.reduce((s, v, i) => s + Math.max(0, v) * weights[i]!, 0), down = vals.reduce((s, v, i) => s + Math.max(0, -v) * weights[i]!, 0);
  const most = ((x.sale.mid * keep) / (1 + (target_pct / 100) * years) - extra) / share, bought = landed - x.price, sold = x.sale.mid * (selling / 100);
  return { landed: Math.round(landed), gross_spread: Math.round(x.sale.mid - x.price), net: nets, net_pct: pcts, expected_pct: r1(vals.reduce((s, v, i) => s + v * weights[i]!, 0)), reward_to_risk: down > 0 ? r1(up / down) : null, cost_share_pct: r1(((bought + sold) / x.sale.mid) * 100), break_even_sale: Math.ceil(landed / keep), highest_price: most > 0 ? Math.floor(most) : null,
    costs: ([["Price", x.price], ["Buyer's premium", x.price * premium / 100], ["Import duty and VAT, and currency", x.price * (share - 1 - premium / 100) + shipping * ((1 + duty / 100) * (1 + vat / 100) - 1)], ["Shipping", shipping], ["Insurance", insurance], ["Authentication", authentication], ["Storage", storage], ["Work", work], ["Other", other], ["Selling costs at the middle price", sold]] as [string, number][]).map(([k, v]) => [k, Math.round(v)] as [string, number]).filter(([, v]) => v !== 0), assumed };
}

// ───────── Score and tier ─────────
export const WINDOWS = ["0-3", "3-6", "6-12", "12-18"] as const;
export interface Facts {
  kind: AssetKind; proposed: Scores; stats: EvidenceStats; critical_read: boolean; conflicts: number;
  /** Catalysts inside 18 months whose page was opened, and all of those given. */
  sourced_catalysts: number; catalysts: number; why_now: boolean; regime_read: boolean; valued: boolean; compared: number; invalidation: number; challenge: boolean;
  expected_pct: number | null; bear_pct: number | null; reward_to_risk: number | null; target_pct: number;
  /** Money traded a day in £m for shares, share of size traded a day for coins, completed sales in two years for physical items. */
  traded: number | null;
  /** Physical items: whether a confirmed fact supports these, and the share of the sale price lost to costs. */
  authenticity_backed?: boolean; scarcity_backed?: boolean; cost_share_pct?: number | null;
}
export interface Judged { scores: Record<string, number>; score: number; tier: Tier; confidence: "High" | "Medium" | "Low"; failures: string[]; limits: string[]; capped: string[]; checks: { check: string; ok: boolean }[] }
/** How easily it could be sold, from trading data rather than opinion. */
export function liquidityScore(kind: AssetKind, traded: number | null): number | null {
  if (traded === null) return null;
  const steps: [number, number][] = kind === "stock" ? [[50, 95], [10, 85], [2, 70], [0.5, 50], [0.1, 30]] : kind === "crypto" ? [[10, 90], [4, 78], [1.5, 60], [0.5, 40]] : [[20, 85], [10, 72], [5, 58], [3, 42]];
  return steps.find(([min]) => traded >= min)?.[1] ?? 15;
}
const riskReward = (e: number, ratio: number | null) => clamp(35 + e * 1.2 + (Math.min(5, ratio ?? 5) - 1) * 14);
const WEIGHT: Record<string, number> = { evidence: 18, risk_reward: 17, catalyst: 14, valuation: 13, plausibility: 9, liquidity: 9, safety: 8, fundamental_quality: 6, market_inefficiency: 3, market_timing: 3 };
const WEIGHT_PHYSICAL: Record<string, number> = { authenticity: 25, resale_liquidity: 20, demand: 20, cost_efficiency: 15, provenance: 10, scarcity: 10 };
const mean = (s: Record<string, number>, w: Record<string, number>) => { const k = Object.keys(w); return k.reduce((n, d) => n + (s[d] ?? 0) * w[d]!, 0) / k.reduce((n, d) => n + w[d]!, 0); };

export function judge(f: Facts): Judged {
  const physical = f.kind === "tangible", s: Record<string, number> = {}, capped: string[] = [], failures: string[] = [], limits: string[] = [];
  for (const d of [...CORE, ...(physical ? PHYSICAL : [])]) s[d] = isNum(f.proposed[d]) ? clamp(f.proposed[d]!) : d === "downside_risk" ? 80 : 30; // an unscored part gets no benefit of the doubt
  const cap = (d: string, max: number, why: string) => { if (s[d]! > max) { s[d] = max; capped.push(`${d.replace(/_/g, " ")} held to ${max}: ${why}`); } };

  cap("evidence", evidenceCap(f.stats, { criticalRead: f.critical_read, conflicts: f.conflicts }), `${f.stats.facts} confirmed facts from ${f.stats.hosts} ${f.stats.hosts === 1 ? "site" : "sites"}`);
  if (!f.valued) cap("valuation", 40, physical ? "no sums from confirmed sales" : "it hasn't been valued from published figures");
  if (!f.sourced_catalysts) cap("catalyst", 35, "no catalyst inside 18 months has a page behind it");
  if (!f.why_now) cap("market_timing", 30, "no clear reason why now");
  if (!f.regime_read) cap("market_timing", 50, "market conditions weren't read");
  if (!f.catalysts) cap("plausibility", 40, "nothing named that would move the price within 18 months");
  s.risk_reward = f.expected_pct === null ? 0 : riskReward(f.expected_pct, f.reward_to_risk);
  if (f.bear_pct !== null) s.downside_risk = Math.max(s.downside_risk!, clamp(-f.bear_pct * 1.3));
  const liquid = liquidityScore(f.kind, f.traded);
  if (liquid === null) cap("liquidity", 40, "trading wasn't measured"); else s.liquidity = Math.min(liquid, s.liquidity! + 25);
  if (!physical && !f.valued) cap("fundamental_quality", 50, "its figures weren't confirmed");
  if (physical) {
    if (!f.authenticity_backed) cap("authenticity", 50, "no confirmed fact supports it");
    if (!f.scarcity_backed) cap("scarcity", 50, "no confirmed fact on how many exist");
    s.cost_efficiency = typeof f.cost_share_pct === "number" ? clamp(100 - f.cost_share_pct * 2) : 30;
  }
  if (physical) cap("resale_liquidity", liquid ?? 35, liquid === null ? "completed sales weren't counted" : `${f.traded} completed sales confirmed`);
  s.safety = 100 - s.downside_risk!;
  const core = mean(s, WEIGHT); let score = physical ? core * 0.6 + mean(s, WEIGHT_PHYSICAL) * 0.4 : core;
  cap("conviction", clamp(Math.min(s.evidence! + 10, score + 10)), "conviction can't run ahead of the evidence");

  // Critical failures: no other strength makes up for these.
  if (f.expected_pct === null) failures.push("No return for the next year could be worked out."); else if (f.expected_pct <= 0) failures.push("Weighted by likelihood, it loses money after costs.");
  if (f.stats.facts < 2) failures.push("Fewer than two facts could be confirmed on the pages cited.");
  if (physical && s.authenticity! < 40) failures.push("Its authenticity can't be established.");
  if (s.liquidity! < 20) failures.push("It could be too hard to sell.");
  // Limits: it can still be watched, but not put forward as high conviction.
  const mostly = f.stats.speculative > f.stats.facts, speculative = mostly || s.liquidity! < 35 || s.evidence! < 50 || (physical && s.authenticity! < 55) || (f.reward_to_risk ?? 9) < 1.2;
  if (mostly) limits.push("It rests more on speculation than on confirmed facts.");
  if (s.liquidity! < 50) limits.push("Selling it could be slow.");
  if (physical && s.authenticity! < 75) limits.push("Its authenticity isn't confirmed well enough.");
  if (!f.valued) limits.push(physical ? "Its buying and selling costs haven't been worked out from confirmed sales." : "It hasn't been valued from its own published figures.");
  if (f.stats.facts < 4 || f.stats.hosts < 2) limits.push("It needs at least four confirmed facts from two or more websites.");
  if (!f.stats.fresh) limits.push("None of the confirmed facts carries a recent date.");
  if (!f.critical_read) limits.push("No independent page arguing against it was read.");
  if (!f.challenge) limits.push("The case against it wasn't worked through.");
  if (!f.why_now) limits.push("There is no convincing reason why now.");
  if (!f.sourced_catalysts) limits.push("No catalyst inside 18 months has a page behind it.");
  if (!f.regime_read) limits.push("Market conditions weren't read first.");
  if (f.compared < 2) limits.push("It wasn't compared with at least two alternatives.");
  if (f.invalidation < 2) limits.push("It doesn't say clearly what would prove it wrong.");
  if (f.expected_pct !== null && f.expected_pct > 0 && f.expected_pct < f.target_pct) limits.push(`The expected result is below your ${f.target_pct}% target.`);
  if ((f.reward_to_risk ?? 9) < 1.5) limits.push("The likely gain doesn't clearly outweigh the likely loss.");
  if (f.conflicts) limits.push("Sources disagree on something important.");
  if (!f.why_now || !f.sourced_catalysts) score = Math.min(score, 58);
  if (failures.length) score = Math.min(score, 40);
  score = clamp(score);
  const tier: Tier = failures.length || score < 45 ? "D" : speculative || score < 58 ? "C" : limits.length || score < 72 ? "B" : "A";
  if (tier === "D" && !failures.length) failures.push(`Its overall score of ${score} is below the minimum of 45.`);
  const confidence = s.evidence! >= 78 && f.stats.facts >= 4 && f.stats.hosts >= 2 && !f.conflicts ? "High" : s.evidence! >= 58 ? "Medium" : "Low";
  const checks: [string, boolean][] = [["Facts confirmed on the pages cited", f.stats.facts >= 4], ["More than one independent source", f.stats.hosts >= 2], ["A primary source among them", f.stats.primary > 0], ["Information is current", f.stats.fresh > 0], ["No unresolved conflict between sources", !f.conflicts], ["Clear reason why now", f.why_now],
    ["Catalyst inside 18 months, with a source", f.sourced_catalysts > 0], ["Market conditions read first", f.regime_read], ["Priced from evidence", f.valued], ["Gain outweighs loss, weighted by likelihood", (f.expected_pct ?? -1) > 0 && (f.reward_to_risk ?? 9) >= 1.5], ["Can be sold without great difficulty", s.liquidity! >= 50], ["Opposing view read", f.critical_read], ["Own case challenged", f.challenge],
    ["Compared with alternatives", f.compared >= 2], ["Says what would prove it wrong", f.invalidation >= 2], ...(physical ? [["Authenticity well supported", s.authenticity! >= 75] as [string, boolean]] : [])];
  return { scores: s, score, tier, confidence, failures, limits, capped, checks: checks.map(([check, ok]) => ({ check, ok })) };
}

// ───────── Afterwards ─────────
export const FLAGS = ["thesis_strengthened", "thesis_weakened", "thesis_invalidated", "new_catalyst", "new_risk", "no_change"] as const;
export type Flag = (typeof FLAGS)[number];
export interface Watched { asset_type: AssetKind; price: number | null; created_at: string; bear_pct: number | null; base_pct: number | null; invalidation_price: number | null; horizon_months: number }
/** What a price alone can say about a thesis. Anything more needs the agent to read. */
export function priceFlag(w: Watched, price: number, now = Date.now()): { flag: Flag; note: string } {
  const change = w.price ? r1((price / w.price - 1) * 100) : null, said = change === null ? "" : ` It has moved ${change > 0 ? "up" : "down"} ${Math.abs(change)}% since it was recorded.`, months = (now - Date.parse(w.created_at)) / (30.44 * DAY);
  if (w.invalidation_price && price <= w.invalidation_price) return { flag: "thesis_invalidated", note: `The price has reached the level that was set as proof the thesis is wrong.${said}` };
  if (change !== null && w.bear_pct !== null && change <= w.bear_pct) return { flag: "thesis_weakened", note: `The price is at or below the bear case.${said}` };
  if (change !== null && w.base_pct !== null && w.base_pct > 0 && change >= w.base_pct) return { flag: "new_risk", note: `The price has reached the base case, so little of the original upside may be left. Ask for a fresh look.${said}` };
  if (months > w.horizon_months) return { flag: "new_risk", note: `The time set for this thesis has passed. Ask for a fresh look.${said}` };
  return { flag: "no_change", note: `Nothing in the price changes the thesis.${said}` };
}
export interface PastRow { status: string; tier: Tier; asset_type: AssetKind; price: number | null; benchmark_price: number | null; latest_price: number | null; latest_benchmark: number | null; hosts: string[]; last_flag: Flag | null; decision_note: string | null; failures: string[] }
/** How past research turned out, measured from the price recorded on the day. */
export function trackRecord(rows: PastRow[]) {
  const done = rows.flatMap((r) => (r.price && r.latest_price ? [{ ...r, change: (r.latest_price / r.price - 1) * 100, bench: r.benchmark_price && r.latest_benchmark ? (r.latest_benchmark / r.benchmark_price - 1) * 100 : null }] : []));
  const avg = (v: number[]) => (v.length ? r1(v.reduce((a, b) => a + b, 0) / v.length) : null);
  const group = (name: string, g: typeof done) => ({ group: name, measured: g.length, rose_pct: g.length ? Math.round((g.filter((x) => x.change > 0).length / g.length) * 100) : null, average_change_pct: avg(g.map((x) => x.change)), average_against_benchmark_pct: avg(g.filter((x) => x.bench !== null).map((x) => x.change - x.bench!)) });
  const tally = (v: string[]) => Object.entries(v.reduce<Record<string, number>>((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const sites = new Map<string, { used: number; held: number; failed: number }>();
  for (const r of rows) for (const h of new Set(r.hosts)) { const x = sites.get(h) ?? { used: 0, held: 0, failed: 0 }; x.used++; if (r.last_flag === "thesis_strengthened") x.held++; if (r.last_flag === "thesis_invalidated" || r.last_flag === "thesis_weakened") x.failed++; sites.set(h, x); }
  return {
    recorded: rows.length, by_status: Object.fromEntries(tally(rows.map((r) => r.status))),
    results: [...(["A", "B", "C"] as Tier[]).map((t) => group(`Tier ${t}`, done.filter((x) => x.tier === t))), group("Turned down", done.filter((x) => x.tier === "D" || x.status === "rejected"))].filter((g) => g.measured),
    common_failures: tally(rows.flatMap((r) => r.failures)).slice(0, 6).map(([reason, times]) => ({ reason, times })), admin_reasons: rows.filter((r) => r.decision_note).slice(0, 12).map((r) => `${r.status}: ${r.decision_note}`),
    sources: [...sites].filter(([, x]) => x.used >= 3).sort((a, b) => b[1].used - a[1].used).slice(0, 12).map(([site, x]) => ({ site, ...x })),
    caution: done.length < 20 ? `Only ${done.length} can be measured so far, which is too few to draw conclusions from.` : "Past results don't show what future ones will be.",
  };
}
