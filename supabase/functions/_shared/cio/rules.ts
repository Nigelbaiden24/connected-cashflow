// The CIO's rules. Pure code: every test, figure and limit here is worked out, never taken on the AI's word. The AI argues the
// case and writes the plan (review.ts). It can make a ruling stricter. It can never make one kinder.
import { money } from "../dealPackage/content.ts";
import { pct, priceRange, whenOf, type Basis, type Range } from "../dealPackage/finance.ts";
import type { Challenge } from "../lab/critic.ts";
import { ALLOWANCE, familyOf } from "../strategy/engine.ts";

/** back: ready for the owner to approve. fix: worth more work, or a lower price. decline: don't spend more time on it. */
export type Ruling = "back" | "fix" | "decline";
export type Result = "pass" | "concern" | "fail";
export interface Test { key: string; name: string; result: Result; detail: string }
export interface CheckedComp { item: string; price: number; currency: string; gbp: number; date: string; basis: Basis; url: string; status: "confirmed" | "not on the page" | "not read" }
/** What was looked up live about a coin. It takes the place of comparable sales, which a coin doesn't have. */
export interface CoinFacts { id: string; live: number; size_m: number; released_pct: number | null; traded_pct: number | null; fees_m: number | null; holders_m: number | null; holders_pct: number | null; lost_pct: number | null; btc_lost_pct: number | null; fall_pct: number | null; exit: "easy" | "costly" | "not possible" | "not checked"; losses: string[] | null; flags: string[] }
export interface Facts {
  coin?: CoinFacts | null;
  title: string; category: string; price: number; estimated: boolean; financial: boolean; seller: string | undefined;
  listing: "price seen" | "price not seen" | "not read" | "may be sold"; comps: CheckedComp[];
  agent: { verdict: string; mid: number | null; flags: string[] } | null;
  strategy: { rating: string; route: string; annual: number | null; low: number | null; max: number | null } | null;
}
const day = 86_400_000, G = (n: number) => money(Math.round(n), "GBP"), sale = (c: CheckedComp) => c.basis === "sold" || c.basis === "hammer", site = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
/** Room a buyer's agent needs between the cost to the client and the going rate, before a find is worth offering. */
export const CLIENT_ROOM = 0.05;
/** A price cut a seller might plausibly take. Beyond this the deal is declined, not sent back. */
export const HAGGLE = 0.1;

/** Sales in pounds from the last two years: what a UK client could have paid instead. */
const home = (comps: CheckedComp[], now: number) => comps.filter((c) => c.status === "confirmed" && sale(c) && c.currency === "GBP" && now - whenOf(c.date) < 730 * day).map((c) => c.gbp).sort((a, b) => a - b);
const middle = (l: number[]) => (l.length % 2 ? l[l.length >> 1]! : (l[l.length / 2 - 1]! + l[l.length / 2]!) / 2);

export interface Figures {
  market: Range | null; confirmed: number; dropped: number;
  /** Bought for a client, who pays the price and a fee. The room is what's left below the going rate, and the fee comes out of it. */
  client: { cost: number; room: number; room_pct: number; max_price: number; works: boolean } | null;
  /** Bought with our own money and sold within a year. */
  own: { net: number; annual: number; break_even: number; max_price: number | null; works: boolean } | null;
  stress: { what: string; net: number }[];
  /** What to ask, what to expect and the least to take when selling. */
  sale: { ask: number; expect: number; least: number } | null;
  pay_at_most: number | null;
}
export function figures(f: Facts, target = 7, now = Date.now()): Figures {
  const good = f.comps.filter((c) => c.status === "confirmed"), market = priceRange(good.map((c) => ({ item: c.item, price: c.gbp, currency: "GBP", date: c.date, basis: c.basis, source: 0 })), "GBP", now);
  const out: Figures = { market, confirmed: good.filter(sale).length, dropped: f.comps.length - good.length, client: null, own: null, stress: [], sale: null, pay_at_most: null };
  if (!market || !(f.price > 0) || f.financial) return out;
  const a = ALLOWANCE[familyOf(f.category)], cost = f.price * (1 + a.buy / 100), keep = f.price * a.yearly / 100, back = 1 - a.sell / 100, net = (sold: number, years = 1) => Math.round(sold * back - cost - keep * years);
  // A UK client compares with UK sales, so where those are lower they set the going rate.
  const uk = home(good, now), going = uk.length ? Math.min(market.mid, middle(uk)) : market.mid, room = going - cost, clientMax = Math.floor(going / ((1 + a.buy / 100) * (1 + CLIENT_ROOM)));
  out.client = { cost: Math.round(cost), room: Math.round(room), room_pct: room / cost, max_price: clientMax, works: room / cost >= CLIENT_ROOM };
  const profit = net(market.mid), ownMax = f.strategy?.max ?? Math.floor(market.mid * back / ((1 + a.buy / 100) * (1 + target / 100) + a.yearly / 100)), proven = f.strategy?.rating === "above" || f.strategy?.rating === "average";
  out.own = { net: profit, annual: proven && f.strategy?.annual != null ? f.strategy.annual : profit / cost, break_even: Math.round((cost + keep) / back), max_price: ownMax, works: proven || profit / cost >= target / 100 };
  const lowest = Math.min(...good.filter(sale).map((c) => c.gbp));
  out.stress = [{ what: "It sells at the going rate", net: profit }, { what: "It sells for the lowest confirmed sale", net: net(lowest) }, { what: "The market falls 10% first", net: net(market.mid * 0.9) }, { what: "It takes two years to sell", net: net(market.mid, 2) }];
  out.sale = { ask: market.high, expect: market.mid, least: out.own.break_even };
  out.pay_at_most = Math.max(clientMax, ownMax ?? 0);
  return out;
}

