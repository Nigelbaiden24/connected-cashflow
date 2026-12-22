// Deal maths for an opportunity added by hand. Pure code (no Deno or browser APIs), shared by the opportunity-from-notes
// function and the admin's review screen (a copy lives in the Stanford Berkswell project at src/flowpulse/shared/dealMaths.ts).
// The AI only reads figures out of the admin's notes and the pages they link; every yield, multiple and payback is worked out here.

export type Role =
  | "purchase_price" | "asking_price" | "valuation" | "minimum_investment" | "deposit" | "loan" | "interest_rate"
  | "buying_costs" | "works_cost" | "end_value" | "rent" | "nightly_rate" | "occupancy" | "other_income" | "running_costs"
  | "revenue" | "ebitda" | "net_profit" | "stated_return" | "other";
export type Period = "one_off" | "year" | "month" | "week" | "night";

export const ROLES: { role: Role; label: string; pct?: true }[] = [
  { role: "purchase_price", label: "Price to buy" }, { role: "asking_price", label: "Asking price" }, { role: "valuation", label: "Valuation" },
  { role: "minimum_investment", label: "Minimum investment" }, { role: "deposit", label: "Deposit" }, { role: "loan", label: "Loan or mortgage" },
  { role: "interest_rate", label: "Interest rate", pct: true }, { role: "buying_costs", label: "Buying costs (fees, tax)" }, { role: "works_cost", label: "Works or refurbishment" },
  { role: "end_value", label: "Value after works or resale value" }, { role: "rent", label: "Rent" }, { role: "nightly_rate", label: "Nightly rate" },
  { role: "occupancy", label: "Occupancy", pct: true }, { role: "other_income", label: "Other income" }, { role: "running_costs", label: "Running costs" },
  { role: "revenue", label: "Revenue (turnover)" }, { role: "ebitda", label: "EBITDA" }, { role: "net_profit", label: "Net profit" },
  { role: "stated_return", label: "Return stated by the seller", pct: true }, { role: "other", label: "Other figure" },
];
export const PCT_ROLES = new Set<Role>(ROLES.filter((r) => r.pct).map((r) => r.role));
export const roleLabel = (r: Role) => ROLES.find((x) => x.role === r)?.label ?? "Figure";

/** One figure. `source` 0 is the admin's own notes, 1+ the linked pages in order. A figure the admin typed or corrected has by_admin. */
export interface Figure {
  id: string; label: string; role: Role; amount: number; currency: string; period: Period;
  quote?: string; source?: number; by_admin?: boolean;
}
export interface MathsRow { key: string; label: string; value: number; unit: "money" | "pct" | "years" | "x"; currency?: string; how: string }
export interface Maths { rows: MathsRow[]; notes: string[]; sensitivity: string[] }

