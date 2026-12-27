// The sums behind a deal folder and the agent's pricing tools. Pure code: the AI supplies sourced figures, never arithmetic.

/** Filled in by the admin for each deal. Anything left blank is shown as still to confirm, never guessed. */
export interface Terms {
  fee_pct?: number; fee_fixed?: number; fee_vat_pct?: number; delivery?: number; other_buying?: number;
  storage_year?: number; insurance_year?: number; servicing_year?: number; selling_pct?: number; min_price?: number;
  deposit?: number; hold_days?: number; seller_price?: number;
  growth_low?: number; growth_mid?: number; growth_high?: number; growth_basis?: string; prepared_by?: string;
}
export interface Company {
  legal_name?: string; company_number?: string; address?: string; email?: string; phone?: string; vat_number?: string; ico_number?: string; track_record?: string;
}
/** Every saved figure is a sensible number or it is dropped. */
export function cleanTerms(raw: unknown): Terms {
  const r = (raw ?? {}) as Record<string, unknown>, out: Record<string, unknown> = {};
  const num = (k: string, min: number, max: number) => { const v = r[k]; if (v === "" || v === null || v === undefined) return; const n = Number(v); if (Number.isFinite(n) && n >= min && n <= max) out[k] = n; };
  for (const k of ["fee_pct", "fee_vat_pct"]) num(k, 0, 100);
  num("selling_pct", 0, 90);
  for (const k of ["fee_fixed", "delivery", "other_buying", "storage_year", "insurance_year", "servicing_year", "min_price", "deposit", "seller_price"]) num(k, 0, 1e9);
  num("hold_days", 0, 365); for (const k of ["growth_low", "growth_mid", "growth_high"]) num(k, -90, 100);
  for (const k of ["growth_basis", "prepared_by"]) if (typeof r[k] === "string" && (r[k] as string).trim()) out[k] = (r[k] as string).trim().slice(0, 600);
  return out as Terms;
}

export type Basis = "sold" | "hammer" | "dealer" | "asking";
export interface Comp { item: string; price: number; currency: string; date: string; basis: Basis; source: number; url?: string }
const WEIGHT: Record<Basis, number> = { sold: 1, hammer: 1, dealer: 0.7, asking: 0.35 };
export const BASIS_NAME: Record<Basis, string> = { sold: "Sold", hammer: "Hammer price, before fees", dealer: "Dealer price", asking: "Asking price, not a sale" };
export const whenOf = (s: string): number => Date.parse(/^\d{4}$/.test(s) ? `${s}-07-01` : /^\d{4}-\d{2}$/.test(s) ? `${s}-15` : s);
/** Rounded for reading: nothing here is known to the pound. */
export const tidy = (n: number) => { const a = Math.abs(n), s = a >= 1_000_000 ? 1000 : a >= 10_000 ? 100 : a >= 1000 ? 10 : 1; return Math.round(n / s) * s; };

export interface Range { low: number; mid: number; high: number; confidence: "High" | "Medium" | "Low"; sales: number; recent: number; used: number; currency: string; notes: string[] }
/** Weighted quartiles: completed sales count most, then dealer prices, then asking prices. A sale's weight halves every two years. */
export function priceRange(all: Comp[], currency = "GBP", now = Date.now()): Range | null {
  const rows = all.filter((c) => c.price > 0 && c.currency === currency && c.basis in WEIGHT).map((c) => {
    const t = whenOf(c.date), months = Number.isFinite(t) ? Math.max(0, (now - t) / (30.44 * 86_400_000)) : null;
    return { p: c.price, basis: c.basis, months, w: WEIGHT[c.basis] * (months === null ? 0.4 : Math.pow(0.5, months / 24)) };
  }).sort((a, b) => a.p - b.p);
  const sold = rows.filter((r) => r.basis === "sold" || r.basis === "hammer");
  if (rows.length < 2 || !sold.length) return null;
  const total = rows.reduce((n, r) => n + r.w, 0);
  const at = (q: number) => { let c = 0; for (const r of rows) { c += r.w; if (c >= q * total - 1e-9) return r.p; } return rows[rows.length - 1]!.p; };
  const low = at(0.25), mid = at(0.5), high = at(0.75), spread = (high - low) / mid, recent = sold.filter((r) => r.months !== null && r.months <= 24).length;
  const notes: string[] = [];
  if (recent < 3) notes.push(`Only ${recent} completed ${recent === 1 ? "sale was" : "sales were"} found in the last two years.`);
  if (sold.length < rows.length) notes.push("Dealer and asking prices are included at a lower weight, because they aren't completed sales.");
  if (rows.some((r) => r.basis === "hammer")) notes.push("Some prices are hammer prices. The buyers paid more once auction fees were added.");
  if (spread > 0.6) notes.push("Prices vary widely, so the items may not be truly alike.");
  return { low: tidy(low), mid: tidy(mid), high: tidy(high), confidence: recent >= 5 && spread <= 0.3 ? "High" : recent >= 3 && spread <= 0.6 ? "Medium" : "Low", sales: sold.length, recent, used: rows.length, currency, notes };
}

