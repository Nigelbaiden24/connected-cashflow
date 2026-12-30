// The study behind a market alert: live figures from public sources, how unusual each one is against its own past, and what came
// after similar days. All arithmetic, no AI. Every line carries its source and time, and the alert may only use what is here.
import { politeGet } from "../polite.ts";
import { runCryptoTool } from "../cryptoExpert.ts";
import { usd } from "../cryptoAlerts/engine.ts";

/** b: the part of v bought by people taking the asking price, where the exchange says. */
export interface Candle { t: number; o: number; h: number; l: number; c: number; v: number; b?: number }
/** `means`: how traders commonly read such a figure, always both ways. Fixed wording, so it can't drift into a tip. */
export interface Fact { id: string; topic: string; text: string; url: string; at: string; rank: number | null; means?: string }
export interface Trigger { id: string; text: string; short: string; rank: number }
export interface Study {
  coin: { id: string; symbol: string; name: string }; usd: number; gbp: number; at: string; change_24h: number; from_usd: number;
  triggers: Trigger[]; facts: Fact[]; levels: { label: string; usd: number }[]; history: string | null; risk: string[]; missing: string[];
  /** What the CIO and the owner sent back lately, so the next draft doesn't repeat it. */
  lessons?: string[];
}

const DAY = 86_400_000, HOUR = 3_600_000, isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const get = politeGet;
const one = (n: number) => Math.abs(n).toFixed(1), day = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
export const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2) : NaN; };
const mean = (a: number[]) => a.reduce((n, x) => n + x, 0) / a.length, sd = (a: number[]) => { const m = mean(a); return Math.sqrt(a.reduce((n, x) => n + (x - m) ** 2, 0) / (a.length - 1)); };
/** Share of past readings that this one is above, 0 to 100. */
export const rankOf = (x: number, past: number[]) => (past.length ? Math.round((past.filter((p) => p < x).length / past.length) * 100) : null);
/** "higher than 79% of", or "the highest of" when nothing in the record beats it. */
const placed = (k: number, high: string, low: string) => (k >= 100 ? `the ${high.replace(/er$/, "est")} of` : k <= 0 ? `the ${low.replace(/er$/, "est")} of` : k >= 50 ? `${high} than ${k}% of` : `${low} than ${100 - k}% of`);
const million = (n: number) => (n >= 1e9 ? `$${(n / 1e9).toFixed(1)}bn` : `$${Math.round(n / 1e6)}m`);
/** The price in words the app, a text and an email can all show. */
export const priced = (dollars: number, pounds?: number | null) => `${usd(dollars)}${pounds ? ` (£${usd(pounds).slice(1)})` : ""}`;

// ───────── Arithmetic, tested on its own ─────────
export const moves = (c: Candle[]) => c.slice(1).map((x, i) => (x.c / c[i]!.c - 1) * 100);
/** Days that moved at least this much for their time, in the same direction, and what the price did afterwards. Cases within a week of each other count once. */
export function afterwards(done: Candle[], sizeInUsualMoves: number, up: boolean, ahead: number) {
  const m = moves(done), cases: number[] = [], any: number[] = []; let last = -99;
  for (let i = 30; i < m.length; i++) {
    const usual = sd(m.slice(i - 30, i)), then = done[i + 1 + ahead]; if (!then) break;
    const next = (then.c / done[i + 1]!.c - 1) * 100; any.push(next);
    if (usual > 0 && (up ? m[i]! : -m[i]!) / usual >= sizeInUsualMoves && i - last >= 7) { cases.push(next); last = i; }
  }
  return cases.length < 8 ? null : { cases: cases.length, higher: cases.filter((x) => x > 0).length, middle: median(cases), worst: Math.min(...cases), best: Math.max(...cases), any_day_higher_pct: Math.round((any.filter((x) => x > 0).length / any.length) * 100), since: done[0]!.t };
}
/** Total bought and sold options, their split, and the date most of them end. */
export function optionsOf(rows: { instrument_name?: string; open_interest?: number }[], price: number, now: number) {
  let calls = 0, puts = 0; const by = new Map<number, number>();
  for (const r of rows) { const m = /-(\d{1,2})([A-Z]{3})(\d{2})-[\d.]+-([CP])$/.exec(r.instrument_name ?? ""), n = Number(r.open_interest); if (!m || !(n > 0)) continue; const t = Date.parse(`${m[1]} ${m[2]} 20${m[3]} 08:00 UTC`); if (!(t > now)) continue; m[4] === "C" ? (calls += n) : (puts += n); by.set(t, (by.get(t) ?? 0) + n); }
  const near = [...by].filter(([t]) => t - now < 35 * DAY).sort((a, b) => b[1] - a[1])[0];
  return calls + puts > 0 ? { usd: (calls + puts) * price, puts_per_100_calls: calls ? Math.round((puts / calls) * 100) : null, busiest: near ? { t: near[0], usd: near[1] * price } : null } : null;
}

