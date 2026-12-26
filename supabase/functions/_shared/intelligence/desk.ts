// The opportunity desk: a layer over the investment expert that starts from what has changed, tests each idea over 6 to 18
// months, scores it in score.ts and records it for the administrator. It never approves or publishes. Runs only when asked.
import { clean, HYPE, money, numbersIn, publicHttps } from "../dealPackage/content.ts";
import { priceRange, type Basis, type Comp } from "../dealPackage/finance.ts";
import { MARKETS } from "../marketsExpert.ts";
import { familyOf, targetsFrom } from "../strategy/engine.ts";
import type { ExpertSession } from "../investmentExpert.ts";
import { FOCUS, snapshot, toPounds, whatChanged, type Changes, type Move } from "./changes.ts";
import { auditEvidence, CORE, FLAGS, type AssetKind, type Claim, type Flag, judge, type PastRow, PHYSICAL, priceFlag, TIER_WORD, trackRecord, tradeSums, type TradeCosts, WINDOWS, yearCases } from "./score.ts";
import { ceiling, type Case, type Challenge } from "../lab/critic.ts";
import { opportunityDoc } from "./package.ts";

const str = { type: "string" }, num = { type: "number" }, score = { type: "number", minimum: 0, maximum: 100 };
const obj = (properties: Record<string, unknown>, required: string[]) => ({ type: "object", properties, required }), many = (items: unknown, maxItems: number, description?: string) => ({ type: "array", maxItems, items, ...(description ? { description } : {}) });
const fn = (name: string, description: string, properties: Record<string, unknown>, required: string[]) => ({ type: "function", function: { name, description, parameters: { type: "object", properties, required, additionalProperties: false } } });
const KIND = { type: "string", enum: ["stock", "crypto", "tangible"] }, CASE = obj({ growth_pct: { ...num, description: "Change over the year in what the asset earns: profit or sales for a share, fees or use for a coin" }, rating_change_pct: { ...num, description: "Change in the multiple paid for it" }, probability_pct: num, why: str }, ["growth_pct", "rating_change_pct", "probability_pct", "why"]);
const LISTED = ["stock", "crypto"], MISSING = "The opportunity records aren't set up yet: the database update 20261225090000 needs applying in the FlowPulse project. Give the administrator the finding in your answer instead.";
const gone = (m: string) => /relation|does not exist|schema cache/i.test(m);