const SYMBOL: Record<string, string> = { GBP: "£", USD: "$", EUR: "€" };
export function money(n: number, currency = "GBP"): string {
  const s = SYMBOL[currency], abs = Math.abs(n), v = abs >= 100 ? Math.round(abs).toLocaleString("en-GB") : abs.toLocaleString("en-GB", { maximumFractionDigits: 2 });
  return `${n < 0 ? "-" : ""}${s ?? ""}${v}${s ? "" : ` ${currency}`}`;
}
const pc = (n: number) => `${(Math.round(n * 1000) / 10).toLocaleString("en-GB")}%`;
const yrs = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString("en-GB")} years`;
export function showRow(r: MathsRow): string {
  return r.unit === "money" ? money(r.value, r.currency) : r.unit === "pct" ? pc(r.value) : r.unit === "years" ? yrs(r.value) : `${(Math.round(r.value * 10) / 10).toLocaleString("en-GB")}x`;
}

const PER_YEAR: Record<Exclude<Period, "night" | "one_off">, number> = { year: 1, month: 12, week: 52 };
const WORD: Record<Period, string> = { one_off: "", year: " a year", month: " a month", week: " a week", night: " a night" };

/** Works out every measure the figures allow. Only figures in the price's currency are combined; anything else is named in notes. */
export function computeMaths(all: Figure[]): Maths {
  const good = all.filter((f) => Number.isFinite(f.amount) && f.amount > 0);
  const priceFig = good.find((f) => f.role === "purchase_price") ?? good.find((f) => f.role === "asking_price");
  const currency = priceFig?.currency ?? good.find((f) => !PCT_ROLES.has(f.role))?.currency ?? "GBP";
  const notes: string[] = [], rows: MathsRow[] = [];
  const skipped = good.filter((f) => !PCT_ROLES.has(f.role) && f.currency !== currency);
  if (skipped.length) notes.push(`Left out of the sums because they are in another currency: ${skipped.map((f) => f.label).join(", ")}.`);
  const figs = good.filter((f) => PCT_ROLES.has(f.role) || f.currency === currency);
  const of = (role: Role) => figs.filter((f) => f.role === role);
  const pctOf = (role: Role) => of(role)[0]?.amount;
  const m = (n: number) => money(n, currency);
  const occupancy = pctOf("occupancy");

  /** A yearly amount and how it was reached, or null when it can't be worked out. */
  const yearly = (f: Figure): { v: number; how: string } | null => {
    if (f.period === "one_off") return null;
    if (f.period === "night") {
      if (!occupancy) { notes.push(`${f.label}: a nightly figure needs an occupancy rate before it can count as yearly income.`); return null; }
      const nights = Math.round((365 * occupancy) / 100);
      return { v: f.amount * nights, how: `${m(f.amount)} a night × ${nights} nights (${occupancy}% of the year)` };
    }
    const k = PER_YEAR[f.period];
    return { v: f.amount * k, how: k === 1 ? `${m(f.amount)} a year` : `${m(f.amount)}${WORD[f.period]} × ${k}` };
  };
  const sumYearly = (roles: Role[]) => {
    const parts = figs.filter((f) => roles.includes(f.role)).map(yearly).filter((x): x is { v: number; how: string } => !!x);
    return parts.length ? { v: parts.reduce((a, b) => a + b.v, 0), how: parts.map((p) => p.how).join(" + ") } : null;
  };
  const sumOnce = (role: Role) => of(role).filter((f) => f.period === "one_off").reduce((a, b) => a + b.amount, 0);

  const price = priceFig && priceFig.currency === currency ? priceFig.amount : 0;
  const buying = sumOnce("buying_costs"), works = sumOnce("works_cost");
  const total = price ? price + buying + works : 0;
  if (price && (buying || works)) rows.push({ key: "total_cost", label: "Total cost to buy", value: total, unit: "money", currency, how: [m(price) + " price", buying && `${m(buying)} buying costs`, works && `${m(works)} works`].filter(Boolean).join(" + ") });

  const income = sumYearly(["rent", "nightly_rate", "other_income"]);
  const loan = sumOnce("loan"), rate = pctOf("interest_rate");
  const interest = loan && rate ? (loan * rate) / 100 : 0;
  const running = sumYearly(["running_costs"]);
  if (income) rows.push({ key: "income", label: "Income a year", value: income.v, unit: "money", currency, how: income.how });
  if (income && price) rows.push({ key: "gross_yield", label: "Gross yield", value: income.v / price, unit: "pct", how: `${m(income.v)} a year ÷ ${m(price)} price` });
  if (interest) rows.push({ key: "interest", label: "Interest a year", value: interest, unit: "money", currency, how: `${m(loan)} loan × ${rate}%` });
  const costs = (running?.v ?? 0) + interest;
  let net = 0;
  if (income && (running || interest)) {
    net = income.v - costs;
    rows.push({ key: "net_income", label: "Net income a year", value: net, unit: "money", currency, how: `${m(income.v)} income − ${m(costs)} costs` });
    if (total) rows.push({ key: "net_yield", label: "Net yield on total cost", value: net / total, unit: "pct", how: `${m(net)} ÷ ${m(total)}` });
  } else if (income) notes.push("No running costs were given, so only the gross yield is shown. Net figures need costs.");
  if (loan && price) rows.push({ key: "ltv", label: "Loan to value", value: loan / price, unit: "pct", how: `${m(loan)} loan ÷ ${m(price)} price` });
  if (loan && total && total > loan) {
    const cash = total - loan;
    rows.push({ key: "cash_in", label: "Your own money in", value: cash, unit: "money", currency, how: `${m(total)} total cost − ${m(loan)} loan` });
    if (net) rows.push({ key: "cash_on_cash", label: "Return on your own money", value: net / cash, unit: "pct", how: `${m(net)} net a year ÷ ${m(cash)}` });
  }
  if (net > 0 && total) {
    const own = loan && total > loan ? total - loan : total;
    rows.push({ key: "payback", label: own < total ? "Years to earn back your own money" : "Years to earn back the cost", value: own / net, unit: "years", how: `${m(own)} ÷ ${m(net)} a year` });
  }

  const end = of("end_value")[0]?.amount;
  if (end && total) {
    rows.push({ key: "profit_on_sale", label: "Profit if sold at that value", value: end - total, unit: "money", currency, how: `${m(end)} − ${m(total)} total cost (before selling costs and tax)` });
    rows.push({ key: "return_on_sale", label: "Return on total cost", value: (end - total) / total, unit: "pct", how: `${m(end - total)} ÷ ${m(total)}` });
  }

  const revenue = sumYearly(["revenue"]), ebitda = sumYearly(["ebitda"]), profit = sumYearly(["net_profit"]);
  if (ebitda && price) rows.push({ key: "ebitda_multiple", label: "Price as a multiple of EBITDA", value: price / ebitda.v, unit: "x", how: `${m(price)} ÷ ${m(ebitda.v)} EBITDA` });
  if (revenue && price) rows.push({ key: "revenue_multiple", label: "Price as a multiple of revenue", value: price / revenue.v, unit: "x", how: `${m(price)} ÷ ${m(revenue.v)} revenue` });
  if (revenue && ebitda) rows.push({ key: "ebitda_margin", label: "EBITDA margin", value: ebitda.v / revenue.v, unit: "pct", how: `${m(ebitda.v)} ÷ ${m(revenue.v)}` });
  if (profit && price) {
    rows.push({ key: "earnings_yield", label: "Profit as a share of the price", value: profit.v / price, unit: "pct", how: `${m(profit.v)} net profit ÷ ${m(price)}` });
    rows.push({ key: "profit_payback", label: "Years of profit to repay the price", value: price / profit.v, unit: "years", how: `${m(price)} ÷ ${m(profit.v)} a year` });
  }
  const stated = pctOf("stated_return");
  if (stated) notes.push(`The seller states a return of ${stated}%. That is their figure, not one worked out here.`);

  const sensitivity: string[] = [];
  if (income && total && (running || interest)) {
    const lowIncome = (income.v * 0.9 - costs) / total, highCosts = (income.v - costs * 1.1) / total;
    sensitivity.push(`If income is 10% lower, the net yield falls to ${pc(lowIncome)}.`, `If costs are 10% higher, the net yield falls to ${pc(highCosts)}.`);
    if (net > 0) sensitivity.push(`Income can fall by ${pc(net / income.v)} before the deal stops covering its costs.`);
  }
  if (end && total) sensitivity.push(`If it sells for 10% less (${m(end * 0.9)}), the profit is ${m(end * 0.9 - total)}.`);
  if (ebitda && price) sensitivity.push(`If EBITDA is 20% lower, the price is ${(Math.round((price / (ebitda.v * 0.8)) * 10) / 10).toLocaleString("en-GB")}x earnings.`);
  return { rows, notes: [...new Set(notes)], sensitivity };
}

/** Text with whitespace, quote marks and case evened out, so a quote can be found in its source. */
export const plain = (s: string) => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, " ").trim().toLowerCase();
/** Every number written in a piece of text, read the way people write money: "250k", "£1.2m", "18,000". */
export function numbersIn(text: string): number[] {
  const out: number[] = [];
  for (const mm of text.matchAll(/(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*(k|m|mn|bn|thousand|million|billion)?\b/gi)) {
    const n = parseFloat(mm[1]!.replace(/,/g, "")), unit = (mm[2] ?? "").toLowerCase();
    const k = unit === "k" || unit === "thousand" ? 1e3 : unit === "m" || unit === "mn" || unit === "million" ? 1e6 : unit === "bn" || unit === "billion" ? 1e9 : 1;
    if (Number.isFinite(n)) { out.push(n * k); if (k !== 1) out.push(n); }
  }
  return out;
}
/** The figure is backed by its source: the quote is really there and holds the amount. Figures the admin typed are always kept. */
export function backedBy(f: Figure, sources: string[]): boolean {
  if (f.by_admin) return true;
  const i = Number(f.source), q = plain(String(f.quote ?? ""));
  if (!Number.isInteger(i) || i < 0 || i >= sources.length || q.length < 3 || !plain(sources[i]!).includes(q)) return false;
  return numbersIn(q).some((n) => Math.abs(n - f.amount) <= Math.max(0.005, Math.abs(f.amount) * 0.0001));
}
