// African share prices with their dates, and the question that matters more than the price: could you sell, and get home?
import { tooOld } from "../fresh.ts";
import { get, isNum, r1, WEB, type Io } from "../xray/countries.ts";
export const EXCHANGES: Record<string, { name: string; currency: string; yahoo?: string }> = {
  jse: { name: "Johannesburg", currency: "ZAR", yahoo: ".JO" }, ngx: { name: "Nigeria", currency: "NGN" }, nse: { name: "Nairobi", currency: "KES" }, gse: { name: "Ghana", currency: "GHS" }, brvm: { name: "West African exchange, Abidjan (BRVM)", currency: "XOF" },
  bse: { name: "Botswana", currency: "BWP" }, luse: { name: "Lusaka", currency: "ZMW" }, mse: { name: "Malawi", currency: "MWK" }, use: { name: "Uganda", currency: "UGX" }, zse: { name: "Zimbabwe", currency: "ZWG" },
};
const SITE = "https://afx.kwayisi.org";
const plain = (h: string) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]*>/g, " ").replace(/&#x25aa;|&#x2022;/g, " ").replace(/&amp;/g, "&").replace(/&mdash;/g, ", ").replace(/\s+/g, " ").trim();
/** "1.16 billion", "20.1T", "1,190.70" */
export function amount(v: string | undefined): number | null { const m = String(v ?? "").match(/(-?[\d,]*\.?\d+)\s*(trillion|billion|million|thousand|T|B|M|K)?/i); if (!m) return null; const n = Number(m[1]!.replace(/,/g, "")), k = (m[2] ?? "")[0]?.toUpperCase(); return Number.isFinite(n) ? n * (k === "T" && /^t(rillion)?$/i.test(m[2]!) ? 1e12 : k === "B" ? 1e9 : k === "M" ? 1e6 : k === "K" || k === "T" ? 1e3 : 1) : null; }
export interface Row { code: string; name: string; volume: number | null; price: number; change: number | null }
export function readList(html: string): { date: string | null; rows: Row[] } {
  const rows = [...html.matchAll(/<tr[^>]*><td><a href=\S*?\/([a-z0-9.&-]+)\.html title="([^"]*)">([^<]+)<\/a><td>[\s\S]*?<\/a><td[^>]*>([^<]*)<td[^>]*>([^<]*)<td[^>]*>([^<]*)/g)].flatMap((m): Row[] => { const price = amount(m[5]); return price ? [{ code: m[3]!.trim(), name: m[2]!.replace(/&amp;/g, "&"), volume: amount(m[4]), price, change: amount(m[6]) }] : []; });
  return { date: html.match(/20\d\d-\d\d-\d\d/)?.[0] ?? null, rows };
}
export function readCompany(page: string) {
  const html = page.replace(/<style[\s\S]*?<\/style>/g, ""); // the styles use the same labels as the tables
  const cell = (label: string) => html.match(new RegExp(`<td>${label}<td[^>]*>([^<]*)`))?.[1]?.trim() || undefined, t = plain(html);
  const days = [...(html.split("data-hist")[1]?.split("</table>")[0] ?? "").matchAll(/<td>(20\d\d-\d\d-\d\d)<td[^>]*>([^<]*)<td[^>]*>([^<]*)/g)].map((m) => ({ date: m[1]!, volume: amount(m[2]), close: amount(m[3]) })).filter((d) => d.close);
  const perf = html.match(/data-perf[\s\S]*?<\/div>/)?.[0] ?? "", year = [...perf.matchAll(/<td[^>]*>([^<]*)/g)].map((m) => m[1]!.trim());
  return { name: t.match(/^(.*?) \([A-Z]+:/)?.[1]?.trim() ?? null, price: days[0]?.close ?? null, date: days[0]?.date ?? null, days, a_day: amount(t.match(/valued at [A-Z]{3} ([\d.,]+ ?(?:trillion|billion|million|thousand)?)\) per session/)?.[1]), market_value: amount(cell("Market Capitalization")), earnings_multiple: amount(cell("Price/Earning Ratio")), dividend_yield_pct: amount(cell("Dividend Yield")), year_pct: amount(year[4]), text: t.slice(0, 6000) };
}
/** Pounds for one unit, now and in earlier years, so a buyer sees what the currency would have done to them. */
export async function sterling(cur: string): Promise<{ rate: number; date: string; one_year_pct: number | null; three_years_pct: number | null; five_years_pct: number | null } | null> {
  if (cur === "GBP") return { rate: 1, date: new Date().toISOString().slice(0, 10), one_year_pct: 0, three_years_pct: 0, five_years_pct: 0 };
  const code = cur === "NAD" ? "ZAR" : cur, x = (await get(`https://query1.finance.yahoo.com/v8/finance/chart/GBP${code}=X?range=5y&interval=1wk`, WEB))?.chart?.result?.[0], now = x?.meta?.regularMarketPrice, at = x?.meta?.regularMarketTime; if (!isNum(now) || now <= 0 || !isNum(at)) return null;
  const date = new Date(at * 1000).toISOString().slice(0, 10); if (tooOld(date)) return null;
  const t = (x.timestamp ?? []) as number[], p = (x.indicators?.quote?.[0]?.close ?? []) as unknown[], back = (y: number) => { const want = at - y * 365.25 * 86_400; let best: number | null = null; t.forEach((s, i) => { if (isNum(p[i]) && Math.abs(s - want) < 21 * 86_400 && best === null) best = p[i] as number; }); return best ? r1((best / now - 1) * 100) : null; };
  return { rate: 1 / now, date, one_year_pct: back(1), three_years_pct: back(3), five_years_pct: back(4.95) };
}
const read = async (url: string) => { try { const q = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20_000) }); return q.ok ? await q.text() : null; } catch { return null; } };
/** Working days to sell without being more than a tenth of the trading. */
export const daysToSell = (pounds: number, pounds_a_day: number | null) => (pounds_a_day && pounds_a_day > 0 ? Math.max(1, Math.ceil(pounds / (pounds_a_day * 0.1))) : null);