export const INTEL_TOOLS = [
  fn("what_changed", "Read current market conditions and what has moved: risk appetite, trend, inflation, liquidity and growth, then 20 regions, sectors, themes, currencies, commodities, and crypto (stablecoins, locked value, protocols whose fees are rising or falling). Free. Call it first in any search for opportunities.", { focus: many({ type: "string", enum: FOCUS }, 6, "Leave out for everything") }, []),
  fn("research_record", "FlowPulse's own memory of opportunities. ranking: the best open ones. waiting: for the administrator. watching: approved and watchlist. past: how earlier calls turned out, common failures and which sources held up. rejected: what was turned down and why. one: a full record by id.", { view: { type: "string", enum: ["ranking", "waiting", "watching", "past", "rejected", "one"] }, asset_type: KIND, id: str }, ["view"]),
  fn("year_case", "Twelve-month bear, base and bull cases for a share or coin, with probabilities adding to 100. Returns bands, the likelihood-weighted result and gain against loss. Look the asset up with price_history or crypto_facts first. A bear case that is too mild is refused.", { asset_type: { type: "string", enum: LISTED }, code: { type: "string", description: "As used in price_history, or the CoinGecko id" }, bear: CASE, base: CASE, bull: CASE, new_supply_pct: { ...num, description: "Extra shares or coins expected in the year" } }, ["asset_type", "code", "bear", "base", "bull"]),
  fn("trade_case", "Buying a physical item in one place and reselling it, after every cost: premium, duty, VAT, shipping, insurance, authentication, work, storage, selling and currency. Compares prices across countries in pounds. The buying price and every sale must be on pages you opened, and at least three completed sales are needed. Leave a cost out if unknown and a prudent allowance is used.", {
    item: { type: "string", description: "Exact item: maker, model, reference, year, condition or grade" }, category: str, listing_url: str, price: num, currency: str, auction: { type: "boolean", description: "Sold at auction, so a buyer's premium applies" }, buy_country: str, sell_country: str, months_to_sell: num,
    sales: { ...many(obj({ item: str, price: num, currency: str, date: { type: "string", description: "YYYY, YYYY-MM or YYYY-MM-DD" }, basis: { type: "string", enum: ["sold", "hammer", "dealer", "asking"] }, url: str }, ["item", "price", "currency", "date", "basis", "url"]), 15), minItems: 1 },
    costs: obj(Object.fromEntries(["buyer_premium_pct", "import_vat_pct", "duty_pct", "shipping", "insurance", "authentication", "refurbishment", "storage", "other", "selling_pct"].map((k) => [k, num])), []) }, ["item", "category", "listing_url", "price", "currency", "buy_country", "sell_country", "sales"]),
  fn("submit_opportunity", "Record a researched opportunity for the administrator to review. Your evidence is checked against the pages you opened, your scores are capped by it, and the tier is worked out from the result: A high conviction, B watch, C speculative, D rejected. Nothing is published. Report the tier that comes back.", {
    asset_type: KIND, name: str, code: { type: "string", description: "Share code, CoinGecko id, or the item name given to trade_case" }, category: str, market: { type: "string", description: "Country, exchange or network" }, listing_url: str, deal_id: { type: "string", description: "Its deal id, if save_deal or the queue has it" }, supersedes: { type: "string", description: "Id of the earlier record this replaces, after more research" },
    thesis: str, why_mispriced: str, why_now: { type: "string", description: "What has changed, and why the next year matters. Leave empty if there is no good reason" }, underlying_value: str, market_context: str, second_order: { type: "string", description: "Knock-on effect or link to another market it relies on, if any" }, horizon_months: { type: "number", minimum: 3, maximum: 18 },
    catalysts: many(obj({ what: str, window: { type: "string", enum: WINDOWS, description: "Months from now" }, source_url: str }, ["what", "window"]), 6),
    evidence: many(obj({ claim: str, kind: { type: "string", enum: ["fact", "inference", "speculation"] }, supports: { type: "string", enum: ["for", "against"] }, source_url: str, published: { type: "string", description: "YYYY-MM-DD" }, data_date: { type: "string", description: "Date the figures refer to" } }, ["claim", "kind", "supports"]), 16),
    conflicts: many(str, 4, "Where sources disagree, stated plainly"), critical_source_url: { type: "string", description: "An independent page you opened that argues against it" },
    challenge: obj({ strongest_case_against: str, other_explanation: { type: "string", description: "Why the price may be right" }, hidden_risks: many(str, 6), would_change_our_view: many(str, 5) }, ["strongest_case_against", "other_explanation", "hidden_risks", "would_change_our_view"]),
    invalidation: many(str, 5, "What would prove it wrong"), invalidation_price: { ...num, description: "A price that would prove it wrong: in the share's main currency (pounds, not pence), and in pounds for coins and items" }, compared_with: many(obj({ name: str, why_weaker: str }, ["name", "why_weaker"]), 5), monitor: many(str, 6),
    details: many(obj({ label: str, value: str }, ["label", "value"]), 24, "Facts for the package. Shares: sector, peers, competitive position. Coins: network, token economics, unlocks, narrative stage. Items: edition, condition, grade, authentication, seller, provenance, number made, demand, counterfeit risk, exit route, time to sell"),
    scores: obj(Object.fromEntries([...CORE.filter((d) => d !== "risk_reward"), ...PHYSICAL].map((d) => [d, d === "downside_risk" ? { ...score, description: "Higher means riskier" } : score])), ["fundamental_quality", "valuation", "catalyst", "evidence", "liquidity", "plausibility", "downside_risk", "conviction"]),
  }, ["asset_type", "name", "code", "thesis", "why_mispriced", "why_now", "horizon_months", "catalysts", "evidence", "challenge", "invalidation", "compared_with", "scores"]),
  fn("log_rejection", "Record an idea you looked into and dropped, with the reason, so it isn't researched again without cause. Ten at most per request.", { asset_type: KIND, name: str, code: str, reason: str }, ["asset_type", "name", "reason"]),
  fn("review_thesis", "Record a check on an approved or watchlist opportunity after reading what is new. The original research is never changed. Use the page that shows the change.", { id: str, flag: { type: "string", enum: FLAGS }, note: { type: "string", description: "What changed and what it means for the thesis" }, source_url: str, price: { ...num, description: "Physical items only: the latest completed sale, in the record's currency, on the page given" } }, ["id", "flag", "note"]),
];
export const INTEL_NAMES = new Set(INTEL_TOOLS.map((t) => t.function.name));
/** Shown to the administrator as a Confirm card, or pressed by them on the Opportunities desk. The agent can't do these itself. */
export const INTEL_ACTIONS = [
  fn("decide_opportunity", "Record the administrator's decision on a submitted opportunity: approved (may be packaged), rejected, more_research, or watchlist (followed, not packaged).", { id: str, decision: { type: "string", enum: ["approved", "rejected", "more_research", "watchlist"] }, note: str }, ["id", "decision"]),
  fn("package_opportunity", "Make the PDF and Word package for an approved opportunity from its saved record. No AI is used and nothing is published.", { id: str }, ["id"]),
  fn("check_opportunities", "Check today's price of every approved and watchlist share and coin against its thesis. Free, no AI.", {}, []),
];
export const INTEL_ACTION_NAMES = new Set(INTEL_ACTIONS.map((t) => t.function.name));