/** How much of a coin's daily moves goes with bitcoin's: the usual move for each 1% in bitcoin, and what was left over each day. */
export function withBitcoin(coin: Candle[], btc: Candle[]): { for_each_1pct: number; share_pct: number; left: number[] } | null {
  const by = new Map(btc.slice(1).map((d, i) => [d.t, (d.c / btc[i]!.c - 1) * 100])), pairs = coin.slice(1).flatMap((d, i) => (by.has(d.t) && d.t - coin[i]!.t === DAY ? [[by.get(d.t)!, (d.c / coin[i]!.c - 1) * 100] as const] : [])).slice(-90);
  if (pairs.length < 60) return null; const x = pairs.map((p) => p[0]), y = pairs.map((p) => p[1]), mx = mean(x), my = mean(y), cov = mean(pairs.map(([a, b]) => (a - mx) * (b - my))), vx = mean(x.map((a) => (a - mx) ** 2)), vy = mean(y.map((a) => (a - my) ** 2));
  if (!(vx > 0 && vy > 0)) return null; const k = cov / vx; return { for_each_1pct: k, share_pct: (cov * cov) / (vx * vy) * 100, left: pairs.map(([a, b]) => b - k * a) };
}
/** The three hours in a row that moved the price most in the direction of the day, and their share of it. */
export function busiest(hours: Candle[], change: number): { from: number; pct: number; share_pct: number } | null {
  if (hours.length < 20 || Math.abs(change) < 1) return null; let best = { from: 0, pct: 0 };
  for (let i = 0; i + 3 <= hours.length; i++) { const pct = (hours[i + 2]!.c / hours[i]!.o - 1) * 100; if (pct * Math.sign(change) > best.pct * Math.sign(change)) best = { from: hours[i]!.t, pct }; }
  return best.from ? { ...best, share_pct: (best.pct / change) * 100 } : null;
}