/** A coin's tests. None of them can clear it for clients: that needs a solicitor or an approver, so its best ruling is "fix". */
function coinTests(f: Facts): Test[] {
  const out: Test[] = [], put = (key: string, name: string, result: Result, detail: string) => out.push({ key, name, result, detail }), c = f.coin;
  put("rules", "Cleared to show a client", "concern", "Offering or naming a coin to the public needs approval by an FCA-authorised firm or an exemption. No clearance is recorded here.");
  put("fca", "No FCA warning", "concern", "The FCA's warning list has to be opened by hand. Search the coin and the company behind it.");
  if (!c) { put("coin", "Live facts", "fail", "The coin couldn't be identified or its data didn't answer, so nothing about it is confirmed."); return out; }
  const gap = f.price > 0 ? c.live / f.price - 1 : 1;
  put("listing", "The price is current", Math.abs(gap) <= 0.1 ? "pass" : "concern", f.price > 0 ? `It has moved ${pct(Math.abs(gap))} since it was saved.` : "No price was saved.");
  put("size", "Large enough and traded", c.size_m >= 500 && (c.traded_pct ?? 0) >= 1 ? "pass" : c.size_m < 50 ? "fail" : "concern", `Total size ${G(c.size_m)}m, ${c.traded_pct === null ? "and no trading figure" : `with ${c.traded_pct}% of it traded a day`}.`);
  put("exit", "Could be sold", c.exit === "easy" ? "pass" : c.exit === "not possible" ? "fail" : "concern", { easy: "£50,000 could be sold for under 1% off, even with half the buyers gone.", costly: "Selling £50,000 with half the buyers gone would cost more than 1%, or run out of buyers.", "not possible": "No matching market was found on the two exchanges checked.", "not checked": "The order books didn't answer." }[c.exit]);
  put("supply", "Little supply still to come", c.released_pct === null ? "concern" : c.released_pct >= 80 ? "pass" : c.released_pct < 30 ? "fail" : "concern", c.released_pct === null ? "The full supply isn't known." : `${c.released_pct}% of the full supply is out. The rest can weigh on the price.`);
  if (c.id !== "bitcoin") put("holders", "Income reaches holders", (c.holders_pct ?? 0) >= 2 ? "pass" : "concern", c.holders_m === null ? "No income to holders is recorded." : `About £${c.holders_m}m a year at the last month's rate, ${c.holders_pct ?? 0}% of its size, before new supply${c.fees_m ? `. Users pay £${c.fees_m}m` : ""}.`);
  put("history", "A year's holding has usually paid", c.lost_pct === null ? "concern" : c.lost_pct <= 40 ? "pass" : "concern", c.lost_pct === null ? "Its history couldn't be checked." : `${c.lost_pct}% of one-year holdings in five years lost money${c.btc_lost_pct !== null && c.id !== "bitcoin" ? `, against ${c.btc_lost_pct}% for bitcoin` : ""}. Its biggest fall was ${Math.abs(c.fall_pct ?? 0)}%.`);
  put("losses", "No known hack or loss", c.losses === null ? "concern" : c.losses.length ? "concern" : "pass", c.losses === null ? "The list didn't answer." : c.losses.length ? `On record: ${c.losses.join("; ")}.` : "None is listed under its name. Losses that began elsewhere can be missed.");
  if (c.flags.length) put("contract", "Contract controls", c.flags.some((x) => /unable to sell|hidden owner|change balances/.test(x)) ? "fail" : "concern", c.flags.join(" "));
  if (!f.agent) put("assessed", "The agent's own verdict", "concern", "The investment agent hasn't recorded a verdict on it.");
  else if (f.agent.flags.length) put("flags", "No red flags", "concern", `The agent raised ${f.agent.flags.length}: ${f.agent.flags.join("; ").slice(0, 300)}`);
  return out;
}