export const INTEL_BRIEF = `
THE OPPORTUNITY DESK (for "find opportunities", "what looks mispriced", "scan the world", or any search without a named asset)
You are not paid to produce content. Your job is to find a few cases where the evidence suggests a listed company, cryptoasset or physical item could be worth materially more in about 12 months (6 to 18) than its price and risk imply, and to put only those in front of the administrator. "Nothing good enough was found" is a proper answer. Never fill a quota, and never write top-ten lists.
Start with what has changed, not with what to recommend:
1. what_changed, then research_record with view "past" and "rejected" in the same step. Learn from earlier misses and don't repeat a rejected idea unless something is new.
2. Look for the gap between change and price: turns after a long lag, fees or profits rising while the price hasn't, forced or bored sellers, neglected countries and smaller companies, rules, supply cuts, releases, anniversaries and discontinuations. For each trend ask who benefits, who supplies them, and who supplies the suppliers. Follow links between markets (rates to growth shares to crypto; a game release to its maker to its collectables; luxury demand to watches). A link is a lead until evidence supports it.
3. Long list: market_ideas for shares and coins in several regions, news_scan, sourcing_network and web_research for physical items. Search in the local language where it helps. Drop most quickly and use log_rejection with the reason.
4. Research the best two or three as usual: price_history or crypto_facts, primary sources, value_stock, one independent page arguing against. Physical items: an exact item with a listing, completed sales, how it is authenticated, how many exist, who buys them and how long they take to sell.
5. Work out the year: year_case for shares and coins, trade_case for items. Never do these sums yourself.
6. Try to destroy your own case: is the price right, is this popularity, rarity or momentum rather than value, what is hidden, what would supply or a rival do? Then ask what else in the world is better, and compare it with at least two real alternatives.
7. submit_opportunity. Two at most per request. Report the tier, the limits and what is missing exactly as returned. Don't resubmit with higher scores: only new evidence changes a result.
Rules that decide the result:
- WHY NOW must be a current reason. A good company, a famous name, scarcity or a past rise isn't one. If the thesis depends on something years away it doesn't belong here.
- Mark every claim: fact (on a page you opened, with its figures), inference (your reading) or speculation. Give dates. If sources disagree, say so in conflicts; never pick the one that suits you. Forums and social media only suggest leads.
- An asking price isn't a value. Scarcity counts only with real demand and a market that sells. If authenticity can't be established, it can't be high confidence.
- Give results as bands from the tools and say what they assume. Keep confidence (how good the evidence is) apart from the size of the possible gain. A smaller gain with strong evidence beats a large one with weak evidence.
- Only the administrator approves, by decide_opportunity or on the Opportunities desk. An approved item is packaged by package_opportunity. For a physical item to be sold to a client, use save_deal as well and give its deal id. For an approved share or coin, save_market_pick can then prepare its anonymous draft.
- Asked for more research on a record: open it with view "one", work on what was missing, then submit again with supersedes.
- Asked to check followed opportunities: view "watching", read what is new for each, then review_thesis. Say strengthened, weakened, invalidated, new catalyst or new risk only with a page behind it.
- This is internal research. If a request would send, advertise or tailor an investment to a person, say that it needs legal or compliance review first.`;

export const intelLabel = (name: string, a: any): string | null => ({
  what_changed: "Read market conditions and what has changed", research_record: `Checked our research record: ${String(a?.view ?? "").slice(0, 20)}`, year_case: `Worked out 12-month cases for ${String(a?.code ?? "").slice(0, 40)}`, trade_case: `Worked out buying and reselling ${String(a?.item ?? "an item").slice(0, 70)}`,
  submit_opportunity: `Scored and recorded ${String(a?.name ?? "an opportunity").slice(0, 80)}`, log_rejection: `Dropped ${String(a?.name ?? "an idea").slice(0, 80)}`, review_thesis: "Recorded a thesis check",
} as Record<string, string>)[name] ?? null;

const text = (v: unknown, n: number) => clean(v).slice(0, n), lines = (v: unknown, n: number, max = 400) => (Array.isArray(v) ? v : []).map((x) => text(x, max)).filter((x) => x.length > 2).slice(0, n), uuid = (v: unknown) => /^[0-9a-f-]{36}$/i.test(String(v)), key = (v: unknown) => text(v, 160).toLowerCase();
const indexOf = (symbol: string) => { const end = symbol.includes(".") ? symbol.slice(symbol.lastIndexOf(".")) : ""; return (end && Object.values(MARKETS).find((m) => m.suffix.split(" ").includes(end))?.index) || "^GSPC"; };
const flat = (ms: Move[]) => ms.map((m) => `${m.name}: 1 month ${m.one_month ?? "?"}%, 3 months ${m.three_months ?? "?"}%, year ${m.one_year ?? "?"}%, ${m.below_high}% from high${m.note ? `. ${m.note}` : ""}`);
const COLS = "id,asset_type,name,code,category,market,score,tier,confidence,horizon_months,price,price_currency,benchmark_code,benchmark_price,status,decision_note,deal_id,created_at,research";
const FOLLOWED = ["approved", "watchlist"];

async function latest(sb: any, ids: string[]): Promise<Map<string, any>> {
  const out = new Map<string, any>(); if (!ids.length) return out;
  const { data } = await sb.from("opportunity_reviews").select("opportunity_id,flag,note,price,benchmark_price,created_at").in("opportunity_id", ids).order("created_at", { ascending: false }).limit(1000);
  for (const r of data ?? []) { const x = out.get(r.opportunity_id) ?? {}; out.set(r.opportunity_id, { flag: x.flag ?? r.flag, note: x.note ?? r.note, at: x.at ?? r.created_at, price: x.price ?? r.price, benchmark_price: x.price ? x.benchmark_price : r.benchmark_price }); }
  return out;
}

export class OpportunityDesk {
  private changes: Changes | null = null; private years = new Map<string, any>(); private trades = new Map<string, any>(); private sent = 0; private dropped = 0;
  constructor(private sb: any, private userId: string, private session: ExpertSession, private conversation: string | null, private second?: (c: Case) => Promise<Challenge | null>) {}

  async run(name: string, a: any): Promise<any> {
    switch (name) {
      case "what_changed": return await this.scan(a);
      case "research_record": return await this.record(a);
      case "year_case": return this.year(a);
      case "trade_case": return await this.trade(a);
      case "submit_opportunity": return await this.submit(a);
      case "log_rejection": return await this.drop(a);
      case "review_thesis": return await this.review(a);
    }
    return { error: `Unknown tool ${name}` };
  }

