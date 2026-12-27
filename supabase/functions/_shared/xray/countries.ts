// Any country in the world: rates, inflation, growth, property prices, rule of law and currency, from the World Bank and the
// Bank for International Settlements. Free, no AI, and only when asked.
export interface Io { record: (url: string, text: string) => void; meet: (text: string) => void }
export const UA = { "User-Agent": "FlowPulse research client", Accept: "application/json" }, WEB = { "User-Agent": "Mozilla/5.0", Accept: "application/json" };
export const get = async (url: string, headers: Record<string, string> = UA, ms = 20_000): Promise<any> => { try { const r = await fetch(url, { headers, signal: AbortSignal.timeout(ms) }); return r.ok ? await r.json() : null; } catch { return null; } };
export const r1 = (n: number) => Math.round(n * 10) / 10;
export const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

const EURO = new Set("AT BE HR CY EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES BG".split(" "));
const MONEY: Record<string, string> = { GB: "GBP", US: "USD", JP: "JPY", CH: "CHF", AE: "AED", SA: "SAR", QA: "QAR", KW: "KWD", BH: "BHD", OM: "OMR", HK: "HKD", SG: "SGD", CN: "CNY", IN: "INR", AU: "AUD", NZ: "NZD", CA: "CAD", KR: "KRW", TW: "TWD", TH: "THB", MY: "MYR", ID: "IDR", PH: "PHP", VN: "VND", BR: "BRL", MX: "MXN", CL: "CLP", CO: "COP", PE: "PEN", AR: "ARS", ZA: "ZAR", EG: "EGP", NG: "NGN", KE: "KES", MA: "MAD", GH: "GHS", BW: "BWP", NA: "NAD", ZM: "ZMW", ZW: "ZWG", MZ: "MZN", TZ: "TZS", UG: "UGX", RW: "RWF", ET: "ETB", MW: "MWK", CI: "XOF", SN: "XOF", TN: "TND", DZ: "DZD", TR: "TRY", IL: "ILS", PL: "PLN", CZ: "CZK", HU: "HUF", RO: "RON", SE: "SEK", NO: "NOK", DK: "DKK", IS: "ISK", PK: "PKR", BD: "BDT", LK: "LKR", MU: "MUR", GE: "GEL", KZ: "KZT", PA: "USD", EC: "USD", MC: "EUR", ME: "EUR", AD: "EUR" };
export const currencyOfCountry = (iso: string) => (EURO.has(iso) ? "EUR" : MONEY[iso] ?? null);
/** The country whose inflation and rates go with a currency. XM is the euro area. */
export const countryOfCurrency = (cur: string) => (cur === "EUR" ? "XM" : cur === "USD" ? "US" : Object.keys(MONEY).find((k) => MONEY[k] === cur) ?? null);
const ALIAS: Record<string, string> = { uk: "GB", britain: "GB", "great britain": "GB", england: "GB", scotland: "GB", wales: "GB", usa: "US", america: "US", uae: "AE", dubai: "AE", "abu dhabi": "AE", korea: "KR", "hong kong": "HK", turkey: "TR", "czech republic": "CZ", "euro area": "XM", eurozone: "XM", "ivory coast": "CI", "cote d'ivoire": "CI" };
let names: Map<string, string> | null = null;
/** ISO code from a country's name or code, or null. */
export function isoOf(v: unknown): string | null {
  const s = String(v ?? "").trim().toLowerCase(); if (!s) return null; if (ALIAS[s]) return ALIAS[s]!;
  const show = new Intl.DisplayNames(["en"], { type: "region" });
  if (!names) { names = new Map(); for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const c = String.fromCharCode(a, b), n = show.of(c); if (n && n !== c) names.set(n.toLowerCase(), names.get(n.toLowerCase()) ?? c); } }
  if (/^[a-z]{2}$/.test(s)) { const c = s.toUpperCase(); return c === "XM" || show.of(c) !== c ? c : null; }
  return names.get(s) ?? null;
}
export const nameOf = (iso: string) => (iso === "XM" ? "Euro area" : iso === "HK" ? "Hong Kong" : iso === "MO" ? "Macau" : new Intl.DisplayNames(["en"], { type: "region" }).of(iso) ?? iso);