export function testsOf(f: Facts, g: Figures, now = Date.now()): Test[] {
  if (f.coin !== undefined) return coinTests(f);
  const out: Test[] = [], put = (key: string, name: string, result: Result, detail: string) => out.push({ key, name, result, detail }), good = f.comps.filter((c) => c.status === "confirmed"), sold = good.filter(sale);
  put("listing", "The listing is live at this price", f.listing === "price seen" ? "pass" : f.listing === "may be sold" ? "fail" : "concern", { "price seen": "The listing was opened again and shows this price.", "price not seen": "The listing opened, but this price wasn't on it.", "not read": "The listing couldn't be opened, so its price and availability are unchecked.", "may be sold": "The listing now says it's sold or unavailable." }[f.listing]);
  put("evidence", "Enough real sales", sold.length >= 3 ? "pass" : sold.length ? "concern" : "fail", `${sold.length} completed ${sold.length === 1 ? "sale was" : "sales were"} found again on the page given${g.dropped ? `. ${g.dropped} of the agent's prices couldn't be confirmed and ${g.dropped === 1 ? "isn't" : "aren't"} counted` : ""}. Three are needed.`);
  if (sold.length) {
    const fresh = sold.filter((c) => now - whenOf(c.date) < 365 * day).length, hosts = new Set(sold.map((c) => site(c.url))).size, uk = home(sold, now), bare = sold.filter((c) => c.basis === "hammer").length;
    put("recent", "Recent sales", fresh >= 3 ? "pass" : "concern", `${fresh} of ${sold.length} are from the past year.`);
    put("sources", "More than one source", hosts >= 2 ? "pass" : "concern", hosts >= 2 ? `The sales come from ${hosts} websites.` : "Every sale comes from one website.");
    put("place", "Sales where it would be sold", uk.length ? "pass" : "concern", uk.length ? `${uk.length} of ${sold.length} were in pounds in the last two years.` : "None was in pounds in the last two years. Prices abroad can include duty and tax that a UK buyer wouldn't pay.");
    if (bare) put("premium", "Prices are alike", "concern", `${bare} ${bare === 1 ? "is a hammer price" : "are hammer prices"}, before the buyer's fee. Others may include it.`);
  }
  if (g.market && f.price > 0) {
    const m = g.market, gap = f.price / m.mid - 1;
    if (m.confidence === "Low") put("spread", "The sales agree with each other", "concern", `They run from ${G(m.low)} to ${G(m.high)}, or too few are recent, so the going rate is uncertain.`);
    put("price", "Price against sales", f.price > m.high ? "fail" : f.price > m.mid ? "concern" : "pass", `${G(f.price)} is ${pct(Math.abs(gap))} ${gap < 0 ? "below" : "above"} the middle of confirmed sales, ${G(m.mid)}.`);
    if (f.price < m.low * 0.7) put("too_good", "Not too good to be true", "fail", "The price is far below every normal sale. Find out why before going further.");
    if (f.agent?.mid && Math.abs(f.agent.mid / m.mid - 1) > 0.1) put("agree", "The agent's value holds up", "concern", `The agent put the middle at ${G(f.agent.mid)}. Rechecked, it is ${G(m.mid)}.`);
  } else put("price", "Price against sales", "concern", f.price > 0 ? "There aren't enough confirmed sales to judge the price." : "No price is confirmed.");
  if (f.estimated) put("stated", "The seller's own price", "concern", "The price is our estimate, not the seller's.");
  put("seller", "The seller", ["trusted", "known", "verified"].includes(f.seller ?? "") ? "pass" : f.seller === "blocked" ? "fail" : "concern", f.seller === "blocked" ? "You have blocked this website." : ["trusted", "known", "verified"].includes(f.seller ?? "") ? "The website has passed its checks." : "The website hasn't been approved yet.");
  if (f.financial) put("rules", "Allowed to offer it", "concern", "This may be a regulated investment. Offering it needs an FCA-authorised firm's approval.");
  if (g.client || g.own) put("return", "A way to make money", g.client?.works || g.own?.works ? "pass" : "concern", g.own?.works ? `Owning it returns about ${pct(g.own.annual)} a year after costs in the middle case.` : g.client?.works ? `Owning it would ${g.own!.net < 0 ? "lose" : "make"} about ${G(Math.abs(g.own!.net))} at the going rate. Bought for a client, it leaves ${G(g.client.room)} of room below the going rate, before our fee.` : "Neither owning it nor placing it with a client leaves enough at this price.");
  else if (f.strategy) put("return", "A way to make money", f.strategy.rating === "above" || f.strategy.rating === "average" ? "pass" : "concern", f.strategy.rating === "below" ? "Its best route falls short of your target." : f.strategy.rating === "unproven" ? "Its return isn't proven." : `${f.strategy.route} meets your target.`);
  else put("return", "A way to make money", "concern", "Its returns haven't been analysed.");
  if (f.agent?.flags.length) put("flags", "No red flags", "concern", `The agent raised ${f.agent.flags.length}: ${f.agent.flags.join("; ").slice(0, 300)}`);
  if (!f.agent) put("assessed", "The agent's own verdict", "concern", "The investment agent hasn't assessed it.");
  return out;
}