  private async scan(a: any) {
    const out: any = await whatChanged((Array.isArray(a?.focus) ? a.focus : []).filter((f: string) => (FOCUS as readonly string[]).includes(f)));
    if (out.error) return out;
    this.changes = out; this.session.meet(JSON.stringify(out.crypto ?? {}));
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Array.isArray(v) ? flat(v as Move[]) : v]));
  }

  private year(a: any) {
    const kind = a?.asset_type === "crypto" ? "crypto" : "stock", code = key(a?.code), known = this.session.looked_up(kind, code);
    if (!known) return { error: `Look it up with ${kind === "crypto" ? "crypto_facts" : "price_history"} first, using the same code.` };
    try {
      const out = yearCases(kind, { bear: a.bear, base: a.base, bull: a.bull }, { swing_pct: known.facts?.yearly_swing_pct, size_gbp_m: known.facts?.size_gbp_m, income_pct: known.valued?.multiples?.dividend_yield_pct ?? 0, dilution_pct: Number(a?.new_supply_pct) || 0 });
      this.years.set(`${kind}:${code}`, { ...out, why: { bear: text(a.bear?.why, 400), base: text(a.base?.why, 400), bull: text(a.bull?.why, 400) } });
      const { numbers: _n, ...shown } = out; return { ...shown, caution: "Give these as bands and say what they assume. They are estimates and may be wrong." };
    } catch (e) { return { error: (e as Error).message }; }
  }

  private async trade(a: any) {
    const url = publicHttps(a?.listing_url), page = url && this.session.pageText(url), price = Number(a?.price), cur = String(a?.currency ?? "GBP").toUpperCase(), item = text(a?.item, 160);
    if (!item || !url || !page) return { error: "Open the item's listing with read_web_page first and give its address." };
    if (!(price > 0) || !numbersIn(page).has(String(price))) return { error: "That price isn't on the listing. Use it exactly as stated there." };
    const given = (Array.isArray(a?.sales) ? a.sales : []) as any[], currencies = [...new Set([cur, ...given.map((s) => String(s?.currency ?? "").toUpperCase())])].filter((c) => /^[A-Z]{3}$/.test(c)).slice(0, 6), rates = new Map<string, number>();
    for (const [c, r] of await Promise.all(currencies.map(async (c) => [c, await toPounds(c)] as const))) if (r) rates.set(c, r);
    const rate = rates.get(cur); if (!rate) return { error: `No exchange rate for ${cur} was found.` };
    const seen = new Set<string>(), comps = given.flatMap((s): (Comp & { url: string; was: string })[] => {
      const u = publicHttps(s?.url), t = u && this.session.pageText(u), p = Number(s?.price), c = String(s?.currency ?? "").toUpperCase(), r = rates.get(c), k = `${u}|${p}|${s?.date}`;
      if (!u || !t || u === url || !r || !(p > 0) || !numbersIn(t).has(String(p)) || seen.has(k) || !["sold", "hammer", "dealer", "asking"].includes(s?.basis)) return [];
      seen.add(k); return [{ item: text(s.item, 120), price: Math.round(p * r), currency: "GBP", date: String(s.date ?? "").slice(0, 10), basis: s.basis as Basis, source: 0, url: u, was: money(p, c) }];
    });
    const range = priceRange(comps, "GBP"); if (!range || range.sales < 3) return { error: `Only ${range?.sales ?? 0} completed sales could be confirmed on pages you opened. Three are needed. Find more, or say the market is too thin.`, dropped: given.length - comps.length };
    const { data } = await this.sb.from("platform_config").select("value").eq("key", "deal_strategy").maybeSingle().then((r: any) => r, () => ({ data: null }));
    const target = targetsFrom(data?.value?.targets ?? data?.value).average, buy = text(a?.buy_country, 40), sell = text(a?.sell_country, 40), months = Math.max(1, Math.min(18, Number(a?.months_to_sell) || 12)), conv = Object.fromEntries(Object.entries((a?.costs ?? {}) as Record<string, number>).map(([k, v]) => [k, /_pct$/.test(k) ? Number(v) : Number(v) * rate])) as TradeCosts;
    const sums = tradeSums({ price: price * rate, auction: a?.auction === true, cross_border: !!buy && !!sell && buy.toLowerCase() !== sell.toLowerCase(), foreign_currency: cur !== "GBP", family: familyOf(String(a?.category ?? "collectibles")), months, sale: range, costs: conv }, target);
    const out = { item, listing_url: url, asking: money(price, cur), price_gbp: Math.round(price * rate), route: `${buy || "?"} to ${sell || "?"}`, months, sales_confirmed: range.sales, recent_sales: range.recent, range: { low: range.low, mid: range.mid, high: range.high, confidence: range.confidence }, range_notes: range.notes, comps: comps.map(({ item: i, price: p, was, date, basis, url: u }) => ({ item: i, price_gbp: p, was, date, basis, url: u })), ...sums, target };
    this.trades.set(key(item), out);
    return { ...out, comps: undefined, dropped_sales: given.length - comps.length, all_in: "Pounds", caution: "Before tax on any profit. The low case is what you might get in a poor sale. Confirm duty and VAT with a customs adviser." };
  }

  private async submit(a: any): Promise<any> {
    const kind = (["stock", "crypto", "tangible"].includes(a?.asset_type) ? a.asset_type : null) as AssetKind | null, name = text(a?.name, 160), code = text(a?.code, 160); if (!kind || !name || !code) return { error: "Give the asset type, name and code." };
    if (this.sent >= 2) return { error: "Two have been submitted for this request. Quality matters more than number: ask the administrator before doing more." };
    const hype = JSON.stringify([a.thesis, a.why_mispriced, a.why_now, a.underlying_value, a.market_context, a.second_order, a.catalysts, a.evidence]).match(HYPE); if (hype) return { error: `Remove "${hype[0]}". Research can't promise results or give personal advice.` };
    if (a.supersedes && !uuid(a.supersedes)) return { error: "supersedes needs the id of the earlier record." };
    if (!a.supersedes) { const { data: open } = await this.sb.from("opportunity_candidates").select("id,status,created_at").eq("asset_type", kind).ilike("code", code.replace(/[%_\\]/g, "\\$&")).in("status", ["pending_review", "more_research", "approved", "watchlist"]).limit(1); if (open?.length) return { error: `It is already recorded (${open[0].status.replace(/_/g, " ")}). Use review_thesis for news on it, or supersedes for a fresh study.`, id: open[0].id }; }
    const known = kind === "tangible" ? null : this.session.looked_up(kind, key(code)), trade = kind === "tangible" ? this.trades.get(key(code)) ?? this.trades.get(key(name)) : null, year = kind === "tangible" ? null : this.years.get(`${kind}:${key(code)}`);
    const read = (u?: unknown) => { const x = publicHttps(u); return !!x && !!this.session.pageText(x); }, claims = ((Array.isArray(a.evidence) ? a.evidence : []) as any[]).slice(0, 16).map((c): Claim => ({ claim: text(c?.claim, 500), kind: ["fact", "inference", "speculation"].includes(c?.kind) ? c.kind : "inference", supports: c?.supports === "against" ? "against" : "for", source_url: publicHttps(c?.source_url) ?? "", published: text(c?.published, 10), data_date: text(c?.data_date, 10) })).filter((c) => c.claim.length > 8);
    const audit = auditEvidence(claims, (u) => this.session.pageText(u), kind), catalysts = ((Array.isArray(a.catalysts) ? a.catalysts : []) as any[]).filter((c) => (WINDOWS as readonly string[]).includes(c?.window) && text(c?.what, 300)).slice(0, 6).map((c) => ({ what: text(c.what, 300), window: c.window as string, source_url: publicHttps(c.source_url), confirmed: read(c.source_url) }));
    const compared = ((Array.isArray(a.compared_with) ? a.compared_with : []) as any[]).map((c) => ({ name: text(c?.name, 120), why_weaker: text(c?.why_weaker, 300) })).filter((c) => c.name && c.why_weaker.length > 10 && key(c.name) !== key(name)).slice(0, 5), challenge = { strongest_case_against: text(a.challenge?.strongest_case_against, 900), other_explanation: text(a.challenge?.other_explanation, 700), hidden_risks: lines(a.challenge?.hidden_risks, 6), would_change_our_view: lines(a.challenge?.would_change_our_view, 5) };
    const backed = (re: RegExp) => audit.claims.some((c) => c.verified && c.supports === "for" && re.test(c.claim));
    const invalidation = lines(a.invalidation, 5), conflicts = lines(a.conflicts, 4), why_now = text(a.why_now, 900), critical = publicHttps(a.critical_source_url), live = kind === "tangible" ? null : await snapshot(kind, code, indexOf(code));
    const { data: cfg } = await this.sb.from("platform_config").select("value").eq("key", "deal_strategy").maybeSingle().then((r: any) => r, () => ({ data: null })), targets = targetsFrom(cfg?.value?.targets ?? cfg?.value);
    const verdict = judge({ kind, proposed: a.scores ?? {}, stats: audit.stats, critical_read: !!critical && read(critical), conflicts: conflicts.length, sourced_catalysts: catalysts.filter((c) => c.confirmed).length, catalysts: catalysts.length, why_now: why_now.length >= 60, regime_read: !!this.changes, valued: kind === "stock" ? !!known?.valued : kind === "crypto" ? !!known : !!trade,
      compared: compared.length, invalidation: invalidation.length, challenge: challenge.strongest_case_against.length >= 60 && challenge.hidden_risks.length >= 2 && challenge.would_change_our_view.length >= 1, expected_pct: trade ? trade.expected_pct : year?.numbers.expected ?? null, bear_pct: trade ? trade.net_pct.low : year?.numbers.bear ?? null, reward_to_risk: trade ? trade.reward_to_risk : year?.reward_to_risk ?? null, target_pct: kind === "crypto" ? targets.above : targets.average, traded: trade ? trade.sales_confirmed : live?.traded ?? null,
      authenticity_backed: backed(/authentic|certificat|graded|grading|serial|provenance|papers|hallmark|archive|matching numbers|hologram/i), scarcity_backed: backed(/produced|production|made|edition|population|survive|surviving|limited|mintage|known|examples/i), cost_share_pct: trade?.cost_share_pct ?? null });
    // A second analyst tries to break anything that would pass. It can lower the tier and score, never raise them.
    let challenged: Challenge | null | undefined; if (this.second && verdict.tier !== "D") { const urls = [...new Set([...claims.map((c) => c.source_url), critical, trade?.listing_url].filter(Boolean) as string[])].slice(0, 8);
      challenged = await this.second({ name, category: text(a.category, 60) || kind, case: JSON.stringify({ thesis: a.thesis, why_mispriced: a.why_mispriced, why_now, underlying_value: a.underlying_value, catalysts, claims: audit.claims.map((c) => ({ claim: c.claim, verified: c.verified, supports: c.supports })), trade: trade ? { price: trade.price_gbp, range: trade.range, net: trade.net, sales: trade.sales_confirmed } : null, year: year ?? null, invalidation }), pages: urls.map((url) => ({ url, text: (this.session.pageText(url) ?? "").slice(0, 6000) })).filter((p) => p.text) });
      if (challenged && challenged.ruling !== "stands") { const f = challenged.faults.filter((x) => x.level !== "minor").map((x) => `Second analyst, ${x.level}: ${x.what}`); verdict.score = Math.min(verdict.score, ceiling(challenged)); if (challenged.ruling === "fails" || verdict.score < 45) { verdict.tier = "D"; verdict.failures.push(...f); } else { verdict.tier = verdict.tier === "A" ? "B" : "C"; verdict.limits.push(...f); } } }
    const stop = Number(a.invalidation_price) || null, price = trade ? trade.price_gbp : live?.price ?? null, currency = trade ? "GBP" : live?.currency ?? null;
    const research = { thesis: text(a.thesis, 1800), why_mispriced: text(a.why_mispriced, 1200), why_now, underlying_value: text(a.underlying_value, 1500), market_context: text(a.market_context, 1200), second_order: text(a.second_order, 700), catalysts, evidence: audit.claims, evidence_stats: audit.stats, conflicts, critical_source_url: critical, challenge, invalidation, invalidation_price: stop && price && stop < price ? stop : null, compared_with: compared, monitor: lines(a.monitor, 6), details: ((Array.isArray(a.details) ? a.details : []) as any[]).map((d) => ({ label: text(d?.label, 60), value: text(d?.value, 400) })).filter((d) => d.label && d.value).slice(0, 24),
      ...verdict, ...(challenged === undefined ? {} : { second_analyst: challenged ?? "not made" }), year: year ?? null, trade: trade ?? null, facts: known ? { ...known.facts, ...(known.valued ? { valued: known.valued } : {}) } : null, traded: live?.traded ?? null, listing_url: trade?.listing_url ?? publicHttps(a.listing_url), conditions: this.changes?.conditions ?? null, conditions_at: this.changes?.read_at ?? null };
    const { data, error } = await this.sb.from("opportunity_candidates").insert({ asset_type: kind, name, code, category: text(a.category, 60) || kind, market: text(a.market, 80) || null, score: verdict.score, tier: verdict.tier, confidence: verdict.confidence, horizon_months: Math.max(3, Math.min(18, Math.round(Number(a.horizon_months) || 12))), price, price_currency: currency, benchmark_code: live?.benchmark_code ?? null, benchmark_price: live?.benchmark_price ?? null, status: verdict.tier === "D" ? "rejected" : "pending_review", research, deal_id: uuid(a.deal_id) ? a.deal_id : null, supersedes: a.supersedes || null, conversation_id: this.conversation, created_by: this.userId }).select("id").single();
    if (error && !gone(error.message)) return { error: error.message };
    this.sent++;
    if (data && a.supersedes) await this.sb.from("opportunity_candidates").update({ status: "superseded" }).eq("id", a.supersedes);
    return { ...(error ? { not_saved: MISSING } : { submitted: true, id: data.id }), opportunity: { id: data?.id, name, tier: verdict.tier, score: verdict.score }, tier: `${verdict.tier}, ${TIER_WORD[verdict.tier].toLowerCase()}`, score: verdict.score, confidence: verdict.confidence, ...(verdict.failures.length ? { rejected_because: verdict.failures } : {}), ...(verdict.limits.length ? { held_back_by: verdict.limits } : {}), scores_lowered: verdict.capped, ...(challenged === undefined ? {} : { second_analyst: challenged ? { ruling: challenged.ruling, faults: challenged.faults.map((f) => `${f.level}: ${f.what}`), missing: challenged.missing } : "The second check could not be made. Say so." }), claims_marked_down: audit.claims.filter((c) => c.note).map((c) => ({ claim: c.claim.slice(0, 120), why: c.note })),
      expected: trade ? `${money(trade.net.mid, "GBP")} after costs in the middle case` : year?.expected ?? "not worked out", next: verdict.tier === "D" ? "Tell the administrator plainly that it didn't pass, and why. It is kept in the record." : "It waits on the Opportunities desk for the administrator. Nothing is published. For shares and coins, remind them that promoting one to the UK public needs approval by an FCA-authorised firm or an exemption." };
  }

  private async drop(a: any) {
    const kind = ["stock", "crypto", "tangible"].includes(a?.asset_type) ? a.asset_type : null, name = text(a?.name, 160), reason = text(a?.reason, 500); if (!kind || !name || reason.length < 10) return { error: "Give the asset type, name and a clear reason." };
    if (this.dropped >= 10) return { error: "Ten have been logged for this request. That is enough." };
    const { error } = await this.sb.from("opportunity_candidates").insert({ asset_type: kind, name, code: text(a?.code, 160) || name, category: kind, score: 0, tier: "D", confidence: "Low", horizon_months: 12, status: "rejected", research: { screened_out: true, failures: [reason] }, conversation_id: this.conversation, created_by: this.userId });
    if (error) return gone(error.message) ? { error: MISSING } : { error: error.message };
    this.dropped++; return { logged: true };
  }

  private async record(a: any) {
    const view = String(a?.view ?? "ranking"), base = () => { const q = this.sb.from("opportunity_candidates").select(COLS); return a?.asset_type ? q.eq("asset_type", a.asset_type) : q; }, fail = (e: any) => ({ error: gone(e.message) ? MISSING : e.message });
    if (view === "one") {
      if (!uuid(a?.id)) return { error: "Give the record's id." };
      const { data, error } = await base().eq("id", a.id).maybeSingle(); if (error) return fail(error); if (!data) return { error: "No such record." };
      const { data: checks } = await this.sb.from("opportunity_reviews").select("flag,note,price,source_url,created_at").eq("opportunity_id", a.id).order("created_at", { ascending: false }).limit(10), r = data.research ?? {};
      this.session.meet(JSON.stringify([r.evidence, r.catalysts, r.critical_source_url, r.listing_url, r.trade?.comps, checks]));
      return { id: data.id, name: data.name, code: data.code, asset_type: data.asset_type, status: data.status, tier: data.tier, score: data.score, recorded: data.created_at, price: data.price, admin_note: data.decision_note, held_back_by: r.limits, failures: r.failures, thesis: r.thesis, why_now: r.why_now, catalysts: r.catalysts, invalidation: r.invalidation, monitor: r.monitor, challenge: r.challenge, evidence: (r.evidence ?? []).map((c: any) => ({ claim: c.claim, kind: c.kind, url: c.source_url })), checks };
    }
    if (view === "past") {
      const { data, error } = await base().neq("status", "superseded").order("created_at", { ascending: false }).limit(400); if (error) return fail(error);
      const now = await latest(this.sb, (data as any[]).map((d) => d.id));
      return trackRecord((data as any[]).map((d) => pastRow(d, now.get(d.id))));
    }
    const status = view === "waiting" ? ["pending_review", "more_research"] : view === "watching" ? FOLLOWED : view === "rejected" ? ["rejected"] : ["pending_review", "more_research", ...FOLLOWED];
    const q = base().in("status", status), { data, error } = await (view === "rejected" ? q.order("created_at", { ascending: false }) : q.order("score", { ascending: false })).limit(view === "rejected" ? 30 : 20); if (error) return fail(error);
    if (!data.length) return { records: [], note: "Nothing recorded here yet." };
    const now = view === "watching" ? await latest(this.sb, data.map((d: any) => d.id)) : new Map();
    return { records: data.map((d: any, i: number) => ({ ...(view === "ranking" ? { rank: i + 1 } : {}), id: d.id, name: d.name, code: d.code, type: d.asset_type, tier: d.tier, score: d.score, status: d.status, recorded: String(d.created_at).slice(0, 10), ...(view === "rejected" ? { why: d.decision_note ?? d.research?.failures?.[0] } : { price: d.price, currency: d.price_currency, held_back_by: d.research?.limits?.slice(0, 3), monitor: view === "watching" ? d.research?.monitor : undefined, last_check: now.get(d.id) }) })) };
  }

  private async review(a: any) {
    const flag = (FLAGS as readonly string[]).includes(a?.flag) ? a.flag as Flag : null, note = text(a?.note, 900), url = publicHttps(a?.source_url), page = url && this.session.pageText(url); if (!uuid(a?.id) || !flag || note.length < 20) return { error: "Give the record's id, a flag and what changed." };
    if (flag !== "no_change" && !page) return { error: "A change to the thesis needs a page you opened. Read it first, or record no_change." };
    const { data: c, error } = await this.sb.from("opportunity_candidates").select("id,name,asset_type,code,status").eq("id", a.id).maybeSingle(); if (error) return { error: gone(error.message) ? MISSING : error.message };
    if (!c || !FOLLOWED.includes(c.status)) return { error: "Only an approved or watchlist opportunity can be checked." };
    const live = c.asset_type === "tangible" ? null : await snapshot(c.asset_type, c.code, indexOf(c.code)), given = Number(a?.price); if (c.asset_type === "tangible" && given > 0 && !(page && numbersIn(page).has(String(given)))) return { error: "That price isn't on the page given." };
    const { error: failed } = await this.sb.from("opportunity_reviews").insert({ opportunity_id: c.id, flag, note, source_url: url, price: live?.price ?? (given > 0 && c.asset_type === "tangible" ? given : null), benchmark_price: live?.benchmark_price ?? null, made_by: "agent", created_by: this.userId });
    return failed ? { error: failed.message } : { reviewed: true, name: c.name, flag, note: flag === "thesis_invalidated" ? "Suggest the administrator rejects or re-researches it." : "Recorded. The original research is unchanged." };
  }
}
const pastRow = (d: any, l: any): PastRow => ({ status: d.status, tier: d.tier, asset_type: d.asset_type, price: d.price, benchmark_price: d.benchmark_price, latest_price: l?.price ?? null, latest_benchmark: l?.benchmark_price ?? null, last_flag: l?.flag ?? null, decision_note: d.decision_note, failures: d.research?.failures ?? [], hosts: (d.research?.evidence ?? []).filter((e: any) => e.verified).map((e: any) => { try { return new URL(e.source_url).hostname.replace(/^www\./, ""); } catch { return ""; } }).filter(Boolean) });

