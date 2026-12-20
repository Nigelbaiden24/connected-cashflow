// The different ways to make money from a deal, and what each could return. Pure code: the AI finds evidence and explains,
// but every return, target and rating is worked out here. Where a cost isn't known, a prudent allowance is used. Allowances
// only ever lower a return, and each one is named in the result.
import { money } from "../dealPackage/content.ts";
import { forecast, type Growth, pct, type Range } from "../dealPackage/finance.ts";
import { FINANCIAL } from "../sourcing/directory.ts";

export type Family = "collectable" | "cellar" | "vehicle" | "property" | "land" | "rental" | "business" | "commodity" | "financial";
export type IncomeKind = "rent_single" | "rent_rooms" | "rent_short" | "lease" | "profit";
/** hold: growth. resale: sold at today's market value. improve: spend, then sell as improved. income: kept for yearly income. operate: rented in, let out. none: judged in words only. */
export type Engine = "hold" | "resale" | "improve" | "income" | "operate" | "none";
export interface Play { key: string; name: string; engine: Engine; years: number; income?: IncomeKind; idea: string }

const p = (key: string, name: string, engine: Engine, years: number, idea: string, income?: IncomeKind): Play => ({ key, name, engine, years, idea, ...(income ? { income } : {}) });
const RESALE = p("resale", "Buy below market and resell", "resale", 1, "The profit is made on the day of purchase. Works only when confirmed sales sit clearly above the price plus all costs.");
const HOLD = p("hold", "Hold for growth", "hold", 5, "Own a scarce item through a full cycle. Needs a sourced price history, low running costs and steady demand.");
const PLAYS: Record<Family, Play[]> = {
  collectable: [RESALE, HOLD, p("improve", "Authenticate, grade or restore, then sell", "improve", 1, "Close the gap between an unproven item and a certified or properly serviced one."),
    p("venue", "Sell in the strongest place", "none", 1, "Choose the specialist auction, private sale or country where buyers of this exact item pay most."), p("set", "Complete or build a set", "none", 5, "A complete set, or an item reunited with its box and papers, can be worth more than its parts.")],
  cellar: [RESALE, HOLD, p("window", "Hold into the drinking or maturity window", "hold", 5, "Supply falls as bottles are drunk, or a cask passes an age that buyers pay more for."),
    p("improve", "Bottle the cask or split the case", "improve", 2, "Change the form it is sold in. Needs bottling, duty and label costs."), p("venue", "Sell through an exchange or specialist auction", "none", 1, "Compare commission, speed and buyer depth on each route.")],
  vehicle: [RESALE, HOLD, p("improve", "Restore or recommission, then sell", "improve", 2, "Works when restored examples sell for more than the purchase and the work combined."),
    p("venue", "Sell through a marque specialist or event auction", "none", 1, "The right sale for the model can matter more than the month it is sold.")],
  property: [RESALE, p("let", "Buy and let", "income", 5, "Rent pays through the hold and the sale returns the capital.", "rent_single"), p("rooms", "Let by the room", "income", 5, "Higher rent for more management, licensing and wear. Needs planning and licence checks.", "rent_rooms"),
    p("short", "Serviced accommodation", "income", 5, "Higher nightly income with gaps, cleaning and local rules on short lets.", "rent_short"), p("improve", "Refurbish and sell", "improve", 1, "Add value through condition, layout or extra space. The margin is the finished value less the purchase and works."),
    p("refinance", "Refurbish, let and refinance", "none", 3, "Borrow against the improved value to release cash. Adds debt, rate and valuation risk."), HOLD],
  land: [RESALE, HOLD, p("planning", "Seek planning, then sell", "improve", 3, "Land with permission is worth more, but permission is uncertain and can be refused."), p("lease", "Lease it while waiting", "income", 5, "Grazing, storage, parking, solar or camping income during the hold.", "lease"), p("split", "Sell in smaller lots", "none", 2, "Smaller plots reach more buyers. Needs access, title and legal work for each.")],
  rental: [p("rooms", "Rent in, let by the room", "operate", 3, "Income is the gap between the rent paid and the rents received, after all running costs.", "rent_rooms"), p("short", "Rent in, run as serviced accommodation", "operate", 3, "Nightly income against a fixed rent. Empty weeks fall on the operator.", "rent_short"), p("company", "Let to a company or agency", "none", 3, "Lower rent in return for longer bookings and less work.")],
  business: [p("owner", "Buy and keep for its profit", "income", 5, "Profit repays the price. Depends on accounts being checked and the trade surviving a change of owner.", "profit"), p("grow", "Improve and sell on", "none", 4, "Raise profit through price, cost and sales work, then sell on the larger figure."), p("deferred", "Pay part from future profit", "none", 3, "Seller finance or an earn-out lowers the cash at risk and ties the price to results."), p("build", "Combine with similar firms", "none", 5, "Larger firms often sell for a higher multiple of profit. Needs capital and integration skill.")],
  commodity: [RESALE, HOLD, p("phased", "Buy in stages", "none", 3, "Spreads the purchase over time, so one bad entry price matters less."), p("premium", "Buy at the lowest premium", "none", 3, "For metal, the gap between the price paid and the buy-back price decides much of the result.")],
  financial: [p("income", "Hold for the stated income", "none", 3, "The return depends on the issuer paying. Compare it with gilts and insured savings of the same length."), p("secondary", "Buy or sell on a secondary market", "none", 2, "A discount may mean value or trouble. Buyers may be few."), p("spread", "Take a small part of a spread", "none", 5, "One default or failure then can't decide the outcome.")],
};
export function familyOf(category: string): Family {
  if (FINANCIAL.has(category)) return "financial";
  if (/^rent_to_/.test(category)) return "rental";
  if (/property|real_estate/.test(category)) return "property";
  if (/wine|whisk/.test(category)) return "cellar";
  return ({ land: "land", vehicles: "vehicle", businesses: "business", commodities: "commodity", infrastructure_energy: "financial" } as Record<string, Family>)[category] ?? "collectable";
}
export const playsFor = (f: Family): Play[] => PLAYS[f];