export async function africaShares(a: any, io: Io): Promise<any> {
  const key = String(a?.exchange ?? "").toLowerCase(), ex = EXCHANGES[key]; if (!ex) return { error: `Choose an exchange: ${Object.keys(EXCHANGES).join(", ")}. For Egypt and Morocco, no free source gave a current price when checked, so read the exchange's own site.` };
  const code = String(a?.code ?? "").trim().toLowerCase(); if (code && !/^[a-z0-9.&-]{1,15}$/.test(code)) return { error: "That isn't a share code." };
  const url = `${SITE}/${key}/${code ? `${code}.html` : ""}`, html = await read(url); if (!html) return { error: code ? "That share wasn't found. List the exchange first to get its code." : "The price page didn't answer. Say prices couldn't be read, and don't use older ones." };
  if (!code) {
    const { date, rows } = readList(html);
    // A hundred companies to a page.
    for (let n = 2; n <= 5 && rows.length === (n - 1) * 100; n++) { const more = readList((await read(`${url}?page=${n}`)) ?? "").rows.filter((r) => !rows.some((x) => x.code === r.code)); if (!more.length) break; rows.push(...more); }
    if (!rows.length) return { error: "The price page has changed and couldn't be read. Say so, and don't guess." }; if (tooOld(date)) return { error: `The newest prices are from ${date ?? "an unknown date"}, too old to use.` };
    const words = String(a?.words ?? "").toLowerCase().trim(), value = (r: Row) => (r.volume ?? 0) * r.price, list = rows.filter((r) => !words || `${r.code} ${r.name}`.toLowerCase().includes(words)).sort((x, y) => value(y) - value(x)).slice(0, 30);
    io.record(url, `${ex.name} share prices, ${date}, in ${ex.currency}.\n${list.map((r) => `${r.name} (${r.code}): ${r.price}, ${r.volume ?? 0} traded`).join("\n")}`);
    return { exchange: ex.name, currency: ex.currency, prices_from: date, listed: rows.length, not_traded_that_day: rows.filter((r) => !r.volume).length, most_traded_first: list, source_url: url, next: "Run again with a code for one company's trading record and how long it takes to sell." };
  }
  const c = readCompany(html), fx = await sterling(ex.currency); if (!c.price) return { error: "No closing prices were found for that share." }; if (tooOld(c.date)) return { error: `The last price for ${c.name ?? code} is from ${c.date}. That is too old to use: say there is no current price.`, last_seen: c.date };
  io.record(url, c.text); const a_day = c.a_day && fx ? c.a_day * fx.rate : null, sums = [10_000, 100_000].map((p) => ({ holding: `£${p.toLocaleString("en-GB")}`, working_days_to_sell: daysToSell(p, a_day) })), same = c.days.length >= 5 && c.days.every((d) => d.close === c.days[0]!.close), slow = sums[1]!.working_days_to_sell;
  return { name: c.name, code: code.toUpperCase(), exchange: ex.name, price: c.price, currency: ex.currency, price_date: c.date, price_gbp: fx ? Number((c.price * fx.rate).toPrecision(4)) : null, market_value_gbp: c.market_value && fx ? Math.round(c.market_value * fx.rate) : null, earnings_multiple: c.earnings_multiple, dividend_yield_pct: c.dividend_yield_pct, one_year_pct: c.year_pct,
    currency_against_sterling: fx ? { one_year_pct: fx.one_year_pct, three_years_pct: fx.three_years_pct, five_years_pct: fx.five_years_pct } : "No current rate was found.", traded_a_day_gbp: a_day ? Math.round(a_day) : null, selling: sums, last_days: c.days.slice(0, 5),
    warnings: [c.year_pct !== null && (c.year_pct < -60 || c.year_pct > 200) ? `The one-year change of ${c.year_pct}% may come from a share split, not a real gain or loss. Check the company's announcements before quoting it.` : "", fx && fx.three_years_pct === null ? "The currency's past against sterling wasn't found. Look it up at the central bank before judging the return." : "", same ? "The price hasn't moved in any of the last trading days shown. It may be stuck at a limit or barely traded, so you may not get it." : "", slow === null ? "How much trades in a day isn't known, so the time to sell isn't either." : slow > 60 ? `A £100,000 holding would take about ${slow} working days to sell. Treat it as hard to leave.` : "", fx && (fx.three_years_pct ?? 0) < -25 ? `The currency lost ${Math.abs(fx.three_years_pct!)}% against sterling in three years. The share must beat that before a sterling buyer gains.` : ""].filter(Boolean),
    source_url: url, note: "Prices come from an independent website, not the exchange. Confirm with the exchange or a licensed broker before anyone relies on them.", next: "africa_rules for shares in this country, then the company's own annual report." };
}