export interface Costs { price: number; fee: number | null; feeVat: number | null; delivery: number | null; other: number; buying: number; storage: number | null; insurance: number | null; servicing: number | null; yearly: number; selling: number | null; missing: string[] }
export function costsOf(price: number, t: Terms): Costs {
  const fee = t.fee_pct !== undefined || t.fee_fixed !== undefined ? price * (t.fee_pct ?? 0) / 100 + (t.fee_fixed ?? 0) : null;
  const feeVat = fee !== null && t.fee_vat_pct !== undefined ? fee * t.fee_vat_pct / 100 : null, n = (x?: number) => x ?? null;
  const missing = ([["our fee", fee], ["VAT on our fee", feeVat], ["delivery", n(t.delivery)], ["storage", n(t.storage_year)], ["insurance", n(t.insurance_year)], ["servicing", n(t.servicing_year)], ["selling costs", n(t.selling_pct)]] as [string, number | null][])
    .filter(([, v]) => v === null).map(([k]) => k);
  return { price, fee, feeVat, delivery: n(t.delivery), other: t.other_buying ?? 0, buying: price + (fee ?? 0) + (feeVat ?? 0) + (t.delivery ?? 0) + (t.other_buying ?? 0),
    storage: n(t.storage_year), insurance: n(t.insurance_year), servicing: n(t.servicing_year), yearly: (t.storage_year ?? 0) + (t.insurance_year ?? 0) + (t.servicing_year ?? 0), selling: n(t.selling_pct), missing };
}
export const breakEven = (c: Costs, years: number) => (c.buying + c.yearly * years) / (1 - (c.selling ?? 0) / 100);

export interface Growth { what: string; annual: number; years: number; text: string; source: number }
export interface Point { what: string; value: number; currency: string; date: string; source: number }
export interface Change { what: string; change_pct: number; years: number; to_date: string; source: number }
/** Yearly rates of change from sourced price points and published changes over a stated period. */
export function growthRates(points: Point[], changes: Change[]): Growth[] {
  const out: Growth[] = [], groups = new Map<string, Point[]>();
  for (const p of points) { const k = `${p.what.toLowerCase()}|${p.currency}`; groups.set(k, [...(groups.get(k) ?? []), p]); }
  for (const g of groups.values()) {
    const s = g.filter((p) => p.value > 0 && Number.isFinite(whenOf(p.date))).sort((a, b) => whenOf(a.date) - whenOf(b.date)), a = s[0], b = s[s.length - 1];
    const years = a && b ? (whenOf(b.date) - whenOf(a.date)) / 31_557_600_000 : 0;
    if (a && b && years >= 1) out.push({ what: a.what, years: Math.round(years * 10) / 10, annual: Math.pow(b.value / a.value, 1 / years) - 1, source: b.source, text: `${a.date} to ${b.date}` });
  }
  for (const c of changes) if (c.years >= 1 && c.years <= 30 && c.change_pct > -100) out.push({ what: c.what, years: c.years, annual: Math.pow(1 + c.change_pct / 100, 1 / c.years) - 1, source: c.source, text: `${c.change_pct}% over ${c.years} ${c.years === 1 ? "year" : "years"}${c.to_date ? ` to ${c.to_date}` : ""}` });
  return out;
}

export interface Case { name: "Low" | "Middle" | "High"; rate: number; years: { year: number; sale: number; received: number; spent: number; net: number; total: number; annual: number | null }[] }
export interface Forecast { cases: Case[]; start: number; startBasis: string; how: string[]; own: boolean }
const CAP = 0.12, median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2; };
/** Null when there isn't enough evidence. A forecast always includes a falling case and never extends an exceptional rise. */
export function forecast(price: number, t: Terms, rates: Growth[], range: Range | null): Forecast | null {
  let low: number, mid: number, high: number; const how: string[] = [], own = t.growth_low !== undefined && t.growth_mid !== undefined && t.growth_high !== undefined;
  if (own) {
    [low, mid, high] = [t.growth_low!, t.growth_mid!, t.growth_high!].sort((a, b) => a - b).map((x) => x / 100) as [number, number, number];
    how.push(`The yearly rates were set by ${t.prepared_by || "the person who prepared this folder"}.${t.growth_basis ? ` Their basis: ${t.growth_basis}` : " No basis was recorded."}`);
  } else {
    const usable = rates.filter((r) => r.years >= 2);
    if (usable.length < 2) return null;
    const a = usable.map((r) => r.annual), m = median(a);
    mid = Math.min(Math.max(m, -CAP), CAP / 2); low = Math.min(Math.min(...a), -0.05); high = Math.min(Math.max(Math.max(...a), mid), CAP);
    how.push(`The middle rate is the midpoint of ${usable.length} sourced price changes, each over at least two years. It is held between a fall of 12% and a rise of 6% a year.`,
      "The low rate is the weakest of those changes, or a fall of 5% a year if none was worse.", "The high rate is the strongest of those changes, held to 12% a year so an exceptional period isn't assumed to repeat.");
  }
  const start = range && range.currency && range.confidence !== "Low" ? Math.min(range.mid, price) : price, c = costsOf(price, t);
  const startBasis = start < price ? "the midpoint of comparable sales, which is below the purchase price" : "the purchase price";
  const cases = ([["Low", low], ["Middle", mid], ["High", high]] as const).map(([name, rate]): Case => ({ name, rate, years: [1, 3, 5].map((year) => {
    const sale = start * Math.pow(1 + rate, year), received = sale * (1 - (c.selling ?? 0) / 100), spent = c.buying + c.yearly * year;
    // The profit is taken from the rounded figures, so a reader who checks the row gets the same answer.
    return { year, sale: tidy(sale), received: tidy(received), spent: tidy(spent), net: tidy(received) - tidy(spent), total: spent > 0 ? received / spent - 1 : 0, annual: received > 0 && spent > 0 ? Math.pow(received / spent, 1 / year) - 1 : null };
  }) }));
  return { cases, start, startBasis, how, own };
}
export const pct = (n: number, d = 1) => `${n < 0 ? "-" : ""}${Math.abs(n * 100).toFixed(d).replace(/\.0$/, "")}%`;
