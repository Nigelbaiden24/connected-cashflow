// FlowPulse's own record of prices worldwide. Prices the agent has confirmed on an opened page are kept as facts with a link,
// so later work can see how a model has moved and where it sells for less. Only during a request, never in the background.
import { clean, numbersIn, publicHttps } from "../dealPackage/content.ts";
import { priceRange, whenOf, type Basis } from "../dealPackage/finance.ts";
import { get, isoOf, nameOf, r1, WEB } from "../xray/countries.ts";

export const PRICES_MISSING = "The price database isn't set up yet: database update 20261227090000 needs applying.";
export const notSetUp = (m: string) => /relation|does not exist|schema cache|could not find the table/i.test(m);
/** Paid databases whose terms don't allow their figures to be stored. More can be added in platform_config, key price_store. */
const OFF = ["artnet.com", "artprice.com", "mutualart.com", "liv-ex.com", "watchcharts.com", "costar.com"];
const text = (v: unknown, n: number) => clean(v).slice(0, n), hostOf = (u: string) => new URL(u).hostname.replace(/^www\./, "");
export const wordsOf = (s: string) => [...new Set(clean(s).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter((w) => w.length > 2 || /\d/.test(w)))];
export interface Row { category: string; item: string; model: string | null; condition: string | null; country: string | null; size: number | null; price: number; currency: string; price_gbp: number; basis: Basis; priced_on: string | null; source_url: string; source_host: string; fingerprint: string; id?: string }

/** Pounds for one unit of a currency at the time of a sale, from monthly rates. */
export async function ratesOf(cur: string): Promise<((date: string | null) => number | null) | null> {
  if (cur === "GBP") return () => 1;
  const d = (await get(`https://query1.finance.yahoo.com/v8/finance/chart/${cur}GBP=X?period1=1072915200&period2=${Math.floor(Date.now() / 1000)}&interval=1mo`, WEB))?.chart?.result?.[0], t = (d?.timestamp ?? []) as number[], p = (d?.indicators?.quote?.[0]?.close ?? []) as (number | null)[], pts = t.flatMap((v, i) => (p[i] ? [[v * 1000, p[i]!] as const] : [])); if (!pts.length) return null;
  return (date) => { const at = date ? whenOf(date) : NaN; if (!Number.isFinite(at)) return pts.at(-1)![1]; if (at < pts[0]![0]) return null; return pts.reduce((a, b) => (Math.abs(b[0] - at) < Math.abs(a[0] - at) ? b : a))[1]; };
}
/** Only what the opened page bears out: the price, a word of the item's name, and the year if one is given. */
export function confirmed(s: any, category: string, page: string | null): Omit<Row, "price_gbp"> | null {
  const url = publicHttps(s?.url), price = Number(s?.price), currency = String(s?.currency ?? "").toUpperCase(), item = text(s?.item, 160); if (!url || !page || !(price > 0) || !/^[A-Z]{3}$/.test(currency) || item.length < 4 || !["sold", "hammer", "dealer", "asking"].includes(s?.basis) || !numbersIn(page).has(String(price))) return null;
  const low = page.toLowerCase(); if (!wordsOf(item).some((w) => low.includes(w))) return null;
  const date = String(s?.date ?? "").slice(0, 10), year = date.slice(0, 4), priced_on = /^\d{4}(-\d\d){0,2}$/.test(date) && page.includes(year) ? date : null, iso = isoOf(s?.country), model = text(s?.model, 80) || null;
  return { category, item, model, condition: text(s?.condition, 60) || null, country: iso ? nameOf(iso) : null, size: Number(s?.size) > 0 ? Number(s.size) : null, price, currency, basis: s.basis, priced_on, source_url: url, source_host: hostOf(url), fingerprint: [url, price, currency, priced_on ?? "", wordsOf(item).sort().join("-")].join("|").slice(0, 700) };
}