const RANK: Record<Ruling, number> = { back: 0, fix: 1, decline: 2 };
export const stricter = (a: Ruling, b: Ruling): Ruling => (RANK[a] >= RANK[b] ? a : b);
export interface Decision { ruling: Ruling; limits: string[]; confidence: "High" | "Medium" | "Low"; offer: number | null; lowered_by_cio: boolean }
/** The most favourable ruling the evidence allows, then the CIO's own if that is stricter. */
export function decide(f: Facts, g: Figures, tests: Test[], c: Challenge | null, own: unknown): Decision {
  if (f.coin !== undefined) {
    const stop = [...tests.filter((t) => t.result === "fail").map((t) => t.detail), ...(c?.faults.filter((x) => x.level === "fatal").map((x) => x.what) ?? [])];
    const hold = ["It needs regulatory clearance before any client sees it.", ...tests.filter((t) => t.result === "concern" && t.key !== "rules").map((t) => t.detail), ...(c ? c.faults.filter((x) => x.level === "serious").map((x) => x.what) : ["The independent challenge couldn't be completed."])];
    const allowed: Ruling = stop.length ? "decline" : "fix", ruling = own === "decline" ? "decline" : allowed;
    return { ruling, limits: [...stop, ...hold], confidence: c && f.coin && f.coin.lost_pct !== null && f.coin.losses && f.coin.exit !== "not checked" ? "Medium" : "Low", offer: null, lowered_by_cio: ruling !== allowed };
  }
  const is = (k: string, r: Result) => tests.some((t) => t.key === k && t.result === r), stop: string[] = [], hold: string[] = [], serious = c?.faults.filter((x) => x.level === "serious") ?? [], fatal = c?.faults.filter((x) => x.level === "fatal") ?? [];
  let offer: number | null = null;
  for (const x of fatal) stop.push(x.what);
  if (is("seller", "fail")) stop.push("You have blocked this seller.");
  if (is("listing", "fail")) stop.push("The listing says it's sold or unavailable.");
  const pays = g.client?.works || g.own?.works, max = g.pay_at_most;
  if (g.client && g.own && !pays) {
    if (max && max >= f.price * (1 - HAGGLE)) { offer = max; hold.push(`It only works at ${G(max)} or less.`); }
    else if (g.confirmed >= 3) stop.push(`It would need to cost ${G(max ?? 0)} or less, more than ${HAGGLE * 100}% below the asking price.`);
    else hold.push("No route pays on the sales found so far.");
  }
  if (is("too_good", "fail")) hold.push("The price is far below normal sales and the reason isn't known.");
  if (g.confirmed < 3) hold.push(`Only ${g.confirmed} of the 3 sales needed ${g.confirmed === 1 ? "is" : "are"} confirmed.`);
  else if (g.client && g.market?.confidence === "Low") hold.push("The confirmed sales are too far apart or too old to set a going rate.");
  if (g.client && is("place", "concern")) hold.push("No recent sale in pounds is confirmed, so the going rate here isn't proven.");
  if (is("listing", "concern")) hold.push("The live price isn't confirmed.");
  if (is("seller", "concern")) hold.push("The seller's website needs your approval.");
  if (f.estimated || !(f.price > 0)) hold.push("The seller's own price isn't confirmed.");
  if (f.financial) hold.push("It needs regulatory clearance first.");
  if (!g.client && !["above", "average"].includes(f.strategy?.rating ?? "")) hold.push("No route is proven to reach your target.");
  if (f.agent?.flags.length) hold.push("The agent's red flags are still open.");
  if (!c) hold.push("The independent challenge couldn't be completed.");
  for (const x of serious) hold.push(x.what);
  const allowed: Ruling = stop.length ? "decline" : hold.length ? "fix" : "back", asked = own === "back" || own === "fix" || own === "decline" ? own : "fix", ruling = stricter(allowed, asked), weak = tests.filter((t) => t.result !== "pass" && ["evidence", "recent", "sources", "place", "listing", "premium"].includes(t.key)).length;
  return { ruling, limits: [...stop, ...hold], confidence: !c || g.confirmed < 3 ? "Low" : weak >= 2 || g.market?.confidence === "Low" ? "Medium" : "High", offer, lowered_by_cio: ruling !== allowed };
}