/** Allowances as a percentage: of the price to buy, of the sale price to sell, of the value each year, and of gross income lost to gaps and running it. */
export interface Allowance { buy: number; sell: number; yearly: number; income: number }
export const ALLOWANCE: Record<Family, Allowance> = {
  collectable: { buy: 3, sell: 15, yearly: 1.5, income: 0 }, cellar: { buy: 3, sell: 12, yearly: 2, income: 0 }, vehicle: { buy: 3, sell: 10, yearly: 3, income: 0 },
  property: { buy: 8, sell: 2.5, yearly: 0.5, income: 30 }, land: { buy: 5, sell: 3, yearly: 0.5, income: 15 }, rental: { buy: 5, sell: 0, yearly: 0, income: 40 },
  business: { buy: 5, sell: 8, yearly: 0, income: 30 }, commodity: { buy: 4, sell: 3, yearly: 1, income: 0 }, financial: { buy: 0, sell: 0, yearly: 0, income: 0 },
};
/** Nightly lets are never full: this share of nights is assumed to be booked. */
export const OCCUPANCY = 0.55;
const EXTRA_INCOME: Partial<Record<IncomeKind, number>> = { rent_rooms: 10, rent_short: 15 }; // bills and cleaning on top

export interface Targets { average: number; above: number }
export const DEFAULT_TARGETS: Targets = { average: 7, above: 12 };
/** The administrator's yearly targets, in per cent after costs. */
export function targetsFrom(v: any): Targets {
  const a = Number(v?.average), b = Number(v?.above);
  return a >= 1 && a <= 50 && b > a && b <= 100 ? { average: a, above: b } : DEFAULT_TARGETS;
}

export interface Spread { low: number; mid: number; high: number }
/** independent: confirmed by two sources other than the seller. */
export interface Income extends Spread { independent: boolean; count: number }
export interface Inputs {
  price: number; estimated: boolean; kind: string; family: Family; market: Range | null; improved: Range | null; rates: Growth[];
  income: Partial<Record<IncomeKind, Income>>; payable: Income | null; works: Spread | null;
}
export type Rating = "above" | "average" | "below" | "unproven";
export interface Outcome { name: "Low" | "Middle" | "High"; annual: number; net: number; sale: number; income: number }
export interface Option {
  key: string; name: string; years: number; rating: Rating; outlay: number | null; cases: Outcome[]; break_even: number | null;
  max_price: { average: number | null; above: number | null } | null; basis: string[]; missing: string[];
}