const mid = (l: number[]) => { const s = [...l].sort((a, b) => a - b); return Math.round((s[(s.length - 1) >> 1]! + s[s.length >> 1]!) / 2); };
/** What the saved prices show: range, countries and years. Asking prices never count as sales. */
export function pictureOf(rows: Row[], now = Date.now()) {
  const sold = rows.filter((r) => r.basis === "sold" || r.basis === "hammer"), group = (f: (r: Row) => string | null) => { const m = new Map<string, number[]>(); for (const r of sold) { const k = f(r); if (k) m.set(k, [...(m.get(k) ?? []), r.price_gbp]); } return [...m]; };
  const range = priceRange(rows.map((r) => ({ item: r.item, price: r.price_gbp, currency: "GBP", date: r.priced_on ?? "", basis: r.basis, source: 0 })), "GBP", now), years = group((r) => r.priced_on?.slice(0, 4) ?? null).filter(([, l]) => l.length >= 3).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([year, l]) => ({ year, sales: l.length, middle_gbp: mid(l) })), a = years[0], b = years.at(-1), gap = a && b ? Number(b.year) - Number(a.year) : 0;
  return { completed_sales: sold.length, other_prices: rows.length - sold.length, range_gbp: range && range.sales >= 3 ? { low: range.low, middle: range.mid, high: range.high, confidence: range.confidence } : null, by_country: group((r) => r.country).map(([country, l]) => ({ country, sales: l.length, middle_gbp: mid(l) })).sort((x, y) => x.middle_gbp - y.middle_gbp), by_year: years, ...(gap >= 1 ? { change_a_year_pct: r1((Math.pow(b!.middle_gbp / a!.middle_gbp, 1 / gap) - 1) * 100) } : {}) };
}

export class PriceStore {
  private off: Promise<string[]> | null = null; private rates = new Map<string, Promise<((d: string | null) => number | null) | null>>();
  constructor(private sb: any, private userId: string) {}
  private blocked() { return this.off ??= (async () => { const { data } = await this.sb.from("platform_config").select("value").eq("key", "price_store").maybeSingle().then((r: any) => r, () => ({ data: null })), more = data?.value?.hosts_off; return data?.value?.off === true ? ["*"] : [...OFF, ...(Array.isArray(more) ? more.map(String) : [])]; })(); }
  /** Keeps the prices in a finished pricing step. Never gets in the way of the step itself. */
  async keep(category: string, given: any[], pageText: (u: string) => string | null): Promise<number> {
    try {
      const off = await this.blocked(); if (off[0] === "*" || !category) return 0;
      const ok = (given ?? []).slice(0, 25).flatMap((s) => { const u = publicHttps(s?.url), r = confirmed(s, category, u ? pageText(u) : null); return r && !off.some((h) => r.source_host === h || r.source_host.endsWith(`.${h}`)) ? [r] : []; }), rows: Row[] = [];
      for (const r of ok) { if (!this.rates.has(r.currency)) this.rates.set(r.currency, ratesOf(r.currency)); const f = await this.rates.get(r.currency)!, rate = f?.(r.priced_on); if (rate) rows.push({ ...r, price_gbp: Math.round(r.price * rate * 100) / 100 }); }
      if (!rows.length) return 0; const { data, error } = await this.sb.from("price_records").upsert(rows.map((r) => ({ ...r, created_by: this.userId })), { onConflict: "fingerprint", ignoreDuplicates: true }).select("id"); return error ? 0 : (data ?? []).length;
    } catch { return 0; }
  }
  async find(a: any): Promise<{ rows: Row[] } | { error: string }> {
    const words = wordsOf(String(a?.words ?? "")).slice(0, 6); let q = this.sb.from("price_records").select("*"); if (a?.category) q = q.eq("category", String(a.category)); for (const w of words) q = q.or(`item.ilike.*${w}*,model.ilike.*${w}*`);
    if (!words.length && !a?.category) return { error: "Give a category or words." }; const { data, error } = await q.order("created_at", { ascending: false }).limit(300); return error ? { error: notSetUp(error.message) ? PRICES_MISSING : error.message } : { rows: data as Row[] };
  }
  /** The saved record for a model. Its lines count as read, so they can be used in an X-ray with their own links. */
  async memory(a: any, record: (u: string, t: string) => void): Promise<any> {
    const got = await this.find(a); if ("error" in got) return got; const rows = got.rows; if (!rows.length) return { saved: 0, note: "Nothing is saved for this yet. Sales confirmed in this request will be kept." };
    const by = [...rows].sort((x, y) => (y.priced_on ?? "").localeCompare(x.priced_on ?? "")); for (const r of by.slice(0, 40)) record(r.source_url, `From our own price records. ${r.item}. ${r.basis}: ${r.currency} ${r.price}${r.priced_on ? `, ${r.priced_on}` : ""}${r.country ? `, ${r.country}` : ""}${r.condition ? `, ${r.condition}` : ""}.`);
    return { saved: rows.length, ...pictureOf(rows), latest: by.slice(0, 15).map((r) => ({ item: r.item, model: r.model, condition: r.condition, price: r.price, currency: r.currency, price_gbp: Math.round(r.price_gbp), basis: r.basis, date: r.priced_on, country: r.country, size: r.size, url: r.source_url })), notes: ["Pounds at the exchange rate when each was sold.", "These are the sales we happened to find, not the whole market. Check they match the item in version, condition and papers.", ...(rows.length < 10 ? ["Too few yet to show a trend."] : [])] };
  }
}