/** The single file inside a zip. */
export async function unzip(b: Uint8Array): Promise<string> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error("Not a zip file");
  const dir = v.getUint32(e + 16, true), size = v.getUint32(dir + 20, true), at = v.getUint32(dir + 42, true), from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
  return await new Response(new Blob([b.slice(from, from + size)]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
}
export function csvRow(l: string): string[] {
  const out: string[] = []; let cur = "", q = false;
  for (let i = 0; i < l.length; i++) { const c = l[i]!; if (c === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (c === "," && !q) { out.push(cur); cur = ""; } else cur += c; }
  out.push(cur); return out;
}
const files = new Map<string, Promise<string[] | null>>();
const bis = (f: string) => { if (!files.has(f)) files.set(f, (async () => { try { const r = await fetch(`https://data.bis.org/static/bulk/${f}_csv_col.zip`, { headers: UA, signal: AbortSignal.timeout(30_000) }); if (!r.ok) throw new Error(String(r.status)); return (await unzip(new Uint8Array(await r.arrayBuffer()))).split(/\r?\n/); } catch { files.delete(f); return null; } })()); return files.get(f)!; };
export interface Dated { value: number; date: string }
/** The latest value, and one a number of columns earlier, in the row whose first columns match. */
export function lastOf(lines: string[], match: Record<string, string>, back = 0): { now: Dated; then: Dated | null } | null {
  const head = csvRow(lines[0] ?? ""), at = Object.entries(match).map(([k, v]) => [head.indexOf(k), v] as const), start = `${match.FREQ},`;
  for (const l of lines) {
    if (!l.startsWith(start) || !l.slice(0, 60).includes(`,${match.REF_AREA},`)) continue;
    const c = csvRow(l); if (!at.every(([i, v]) => c[i] === v)) continue;
    const point = (i: number): Dated | null => (/^\d{4}/.test(head[i] ?? "") && c[i] && Number.isFinite(Number(c[i])) ? { value: Number(c[i]), date: head[i]! } : null);
    for (let i = head.length - 1; i > 0; i--) { const p = point(i); if (p) return { now: p, then: back ? point(i - back) : null }; if (!/^\d{4}/.test(head[i] ?? "")) return null; }
  }
  return null;
}

const WB = { inflation: "FP.CPI.TOTL.ZG", growth: "NY.GDP.MKTP.KD.ZG", law: "GOV_WGI_RL.EST", stability: "GOV_WGI_PV.EST" };
async function worldBank(iso: string, series: string, n = 1): Promise<Dated[]> {
  const d = await get(`https://api.worldbank.org/v2/country/${iso === "XM" ? "EMU" : iso}/indicator/${series}?format=json&mrnev=${n}&per_page=${n}`);
  return ((d?.[1] ?? []) as any[]).filter((x) => isNum(x.value)).map((x) => ({ value: x.value, date: String(x.date) }));
}
/** Average inflation over ten years: steadier than one year's figure for long-term sums. */
export async function longInflation(iso: string): Promise<number | null> { const l = await worldBank(iso, WB.inflation, 10); return l.length >= 5 ? r1(l.reduce((s, x) => s + x.value, 0) / l.length) : null; }
export async function ruleOfLaw(iso: string): Promise<number | null> { return (await worldBank(iso, WB.law))[0]?.value ?? null; }
/** Our allowance for weaker legal protection, in points a year. An assumption, always shown. */
export const countryPremium = (law: number | null) => (law === null ? 2 : r1(Math.max(0, Math.min(5, (1 - law) * 2))));

export interface Country { iso: string; country: string; policy_rate: Dated | null; inflation: Dated | null; growth: Dated | null; property_year_pct: Dated | null; property_five_years_real_pct: number | null; rule_of_law: Dated | null; stability: Dated | null; currency: string | null; currency_year_pct: number | null; extra_return_for_country_risk: number }
const closes = (d: any) => ((d?.chart?.result?.[0]?.indicators?.quote?.[0]?.close ?? []) as unknown[]).filter((x): x is number => isNum(x) && x > 0);
export async function countryFacts(iso: string, io: Io): Promise<Country> {
  const area = EURO.has(iso) ? "XM" : iso, cur = currencyOfCountry(iso) ?? (iso === "XM" ? "EUR" : null);
  const [rates, homes, inf, gdp, law, stable, fx] = await Promise.all([bis("WS_CBPOL"), bis("WS_SPP"), worldBank(iso, WB.inflation), worldBank(iso, WB.growth), worldBank(iso, WB.law), worldBank(iso, WB.stability), cur && cur !== "GBP" ? get(`https://query1.finance.yahoo.com/v8/finance/chart/${cur}GBP=X?range=1y&interval=1wk`, WEB) : null]);
  const rate = rates ? lastOf(rates, { FREQ: "D", REF_AREA: area })?.now ?? null : null, year = homes ? lastOf(homes, { FREQ: "Q", REF_AREA: iso, VALUE: "N", UNIT_MEASURE: "771" })?.now ?? null : null, real = homes ? lastOf(homes, { FREQ: "Q", REF_AREA: iso, VALUE: "R", UNIT_MEASURE: "628" }, 20) : null;
  let p = closes(fx); if (p.length <= 40 && cur && cur !== "GBP") p = closes(await get(`https://query1.finance.yahoo.com/v8/finance/chart/GBP${cur}=X?range=1y&interval=1wk`, WEB)).map((x) => 1 / x);
  const at = `https://data.worldbank.org/country/${iso === "XM" ? "XC" : iso}`;
  const out: Country = { iso, country: nameOf(iso), policy_rate: rate, inflation: inf[0] ?? null, growth: gdp[0] ?? null, property_year_pct: year && { ...year, value: r1(year.value) }, property_five_years_real_pct: real?.then ? r1((real.now.value / real.then.value - 1) * 100) : null, rule_of_law: law[0] ?? null, stability: stable[0] ?? null, currency: cur, currency_year_pct: p.length > 40 ? r1((p.at(-1)! / p[0]! - 1) * 100) : null, extra_return_for_country_risk: countryPremium(law[0]?.value ?? null) };
  const say = (l: string, x: Dated | null, u = "%") => (x ? `${l}: ${r1(x.value)}${u} (${x.date})` : "");
  io.record(at, [out.country, say("Inflation over a year", out.inflation), say("Economic growth over a year", out.growth), say("Rule of law, from -2.5 to 2.5", out.rule_of_law, ""), say("Political stability, from -2.5 to 2.5", out.stability, "")].filter(Boolean).join("\n"));
  if (rate) io.record("https://data.bis.org/topics/CBPOL", say(`${nameOf(area)} central bank rate`, rate));
  if (year) io.record("https://data.bis.org/topics/RPP", `${say(`${out.country} home prices over a year`, year)}${out.property_five_years_real_pct === null ? "" : `\n${out.country} home prices over five years after inflation: ${out.property_five_years_real_pct}%`}`);
  return out;
}
const page = async (url: string) => { try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20_000) }); return r.ok ? await r.text() : ""; } catch { return ""; } };
const EU: Record<string, string> = { EUR: "DE", SEK: "SE", DKK: "DK", PLN: "PL", CZK: "CZ", HUF: "HU", RON: "RO" };
export const HAS_TEN_YEAR = new Set([...Object.keys(EU), "GBP", "JPY"]);
/** The latest ten-year government yield from the official source, for the currencies that have a free one. */
export async function tenYear(cur: string): Promise<{ pct: number; source: string } | null> {
  const ok = (v: unknown, source: string) => { const n = Number(v); return v !== undefined && v !== "" && Number.isFinite(n) && n > -2 && n < 25 ? { pct: n, source } : null; };
  if (EU[cur]) { const d = await get(`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/irt_lt_mcby_m?lastTimePeriod=2&geo=${EU[cur]}`), v = d?.value ?? {}; return ok(v["1"] ?? v["0"], cur === "EUR" ? "the ten-year German government yield, from Eurostat, as the safest in euros" : `the ten-year ${cur} government yield, from Eurostat`); }
  if (cur === "GBP") { const d = new Date(Date.now() - 21 * 86_400_000), M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], l = csvRows(await page(`https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes&Datefrom=${String(d.getUTCDate()).padStart(2, "0")}/${M[d.getUTCMonth()]}/${d.getUTCFullYear()}&Dateto=now&SeriesCodes=IUDMNPY&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N`)).filter((r) => /^\d\d \w{3} \d{4}$/.test(r[0] ?? "")); return ok(l.at(-1)?.[1], "the ten-year UK government yield, from the Bank of England"); }
  if (cur === "JPY") { const l = csvRows(await page("https://www.mof.go.jp/english/policy/jgbs/reference/interest_rate/jgbcme.csv")), i = l.find((r) => r.includes("10Y"))?.indexOf("10Y") ?? -1; return i < 0 ? null : ok(l.filter((r) => /^\d{4}\//.test(r[0] ?? "")).at(-1)?.[i], "the ten-year Japanese government yield, from its Ministry of Finance"); }
  return null;
}
const csvRows = (t: string) => t.split(/\r?\n/).filter(Boolean).map(csvRow);
export async function countryProfile(a: any, io: Io) {
  const asked = (Array.isArray(a?.countries) ? a.countries : []).slice(0, 4), known = asked.map((c: unknown) => [c, isoOf(c)] as const), codes = [...new Set(known.map((k: any) => k[1]).filter(Boolean))] as string[]; if (!codes.length) return { error: "Give up to four country names." };
  const rows = await Promise.all(codes.map((c) => countryFacts(c, io)));
  return { countries: rows, sources: { inflation_growth_law: "https://data.worldbank.org/country/ followed by the country code", rates: "https://data.bis.org/topics/CBPOL", property: "https://data.bis.org/topics/RPP" }, ...(known.some((k: any) => !k[1]) ? { not_recognised: known.filter((k: any) => !k[1]).map((k: any) => k[0]) } : {}), notes: ["World Bank figures are yearly and can be a year or more old: use the date shown.", "The central-bank and property series cover about 40 and 60 countries. Where one is missing, find the national statistics office or land department.", "Property figures are national averages for homes. A city, prime district or commercial building can move quite differently.", "The currency change is against sterling. A loss there comes off any gain.", "Ownership rules, taxes and moving money out aren't covered: look them up for the country and asset, and say a local lawyer must confirm them."] };
}