/** Changes when the price, the verdict or the returns do. A review of an older version is shown as out of date. */
export const basisOf = (d: { price: number | null; currency: string; assessed?: string | null; analysed?: string | null }): string => [d.price ?? 0, d.currency, d.assessed ?? "", d.analysed ?? ""].join("|");

export interface Reviewed { deal_id: string; title: string; category: string; ruling: Ruling; confidence: string; price: number; room: number; own: number; seller: string; at: string }
/** All the latest reviews as one paper: what to decide first, and where too much rests on one thing. */
export function board(all: Reviewed[]) {
  const seen = new Set<string>(), latest = [...all].sort((a, b) => b.at.localeCompare(a.at)).filter((r) => !seen.has(r.deal_id) && !!seen.add(r.deal_id)), value = (r: Reviewed) => Math.max(r.room, r.own) / Math.max(1, r.price);
  const order = [...latest].sort((a, b) => RANK[a.ruling] - RANK[b.ruling] || value(b) - value(a)), live = latest.filter((r) => r.ruling !== "decline"), notes: string[] = [];
  const share = (key: "category" | "seller", word: string) => { const by = new Map<string, number>(); for (const r of live) if (r[key]) by.set(r[key], (by.get(r[key]) ?? 0) + 1); const top = [...by].sort((a, b) => b[1] - a[1])[0]; if (live.length >= 3 && top && top[1] / live.length > 0.5) notes.push(`${top[1]} of ${live.length} rest on one ${word}: ${top[0].replace(/_/g, " ")}.`); };
  share("category", "kind of asset"); share("seller", "seller");
  return { order, back: latest.filter((r) => r.ruling === "back").length, fix: latest.filter((r) => r.ruling === "fix").length, decline: latest.filter((r) => r.ruling === "decline").length, cost: Math.round(latest.filter((r) => r.ruling === "back").reduce((n, r) => n + r.price, 0)), notes };
}
/** How past rulings turned out. Says nothing until there is something to say. */
export function record(outcomes: { ruling: string; bought: number; sold: number }[]) {
  const n = outcomes.length, made = (r: { bought: number; sold: number }) => r.sold / r.bought - 1, of = (k: string) => outcomes.filter((o) => o.ruling === k), mean = (l: typeof outcomes) => (l.length ? l.reduce((s, o) => s + made(o), 0) / l.length : null);
  return { results: n, backed: of("back").length, backed_mean: mean(of("back")), backed_right: of("back").filter((o) => made(o) > 0).length, others_mean: mean(outcomes.filter((o) => o.ruling !== "back")), enough: n >= 10 };
}