// ───────── Sources ─────────
const BINANCE = "https://data-api.binance.vision/api/v3/klines", kl = (r: any): Candle[] => (Array.isArray(r) ? r : []).map((x: any) => ({ t: +x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[7], b: +x[10] })).filter((x) => x.c > 0);
const coinbase = (r: any): Candle[] => (Array.isArray(r) ? r : []).map((x: any) => ({ t: x[0] * 1000, l: +x[1], h: +x[2], o: +x[3], c: +x[4], v: x[5] * x[4] })).filter((x) => x.c > 0).sort((a, b) => a.t - b.t);
async function candles(sym: string, price: number): Promise<{ days: Candle[]; hours: Candle[]; where: string; url: string } | null> {
  // The last price must agree with CoinGecko's, because exchanges give some tickers to other coins.
  const fits = (c: Candle[]) => c.length > 0 && Math.abs(c[c.length - 1]!.c / price - 1) < 0.03;
  const [d, h] = await Promise.all([get(`${BINANCE}?symbol=${sym}USDT&interval=1d&limit=1000`), get(`${BINANCE}?symbol=${sym}USDT&interval=1h&limit=800`)]), days = kl(d), hours = kl(h);
  if (fits(days) && fits(hours) && days.length >= 60 && hours.length >= 30) return { days, hours, where: "Binance", url: `https://www.binance.com/en/trade/${sym}_USDT` };
  const base = `https://api.exchange.coinbase.com/products/${sym}-USD/candles?granularity=`, [d2, h2] = await Promise.all([get(`${base}86400`), get(`${base}3600`)]), cd = coinbase(d2), ch = coinbase(h2);
  return fits(cd) && fits(ch) && cd.length >= 60 && ch.length >= 30 ? { days: cd, hours: ch, where: "Coinbase", url: `https://exchange.coinbase.com/trade/${sym}-USD` } : null;
}
async function futures(sym: string, full: boolean) {
  const O = "https://www.okx.com/api/v5", r = "rubik/stat", more = (u: string) => (full ? get(u) : null);
  const [f, o, ls, tk] = await Promise.all([get(`${O}/public/funding-rate-history?instId=${sym}-USDT-SWAP&limit=100`), more(`${O}/${r}/contracts/open-interest-volume?ccy=${sym}&period=1D`), more(`${O}/${r}/contracts/long-short-account-ratio?ccy=${sym}&period=1D`), more(`${O}/${r}/taker-volume?ccy=${sym}&instType=CONTRACTS&period=1D`)]);
  const n = (x: any, i: number) => ((x?.data ?? []) as any[]).map((d) => ({ t: +d[0], v: +d[i] })).filter((d) => Number.isFinite(d.v)).sort((a, b) => b.t - a.t);
  const rates = ((f?.data ?? []) as any[]).map((d) => ({ t: +d.fundingTime, v: +d.fundingRate })).filter((d) => Number.isFinite(d.v)).sort((a, b) => b.t - a.t), gap = rates.length > 1 ? (rates[0]!.t - rates[1]!.t) / HOUR : 8;
  return { yearly: rates.map((d) => ({ t: d.t, v: d.v * (8760 / (gap > 0 ? gap : 8)) * 100 })), oi: n(o, 1), ls: n(ls, 1), sells: n(tk, 1), buys: n(tk, 2), url: `https://www.okx.com/trade-swap/${sym.toLowerCase()}-usdt-swap` };
}
async function options(sym: string, now: number) {
  if (sym !== "BTC" && sym !== "ETH") return null; const D = "https://www.deribit.com/api/v2/public";
  const [v, b] = await Promise.all([get(`${D}/get_volatility_index_data?currency=${sym}&start_timestamp=${now - 365 * DAY}&end_timestamp=${now}&resolution=1D`), get(`${D}/get_book_summary_by_currency?currency=${sym}&kind=option`)]);
  return { index: ((v?.result?.data ?? []) as number[][]).map((x) => ({ t: x[0]!, v: x[4]! })).filter((x) => x.v > 0), book: (b?.result ?? []) as any[], url: `https://www.deribit.com/statistics/${sym}/volatility-index` };
}
// ───────── The study ─────────
export interface Raw { coin: Study["coin"]; usd: number; gbp: number; at: number; market: Awaited<ReturnType<typeof candles>>; futures: Awaited<ReturnType<typeof futures>> | null; options: Awaited<ReturnType<typeof options>>; bitcoin: Candle[] | null; bitcoin_days?: Candle[] | null; exit: any; now: number }
export interface Quoted { id: string; symbol: string; name: string; usd: number; gbp: number; at: number }
/** One request for every coin, because the free price service allows only a few a minute. */
export async function quotes(ids: string[]): Promise<Quoted[] | null> {
  const list = [...new Set(ids)].filter((x) => /^[a-z0-9-]{1,60}$/.test(x)).join(","); if (!list) return [];
  const [rows, fx] = await Promise.all([get(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${list}&per_page=250`), get(`https://api.coingecko.com/api/v3/simple/price?ids=${list}&vs_currencies=usd,gbp&include_last_updated_at=true`)]);
  return Array.isArray(rows) && fx ? rows.flatMap((c: any): Quoted[] => { const p = fx[c.id]; return p?.usd > 0 && p.gbp > 0 ? [{ id: c.id, symbol: String(c.symbol).toUpperCase(), name: c.name, usd: p.usd, gbp: p.gbp, at: p.last_updated_at * 1000 }] : []; }) : null;
}
export async function gather(id: string, full = true, given?: Quoted): Promise<Raw | { error: string }> {
  if (!/^[a-z0-9-]{1,60}$/.test(id)) return { error: "Give a CoinGecko id, such as bitcoin." };
  const all = given ? [given] : await quotes([id]), p = all?.[0]; if (!all) return { error: "The price service didn't answer. Try again in a minute." }; if (!p) return { error: "The price service doesn't know that coin." };
  const now = Date.now(), at = p.at, sym = p.symbol, c = p; if (now - at > 15 * 60_000) return { error: `The latest price is ${Math.round((now - at) / 60_000)} minutes old, which is too old for an alert.` };
  if (!/^[A-Z0-9]{1,12}$/.test(sym)) return { error: "That coin's ticker can't be looked up on an exchange." };
  const [market, fut, opt, btc, btcDays, exit] = await Promise.all([candles(sym, p.usd), futures(sym, full).catch(() => null), full ? options(sym, now) : null, full && sym !== "BTC" ? get(`${BINANCE}?symbol=BTCUSDT&interval=1h&limit=30`).then(kl) : null, full && sym !== "BTC" ? get(`${BINANCE}?symbol=BTCUSDT&interval=1d&limit=120`).then(kl) : null, full ? runCryptoTool("crypto_exit", { coin: id, amounts_gbp: [10_000] }).catch(() => null) : null]);
  return { coin: { id, symbol: sym, name: c.name }, usd: p.usd, gbp: p.gbp, at, market, futures: fut, options: opt, bitcoin: btc?.length ? btc : null, bitcoin_days: btcDays?.length ? btcDays : null, exit, now };
}

export function studyOf(r: Raw): Study | { error: string } {
  if (!r.market) return { error: `No matching price record for ${r.coin.name} on Binance or Coinbase, so an alert can't be measured properly.` };
  const { days, hours, where, url } = r.market, at = new Date(r.at).toISOString(), N = r.coin.name, facts: Fact[] = [], triggers: Trigger[] = [], missing: string[] = [];
  const done = days.filter((d) => d.t + DAY <= r.now), year = done.slice(-366), m = moves(year), size = m.map(Math.abs), past = hours.filter((h) => h.t <= r.at - DAY).pop();
  if (!past || r.at - DAY - past.t > 2 * HOUR || size.length < 58) return { error: `There isn't enough price history for ${N} to say what is unusual.` };
  // The price 24 hours ago sits inside an hour, so it is read between that hour's opening and closing prices.
  const from = past.o + (past.c - past.o) * Math.min(1, (r.at - DAY - past.t) / HOUR), change = (r.usd / from - 1) * 100, up = change >= 0, rank = rankOf(Math.abs(change), size)!, usual = sd(m.slice(-30)), like = m.filter((x) => (up ? x >= change : x <= change)).length;
  const add = (f: Omit<Fact, "at"> & { at?: string }) => facts.push({ at, ...f }), fire = (id: string, short: string, text: string, k: number) => triggers.push({ id, short, text, rank: k }), span = m.length >= 360 ? "the past year" : `the past ${m.length} days`;
  add({ id: "move", topic: "Price", url, rank, text: `${N} ${up ? "rose" : "fell"} ${one(change)}% in 24 hours, from ${usd(from)} to ${usd(r.usd)}. ${rank >= 100 ? `No full day in ${span} moved as much` : `That is a larger move than on ${rank}% of days in ${span}`}.` });
  add({ id: "how_often", topic: "Price", url, rank: null, text: `${N} ${up ? "rose" : "fell"} by at least this much on ${like || "none"} of the last ${m.length} full days.` });
  if (rank >= 90) fire("move", `${up ? "rose" : "fell"} ${one(change)}% in 24 hours`, `A 24-hour move larger than on 90% of days in ${span}`, rank);

  const lately = hours.filter((h) => h.t > r.at - DAY - HOUR).slice(-24), peak = busiest(lately, change), clock = (t: number) => new Date(t).toISOString().slice(11, 16);
  if (peak && peak.share_pct > 0) add({ id: "shape", topic: "Price", url, rank: null, text: peak.share_pct >= 100 ? `The sharpest three hours, from ${clock(peak.from)} UTC on ${day(peak.from)}, moved the price ${one(peak.pct)}%, more than the whole 24 hours did. The other hours together moved it the other way.` : `The sharpest three hours, from ${clock(peak.from)} UTC on ${day(peak.from)}, made up ${Math.round(peak.share_pct)}% of the 24-hour move.`, means: "A move packed into a few hours often goes with one event or a few large orders. One spread over the day had more people behind it. Neither says whether it lasts." });
  const window = (end: number) => { const w = hours.slice(end - 24, end), v = w.reduce((n, h) => n + h.v, 0), b = w.reduce((n, h) => n + (h.b ?? NaN), 0); return v > 0 && isNum(b) ? (b / v) * 100 : NaN; }, spot = window(hours.length), spots = Array.from({ length: Math.max(0, Math.floor(hours.length / 24) - 1) }, (_, i) => window(hours.length - 24 * (i + 1))).filter(isNum);
  if (isNum(spot) && spots.length >= 20) add({ id: "spot_buyers", topic: "Trading volume", url, rank: rankOf(spot, spots), text: `Of the coins traded outright on ${where} in 24 hours, ${spot.toFixed(1)}% by value were bought by people taking the asking price. The middle figure for the ${spots.length} days before is ${median(spots).toFixed(1)}%.`, means: "This is trading in the coin itself, without borrowing. Above half means buyers were in more of a hurry than sellers that day, and below half the reverse. Every trade still has both." });
  const quiet = new Date(r.at), wd = quiet.getUTCDay(), date = quiet.getUTCMonth() * 100 + quiet.getUTCDate(), holiday = date >= 1124 || date <= 1; // 24 December to 1 January: months count from 0
  if (wd === 0 || wd === 6 || holiday) { const recent = done.slice(-91), side = (w: boolean) => recent.filter((d) => [0, 6].includes(new Date(d.t).getUTCDay()) === w).map((d) => d.v), rest = median(side(true)) / median(side(false)); if (holiday || rest < 0.9) add({ id: "thin_hours", topic: "Trading volume", url, rank: null, text: holiday ? "These figures cover the Christmas and New Year period, when many professional traders are away." : `These figures cover a weekend. Over the past 13 weeks a middle weekend day has traded ${Math.round(rest * 100)}% of a middle weekday on ${where}.`, means: "With fewer people trading, the same order moves the price further, in either direction." }); }

  const top = (n: number) => { const w = done.slice(-n); return w.length === n ? { high: Math.max(...w.map((d) => d.h)), low: Math.min(...w.map((d) => d.l)) } : null; }, levels: Study["levels"] = [];
  const names: [number, string][] = [[7, "7 days"], [30, "30 days"], [90, "90 days"], [365, "12 months"]]; let broke: [string, "high" | "low", number, number] | null = null;
  for (const [n, name] of names) { const x = top(n); if (!x) continue; if (n === 7 || n === 90) levels.push({ label: `Highest in the previous ${name}`, usd: x.high }, { label: `Lowest in the previous ${name}`, usd: x.low }); if (n >= 30) { if (r.usd > x.high) broke = [name, "high", x.high, n]; else if (r.usd < x.low) broke = [name, "low", x.low, n]; } }
  if (broke) { const [name, side, old, n] = broke; add({ id: "range", topic: "Price", url, rank: null, text: `The price is ${side === "high" ? "above the highest" : "below the lowest"} of the previous ${name}, which was ${usd(old)}.`, means: side === "high" ? "Some traders follow new highs. Others note that many are reversed within days." : "Some traders sell on new lows. Others note that many are reversed within days." }); if (n >= 90) fire("range", `passed its ${name === "12 months" ? "12-month" : "90-day"} ${side}`, `The price passed the ${side === "high" ? "highest" : "lowest"} of the previous ${name}`, n === 365 ? 97 : 92); }
  else { const x = top(30); if (x) add({ id: "range", topic: "Price", url, rank: null, text: `Over the previous 30 days the price ranged from ${usd(x.low)} to ${usd(x.high)}. It is now ${Math.round(((r.usd - x.low) / (x.high - x.low)) * 100)}% of the way up that range.` }); }
  const avg = (n: number) => (done.length >= n ? mean(done.slice(-n).map((d) => d.c)) : null), a50 = avg(50), a200 = avg(200);
  if (a50 && a200) add({ id: "trend", topic: "Trend", url, rank: null, text: `The price is ${one((r.usd / a50 - 1) * 100)}% ${r.usd >= a50 ? "above" : "below"} its 50-day average of ${usd(a50)} and ${one((r.usd / a200 - 1) * 100)}% ${r.usd >= a200 ? "above" : "below"} its 200-day average of ${usd(a200)}.`, means: "Averages describe where the price has been. They change direction late and give false readings in a sideways market." });

  const v24 = hours.filter((h) => h.t > r.at - DAY - HOUR).slice(-24).reduce((n, h) => n + h.v, 0), v30 = mean(done.slice(-30).map((d) => d.v)), vol = v24 / v30, vr = rankOf(vol, done.slice(-396).map((d, i, a) => (i >= 30 ? d.v / mean(a.slice(i - 30, i).map((x) => x.v)) : NaN)).filter(isNum));
  if (v30 > 0) { add({ id: "volume", topic: "Trading volume", url, rank: vr, text: `${million(v24)} was traded on ${where} in 24 hours, ${vol.toFixed(1)} times the 30-day average of ${million(v30)}.`, means: "Heavy trading shows many people took part in the move. It doesn't show whether it will last." }); if (vol >= 2) fire("volume", `trading volume is ${vol.toFixed(1)} times its average`, "Trading volume at least 2 times its 30-day average", Math.max(90, vr ?? 90)); }
  const swings = m.map((_, i) => (i >= 29 ? sd(m.slice(i - 29, i + 1)) : NaN)).filter(isNum), sr = rankOf(usual, swings.slice(0, -1));
  add({ id: "swing", topic: "Volatility", url, rank: sr, text: `Over 30 days ${N}'s daily moves have had a spread of ${one(usual)}%, ${placed(sr!, "wider", "narrower")} 30-day periods in ${span}.`, means: "Wider swings raise the size of both gains and losses for the same amount of money." });

  const f = r.futures;
  if (f?.yearly.length && r.now - f.yearly[0]!.t < DAY) { const x = f.yearly[0]!.v, k = rankOf(x, f.yearly.slice(1).map((d) => d.v)); add({ id: "funding", topic: "Futures", url: f.url, at: new Date(f.yearly[0]!.t).toISOString(), rank: k, text: `Futures traders ${x >= 0 ? "betting on a rise are paying those betting on a fall" : "betting on a fall are paying those betting on a rise"} at a rate of ${one(x)}% a year on OKX. The rate is ${placed(k!, "higher", "lower")} the last ${f.yearly.length - 1} readings.`, means: "A large rate shows that one side is crowded, and a small one that neither is. Crowding can last for weeks, and crowded positions have also been closed suddenly, moving the price the other way." }); if (f.yearly.length >= 60 && (k! >= 98 || k! <= 2) && Math.abs(x) >= 10) fire("funding", `futures funding is at ${x >= 0 ? "" : "minus "}${one(x)}% a year`, "Futures funding among the highest or lowest 2% of recent readings", 93); }
  else missing.push("futures funding");
  if (f && f.oi.length > 7 && r.now - f.oi[0]!.t < 2 * DAY) { const d1 = (f.oi[0]!.v / f.oi[1]!.v - 1) * 100, d7 = (f.oi[0]!.v / f.oi[7]!.v - 1) * 100; add({ id: "open_interest", topic: "Futures", url: f.url, at: new Date(f.oi[0]!.t).toISOString(), rank: null, text: `Open futures positions on OKX are worth ${million(f.oi[0]!.v)}, ${d1 >= 0 ? "up" : "down"} ${one(d1)}% since the previous daily reading and ${d7 >= 0 ? "up" : "down"} ${one(d7)}% over seven days.`, means: "Rising positions mean more borrowed money is exposed to the next move, in either direction. Falling positions mean traders are closing out." }); if (Math.abs(d1) >= 12) fire("open_interest", `open futures positions ${d1 > 0 ? "rose" : "fell"} ${one(d1)}% in a day`, "Open futures positions changed by 12% or more in a day", 92); }
  else missing.push("open futures positions");
  // Price and positions over the same daily reading, joined here so the four cases can't be mixed up.
  if (f && f.oi.length > 1 && r.now - f.oi[0]!.t < 2 * DAY) { const near = (t: number) => hours.reduce((k, h) => (Math.abs(h.t - t) < Math.abs(k.t - t) ? h : k)), a = near(f.oi[1]!.t), z = near(f.oi[0]!.t), p = (z.o / a.o - 1) * 100, q = (f.oi[0]!.v / f.oi[1]!.v - 1) * 100, coins = (((1 + q / 100) / (1 + p / 100)) - 1) * 100;
    if (Math.max(Math.abs(a.t - f.oi[1]!.t), Math.abs(z.t - f.oi[0]!.t)) <= HOUR && Math.abs(p) >= 1 && Math.abs(coins) >= 1) add({ id: "price_and_positions", topic: "Futures", url: f.url, at: new Date(f.oi[0]!.t).toISOString(), rank: null, text: `Between the last two daily readings the price ${p > 0 ? "rose" : "fell"} ${one(p)}% and open futures positions on OKX, counted in coins, ${coins > 0 ? "grew" : "shrank"} ${one(coins)}%.`,
      means: coins > 0 ? `Positions that grow while the price ${p > 0 ? "rises" : "falls"} are commonly read as new bets on ${p > 0 ? "a rise" : "a fall"}. Each contract also has someone on the other side, so the figure can't show which side is right.` : `Positions that shrink while the price ${p > 0 ? "rises" : "falls"} are commonly read as people who bet on ${p > 0 ? "a fall" : "a rise"} closing out. It can also be both sides stepping back.` }); }
  if (f?.ls.length && r.now - f.ls[0]!.t < 2 * DAY) { const x = f.ls[0]!.v, share = Math.round((x / (1 + x)) * 100); add({ id: "accounts", topic: "Futures", url: f.url, at: new Date(f.ls[0]!.t).toISOString(), rank: rankOf(x, f.ls.slice(1).map((d) => d.v)), text: `${share}% of OKX futures accounts with a position are betting on a rise and ${100 - share}% on a fall.`, means: "This counts accounts, not money. Small accounts are often on the same side together, and have often been wrong." }); }
  if (f && f.buys.length > 1 && f.sells.length > 1) { const b = f.buys[1]!, s = f.sells.find((x) => x.t === b.t); if (s && r.now - b.t < 3 * DAY) { const share = (b.v / (b.v + s.v)) * 100; add({ id: "pressure", topic: "Futures", url: f.url, at: new Date(b.t).toISOString(), rank: null, text: `In the 24 hours to ${new Date(b.t + DAY).toISOString().slice(11, 16)} UTC on ${day(b.t + DAY)}, ${share.toFixed(1)}% of OKX futures trading by value came from buyers taking the asking price and ${(100 - share).toFixed(1)}% from sellers taking the bid.`, means: "Close to half each is normal. A gap shows which side was keener to trade at once that day, not what comes next." }); } }

  const o = r.options, iv = o?.index.at(-1);
  if (o && iv && r.now - iv.t < 2 * DAY) {
    const k = rankOf(iv.v, o.index.slice(0, -1).map((x) => x.v)), week = iv.v * Math.sqrt(7 / 365); add({ id: "options_move", topic: "Options", url: o.url, rank: k, text: `Option prices imply a typical range of plus or minus ${one(week)}% over the next seven days. The volatility index behind that is ${iv.v.toFixed(0)}, ${placed(k!, "higher", "lower")} the days in the past year.`, means: "This is the size of move that option buyers are paying for, in either direction. The range is set so that, if option prices are right, the price ends outside it about one time in three." });
    levels.push({ label: "Upper end of the range option prices imply for 7 days", usd: r.usd * (1 + week / 100) }, { label: "Lower end of the range option prices imply for 7 days", usd: r.usd * (1 - week / 100) });
    const real = usual * Math.sqrt(365); add({ id: "priced_and_real", topic: "Options", url: o.url, rank: null, text: `Option prices imply yearly swings of ${iv.v.toFixed(0)}%. ${N}'s actual daily moves over the past 30 days work out at ${real.toFixed(0)}% a year.`, means: iv.v > real ? "Option buyers are paying for larger moves than there have lately been. That is usual, because sellers charge for the risk, and it doesn't show a direction." : "The coin has moved more than option prices allow for. Either the recent moves are seen as passing, or options are slow to adjust. It doesn't show a direction." });
    if (k! >= 97) fire("options_move", "option prices imply unusually large swings", "The options volatility index among the highest 3% of days in a year", 94);
    const x = optionsOf(o.book, r.usd, r.now); if (x) add({ id: "options_open", topic: "Options", url: `https://www.deribit.com/options/${r.coin.symbol}`, rank: null, text: `${million(x.usd)} of ${N} options are open on Deribit${x.puts_per_100_calls ? `, with ${x.puts_per_100_calls} puts for every 100 calls` : ""}.${x.busiest ? ` The busiest date in the next five weeks is ${day(x.busiest.t)}, when ${million(x.busiest.usd)} expires.` : ""}`, means: "Puts gain if the price falls and calls gain if it rises, but many are bought as insurance. Trading can be uneven around a large expiry." });
  } else if (o) missing.push("options");

  const b = r.bitcoin, b0 = b?.filter((h) => h.t <= r.at - DAY).pop(); if (b && b0) { const bc = (b.at(-1)!.c / b0.c - 1) * 100; add({ id: "bitcoin", topic: "Wider market", url: "https://www.binance.com/en/trade/BTC_USDT", rank: null, text: `Bitcoin ${bc >= 0 ? "rose" : "fell"} ${one(bc)}% over about the same 24 hours, against ${up ? "a rise" : "a fall"} of ${one(change)}% for ${N}.`, means: Math.sign(bc) === Math.sign(change) && Math.abs(bc) > Math.abs(change) / 2 ? "Much of the move may belong to the whole market and not to this coin alone." : "The move is mostly this coin's own, which makes its own news and holders worth checking." }); }
  const tie = r.bitcoin_days && b && b0 ? withBitcoin(done, r.bitcoin_days.filter((d) => d.t + DAY <= r.now)) : null;
  if (tie && b && b0) { const bc = (b.at(-1)!.c / b0.c - 1) * 100, left = change - tie.for_each_1pct * bc, k = rankOf(Math.abs(left), tie.left.map(Math.abs))!; add({ id: "own_move", topic: "Wider market", url, rank: k, text: `Over the past 90 days ${N} has usually moved ${tie.for_each_1pct.toFixed(1)}% for each 1% in bitcoin, and bitcoin accounted for ${Math.round(tie.share_pct)}% of its daily moves. Bitcoin's move would go with ${tie.for_each_1pct * bc >= 0 ? "a rise" : "a fall"} of about ${one(tie.for_each_1pct * bc)}%. The gap of ${one(left)} percentage points is the coin's own, ${placed(k, "larger", "smaller")} such daily gaps in that time.`, means: "This separates the coin from the market. The link with bitcoin changes over time, so treat the split as a guide." }); }
  const book = r.exit?.places?.[0]; if (book?.buyers_within_2pct_gbp > 0) add({ id: "depth", topic: "Ease of selling", url: "https://www.coingecko.com/en/coins/" + r.coin.id + "#markets", rank: null, text: `Buyers within 2% of the highest bid on ${String(book.where).replace(/,.*/, "")} were offering £${Math.round(book.buyers_within_2pct_gbp).toLocaleString("en-GB")} in total.`, means: "A thin order book means a large sale moves the price more. Buyers can withdraw their offers in a fast market." });

  const times = Math.floor(Math.min(Math.abs(change) / usual, 3) * 2) / 2, h7 = times >= 1 ? afterwards(done, times, up, 7) : null;
  const history = h7 ? `Since ${new Date(h7.since).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}, ${N} has had ${h7.cases} daily ${up ? "rises" : "falls"} of at least ${times} times its usual move. This one is ${(Math.abs(change) / usual).toFixed(1)} times. Seven days later the price was higher after ${h7.higher} and lower after ${h7.cases - h7.higher}. The middle result was ${h7.middle >= 0 ? "a gain" : "a loss"} of ${one(h7.middle)}%, and results ran from ${h7.worst < 0 ? "a loss" : "a gain"} of ${one(h7.worst)}% to ${h7.best > 0 ? "a gain" : "a loss"} of ${one(h7.best)}%. After any ordinary day it was higher ${h7.any_day_higher_pct}% of the time. This is a small number of cases, and past results don't show what happens next.` : null;
  const fallen = (() => { let k = 0, w = 0; for (const d of year) { k = Math.max(k, d.c); w = Math.min(w, d.c / k - 1); } return w * 100; })(), worst = Math.min(...m), typical = median(size.slice(-90));
  const pounds = (p: number) => `£${Math.round(10 * Math.abs(p)).toLocaleString("en-GB")}`;
  const risk = [`On a typical day in the past three months, £1,000 of ${N} gained or lost about ${pounds(typical)}.`, `On its worst full day in ${span}, £1,000 would have lost ${pounds(worst)}.`, `Its largest fall from a peak in ${span} was ${one(fallen)}%. Borrowing to trade multiplies these losses and can lose the whole sum within hours.`];
  return { coin: r.coin, usd: r.usd, gbp: r.gbp, at, change_24h: change, from_usd: from, triggers: triggers.sort((a, z) => z.rank - a.rank), facts, levels: levels.filter((l) => l.usd > 0), history, risk, missing };
}
export async function study(id: string, full = true, given?: Quoted): Promise<Study | { error: string }> { const r = await gather(id, full, given); return "error" in r ? r : studyOf(r); }

/** The coins with something unusual, by the same fixed rules for rises and falls. Free. */
export async function scan(ids: string[]) {
  const all = await quotes(ids); if (!all) return { error: "The price service didn't answer. Try again in a minute." };
  const out: { coin: string; name: string; price: string; change_24h_pct: number; triggers: string[] }[] = [], failed = ids.filter((i) => !all.some((q) => q.id === i)).map((i) => `${i}: no price`);
  for (let i = 0; i < all.length; i += 3) await Promise.all(all.slice(i, i + 3).map(async (q) => {
    const s = await study(q.id, false, q).catch((e: Error) => ({ error: e.message })); if ("error" in s) { failed.push(`${q.name}: ${s.error}`); return; }
    out.push({ coin: s.coin.id, name: s.coin.name, price: priced(s.usd, s.gbp), change_24h_pct: Math.round(s.change_24h * 10) / 10, triggers: s.triggers.map((t) => t.short) });
  }));
  return { read_at: new Date().toISOString(), unusual: out.filter((x) => x.triggers.length).sort((a, b) => b.triggers.length - a.triggers.length || Math.abs(b.change_24h_pct) - Math.abs(a.change_24h_pct)), ordinary: out.filter((x) => !x.triggers.length), ...(failed.length ? { failed } : {}) };
}