/** Yearly return that makes the money out and the money in equal. */
export function irr(flows: number[]): number {
  const value = (r: number) => flows.reduce((n, f, t) => n + f / Math.pow(1 + r, t), 0);
  if (flows.reduce((n, f) => n + f, 0) <= flows[0]!) return -1; // nothing came back
  let lo = -0.99, hi = 10;
  if (value(lo) < 0) return -0.99; if (value(hi) > 0) return hi;
  for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (value(m) > 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
const strong = (r: Range | null): r is Range => !!r && r.used >= 3 && r.confidence !== "Low";
const GBP = (n: number) => money(Math.round(n), "GBP"), NAMES = ["Low", "Middle", "High"] as const;

export function rate(annual: number, t: Targets): Rating { return annual * 100 >= t.above ? "above" : annual * 100 >= t.average ? "average" : "below"; }

/** One way of making money, with its sums. Anything it can't prove is listed, and the rating then stays "unproven". */
export function evaluate(play: Play, x: Inputs, t: Targets): Option {
  const a = ALLOWANCE[x.family], basis: string[] = [], missing: string[] = [], years = play.years;
  const empty = (): Option => ({ key: play.key, name: play.name, years, rating: "unproven", outlay: null, cases: [], break_even: null, max_price: null, basis, missing });
  if (play.engine === "none") { missing.push("This route is judged on its merits. It has no return worked out."); return empty(); }
  if (!(x.price > 0)) { missing.push("A confirmed price"); return empty(); }
  if (["raise_target", "minimum_investment"].includes(x.kind)) { missing.push("The price of the whole item. Only a minimum stake or fundraising target is known"); return empty(); }

  const f = forecast(x.price, {}, x.rates, null), growth: [number, number, number] = f ? [f.cases[0]!.rate, f.cases[1]!.rate, f.cases[2]!.rate] : [-0.05, 0, 0];
  const known = strong(x.market) ? x.market : null;
  // A confirmed discount counts, but no more than a quarter of the price: bigger gaps usually mean the items aren't alike.
  const start = known ? Math.min(known.mid, x.price * 1.25) : Math.min(x.market?.mid ?? x.price, x.price);
  let exits: [number, number, number], income: [number, number, number] = [0, 0, 0], works: [number, number, number] = [0, 0, 0], proven = true;
  const grow = (v: number): [number, number, number] => [0, 1, 2].map((i) => v * Math.pow(1 + growth[i]!, years)) as [number, number, number];

  if (play.engine === "hold") {
    if (!f) { missing.push("At least two sourced price changes, each over two years or more"); return empty(); }
    exits = grow(start); basis.push(`Growth of ${pct(growth[0])}, ${pct(growth[1])} and ${pct(growth[2])} a year, from ${x.rates.filter((r) => r.years >= 2).length} sourced price changes. The middle rate is held to 6% and the high rate to 12%.`);
  } else if (play.engine === "resale") {
    if (x.estimated) { missing.push("The seller's actual price. The current figure is our estimate of market value, so it can't show a discount"); return empty(); }
    if (!known) { missing.push("Three or more close, recent sales that agree with each other"); return empty(); }
    exits = [Math.min(known.low, known.mid * 0.9), known.mid, known.high]; basis.push(`Sold within a year at the range of ${known.used} comparable prices, ${GBP(known.low)} to ${GBP(known.high)}.`);
  } else if (play.engine === "improve") {
    if (!strong(x.improved)) missing.push("Three or more recent sales of finished or certified examples"); if (!x.works) missing.push("The cost of the work");
    if (!strong(x.improved) || !x.works) return empty();
    exits = [Math.min(x.improved.low, x.improved.mid * 0.9), x.improved.mid, x.improved.high]; works = [x.works.high * 1.15, x.works.mid * 1.1, x.works.low];
    basis.push(`Finished value from ${x.improved.used} comparable prices, ${GBP(x.improved.low)} to ${GBP(x.improved.high)}.`, `Work costing ${GBP(x.works.low)} to ${GBP(x.works.high)}, with 10% to 15% added for overruns.`);
  } else {
    const inc = x.income[play.income!]; if (!inc) { missing.push(play.income === "profit" ? "The yearly profit, from checked accounts" : "The income similar lets achieve"); return empty(); }
    const keep = 1 - (a.income + (EXTRA_INCOME[play.income!] ?? 0)) / 100; income = [inc.low * keep, inc.mid * keep, inc.high * keep];
    basis.push(`Gross income of ${GBP(inc.low)} to ${GBP(inc.high)} a year. ${Math.round((1 - keep) * 100)}% is taken off for gaps, running costs and management.`);
    if (play.income === "rent_short") basis.push(`Nightly rates assume ${OCCUPANCY * 100}% of nights are booked.`);
    if (!inc.independent) { proven = false; missing.push(play.income === "profit" ? "Accounts that confirm the seller's profit figure" : "Income confirmed by two sources other than the seller"); }
    if (play.engine === "operate") {
      if (!x.payable) { missing.push("The rent payable to the owner"); return empty(); }
      if (!x.payable.independent) basis.push("The rent payable is the figure in the listing.");
      income = income.map((n) => n - x.payable!.mid) as typeof income; exits = [0, 0, 0];
    } else {
      exits = grow(start);
      basis.push(f ? `Growth of ${pct(growth[0])}, ${pct(growth[1])} and ${pct(growth[2])} a year, from sourced price changes.` : "No price history was found, so the middle and high cases assume no growth and the low case a fall of 5% a year.");
    }
  }
  if (x.estimated) { proven = false; missing.push("The seller's actual price"); }
  basis.push(`Allowances: ${a.buy}% to buy${play.engine === "operate" ? "" : `, ${a.sell}% to sell`}${a.yearly && play.engine !== "operate" ? `, ${a.yearly}% of value a year to keep` : ""}. Our own fee, tax and inflation aren't included.`);
  if (x.kind === "auction_estimate") { proven = false; missing.push("The final auction price. The guide price is only an estimate, and the buyer's premium comes on top"); }

  const run = (price: number, i: 0 | 1 | 2) => {
    const outlay = price * (1 + a.buy / 100) + works[i], each = income[i] - (play.engine === "operate" ? 0 : x.price * a.yearly / 100), got = exits[i] * (1 - a.sell / 100);
    const flows = [-outlay, ...Array.from({ length: years }, (_, y) => each + (y === years - 1 ? got : 0))];
    return { outlay, each, got, annual: irr(flows), net: got + each * years - outlay };
  };
  const cases = ([0, 1, 2] as const).map((i): Outcome => { const r = run(x.price, i); return { name: NAMES[i], annual: r.annual, net: Math.round(r.net), sale: Math.round(exits[i]), income: Math.round(income[i]) }; });
  const mid = run(x.price, 1);
  // The most that could be paid and still reach a target. It means nothing when the exit value is itself taken from the price.
  const anchored = play.engine === "resale" || play.engine === "improve" || play.engine === "operate" || !!known;
  const most = (goal: number): number | null => {
    if (run(x.price * 0.1, 1).annual * 100 < goal) return null;
    let lo = x.price * 0.1, hi = x.price * 3; if (run(hi, 1).annual * 100 >= goal) return Math.round(hi);
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (run(m, 1).annual * 100 >= goal) lo = m; else hi = m; }
    return Math.floor(lo);
  };
  return { key: play.key, name: play.name, years, rating: proven ? rate(cases[1]!.annual, t) : "unproven", outlay: Math.round(mid.outlay), cases,
    break_even: play.engine === "operate" ? null : Math.max(0, Math.round((mid.outlay - mid.each * years) / (1 - a.sell / 100))), max_price: anchored ? { average: most(t.average), above: most(t.above) } : null, basis, missing };
}

/** Balances the three cases, so a route with a heavy downside doesn't win on its middle figure alone. */
export const score = (o: Option) => o.cases.length ? 0.5 * o.cases[1]!.annual + 0.3 * o.cases[0]!.annual + 0.2 * o.cases[2]!.annual : -9;
export interface Result { rating: Rating; best: string | null; headline: string; options: Option[]; warnings: string[]; targets: Targets }
export function compare(x: Inputs, t: Targets): Result {
  const rank = (o: Option) => (o.rating !== "unproven" ? 2 : o.cases.length ? 1 : 0);
  const options = playsFor(x.family).map((pl) => evaluate(pl, x, t)).sort((a, b) => rank(b) - rank(a) || score(b) - score(a)), top = options[0], best = top && top.rating !== "unproven" ? top : null, warnings: string[] = [];
  if (x.market && x.price < x.market.low * 0.7) warnings.push("The price is far below comparable sales. Find out why before treating it as a bargain.");
  if (best && best.cases[0]!.annual < -0.1) warnings.push(`In the low case the best route loses ${pct(-best.cases[0]!.annual, 0)} a year.`);
  if (x.family === "financial") warnings.push("This may be a regulated investment. A provider's promised return isn't evidence, so no return is worked out.");
  const about = best && pct(best.cases[1]!.annual, 0), term = best && `${best.years} ${best.years === 1 ? "year" : "years"}`;
  const headline = !best ? (top?.cases.length ? `Not proven yet. ${top.name} could return about ${pct(top.cases[1]!.annual, 0)} a year, but key figures aren't confirmed.` : "Not proven yet. There isn't enough evidence to work out a return.")
    : best.rating === "below" ? `Below your target. The best route, ${best.name.toLowerCase()}, returns about ${about} a year over ${term} in the middle case. Your minimum is ${t.average}%.`
    : `${best.rating === "above" ? "Above-average" : "Average"} return on the evidence. ${best.name} returns about ${about} a year over ${term} in the middle case.`;
  return { rating: best?.rating ?? "unproven", best: best?.key ?? null, headline, options, warnings, targets: t };
}