// ───────── What the administrator does ─────────
export const describeIntel = (name: string, a: any) => name === "decide_opportunity" ? `Mark opportunity ${String(a?.id ?? "").slice(0, 8)} as ${String(a?.decision ?? "").replace(/_/g, " ")}` : name === "package_opportunity" ? `Make the package for opportunity ${String(a?.id ?? "").slice(0, 8)}` : "Check today's prices of followed opportunities";
type Maker = (doc: any) => Promise<{ pdf: Uint8Array; docx: Uint8Array }>;
export async function runIntelAction(sb: any, name: string, a: any, userId: string, make: Maker): Promise<unknown> {
  const must = (e: any) => { if (e) throw new Error(gone(e.message) ? "The opportunity records aren't set up yet: database update 20261225090000 needs applying." : e.message); };
  if (name === "check_opportunities") {
    const { data, error } = await sb.from("opportunity_candidates").select(COLS).in("status", FOLLOWED).in("asset_type", LISTED).order("created_at", { ascending: false }).limit(60); must(error);
    const results: { name: string; flag: Flag; note: string }[] = [], failed: string[] = [];
    for (let i = 0; i < data.length; i += 5) await Promise.all(data.slice(i, i + 5).map(async (d: any) => {
      const s = await snapshot(d.asset_type, d.code, d.benchmark_code ?? undefined); if (!s) return void failed.push(d.name);
      const r = priceFlag({ asset_type: d.asset_type, price: d.price, created_at: d.created_at, bear_pct: d.research?.year?.numbers?.bear ?? null, base_pct: d.research?.year?.numbers?.base ?? null, invalidation_price: d.research?.invalidation_price ?? null, horizon_months: d.horizon_months }, s.price);
      const { error: e } = await sb.from("opportunity_reviews").insert({ opportunity_id: d.id, ...r, price: s.price, benchmark_price: s.benchmark_price, source_url: d.asset_type === "crypto" ? `https://www.coingecko.com/en/coins/${d.code}` : `https://finance.yahoo.com/quote/${encodeURIComponent(d.code)}`, made_by: "price_check", created_by: userId }); if (e) failed.push(d.name); else results.push({ name: d.name, ...r });
    }));
    return { checked: results.length, changed: results.filter((r) => r.flag !== "no_change"), ...(failed.length ? { no_price: failed } : {}) };
  }
  if (!uuid(a?.id)) throw new Error("No opportunity was given.");
  const { data: c, error } = await sb.from("opportunity_candidates").select("*").eq("id", a.id).maybeSingle(); must(error); if (!c) throw new Error("That opportunity wasn't found.");
  if (name === "decide_opportunity") {
    if (!["approved", "rejected", "more_research", "watchlist"].includes(a?.decision)) throw new Error("Choose approve, reject, more research or watchlist.");
    if (c.status === "superseded") throw new Error("A newer study has replaced this one.");
    if (a.decision === "approved" && c.tier === "D") throw new Error("It didn't meet the minimum standard, so it can't be approved. Ask for more research or put it on the watchlist.");
    const s = c.asset_type === "tangible" ? null : await snapshot(c.asset_type, c.code, c.benchmark_code ?? undefined);
    const { error: e } = await sb.from("opportunity_candidates").update({ status: a.decision, decision_note: text(a.note, 600) || null, decided_by: userId, decided_at: new Date().toISOString(), price_at_decision: s?.price ?? null, benchmark_at_decision: s?.benchmark_price ?? null }).eq("id", c.id); must(e);
    return { status: a.decision, ...(a.decision === "approved" ? { note: LISTED.includes(c.asset_type) ? "Approved for packaging. Nothing is published. Showing a share or coin to the UK public needs an FCA-authorised firm's approval or an exemption." : "Approved for packaging. Nothing is published. To sell it to a client, approve its deal under Deals as well." } : {}) };
  }
  if (name === "package_opportunity") {
    if (c.status !== "approved") throw new Error("Approve it first. Only approved opportunities are packaged.");
    const doc = opportunityDoc(c), { pdf, docx } = await make(doc), stem = text(c.name, 80).normalize("NFKD").replace(/[^\w .()-]+/g, "").trim() || "Opportunity", dir = `agent/${crypto.randomUUID()}`, store = sb.storage.from("deal-packages"), files: any[] = [];
    for (const [bytes, ext, type] of [[pdf, "pdf", "application/pdf"], [docx, "docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]] as const) {
      const path = `${dir}/${stem}.${ext}`, { error: e } = await store.upload(path, bytes, { contentType: type }); if (e) { if (files.length) await store.remove(files.map((f) => f.path)); throw new Error(`The package wasn't saved: ${e.message}`); }
      files.push({ name: `${stem}.${ext}`, kind: ext, path, bytes: bytes.length });
    }
    const { error: e } = await sb.from("agent_documents").insert({ user_id: userId, kind: "opportunity_package", title: `${text(c.name, 130)}: opportunity package`, files, sources: (c.research?.evidence ?? []).filter((x: any) => x.source_url).length }); if (e) { await store.remove(files.map((f) => f.path)); throw new Error(`The package wasn't saved: ${e.message}`); }
    await sb.from("opportunity_candidates").update({ packaged_at: new Date().toISOString() }).eq("id", c.id);
    return { files, where: "Documents, in the agent's menu" };
  }
  throw new Error(`Unknown action ${name}`);
}
