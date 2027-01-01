// The agent's private scorebook. It writes down a testable call with odds, and code marks it on the due date against real prices. It
// then sees how good its odds have been and which kinds of evidence helped. Never shown to clients: nothing here may reach a report,
// an alert or a message. No AI and no timer: calls are marked when the agent or the owner asks to see the record.
import { clean } from "./dealPackage/content.ts";
import { politeGet } from "./polite.ts";

const DAY = 86_400_000, CLAIMS = ["beats_bitcoin", "lags_bitcoin", "rises", "falls"] as const, SIGNS = ["filings", "votes", "exchange", "positioning", "options", "use_against_price", "value", "supply", "flows", "market_mood", "price_trend"] as const;
type Claim = (typeof CLAIMS)[number];
export interface Call { id: string; created_at: string; coin_id: string; name: string; claim: Claim; days: number; probability: number; reason: string; signs: string[]; price_usd: number; btc_usd: number; due_at: string; happened: boolean | null; score: number | null; note: string | null }
const str = { type: "string" }, tool = (name: string, description: string, properties: Record<string, unknown>, required: string[]) => ({ name, description, schema: { type: "object" as const, properties, required } });
export const CALL_TOOLS = [
  tool("make_call", "Write a testable call in your private scorebook after studying a coin, so you can be marked on it. Give honest odds: 50 means you don't know. For the administrator only, never for clients.", { coin: { ...str, description: "CoinGecko id" }, claim: { type: "string", enum: CLAIMS }, days: { type: "number", enum: [30, 90, 180] }, probability: { type: "number", minimum: 50, maximum: 95, description: "Your odds that the claim comes true, in %" }, reason: { ...str, description: "The one reason that matters most, with its figure" }, based_on: { type: "array", minItems: 1, maxItems: 4, items: { type: "string", enum: SIGNS } } }, ["coin", "claim", "days", "probability", "reason", "based_on"]),
  tool("my_calls", "Your scorebook: marks any calls now due against real prices, then shows how often you were right, whether your odds were too bold or too timid, and which kinds of evidence helped. Free. Read it before you give odds on anything.", {}, []),
];
export const CALL_NAMES = new Set(CALL_TOOLS.map((t) => t.name));

const r1 = (n: number) => Math.round(n * 10) / 10, r3 = (n: number) => Math.round(n * 1000) / 1000, good = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;
export function cameTrue(claim: Claim, coin: [number, number], btc: [number, number]): boolean { const c = coin[1] / coin[0], b = btc[1] / btc[0]; return claim === "rises" ? c > 1 : claim === "falls" ? c < 1 : claim === "beats_bitcoin" ? c > b : c < b; }
/** 0 is perfect, 0.25 is what always saying 50% earns, 1 is certain and wrong. */
export const scoreOf = (probability: number, happened: boolean) => r3((probability / 100 - (happened ? 1 : 0)) ** 2);
export function report(calls: Call[]) {
  const done = calls.filter((c) => c.happened !== null && c.score !== null), n = done.length, hits = (a: Call[]) => a.filter((c) => c.happened).length, mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  if (!n) return { marked: 0, waiting: calls.length, verdict: "Nothing has come due yet, so your odds are untested. Say so if anyone relies on them." };
  const said = mean(done.map((c) => c.probability)), right = hits(done) / n * 100, score = mean(done.map((c) => c.score!)), few = n < 20;
  const group = (pick: (c: Call) => boolean) => { const a = done.filter(pick); return a.length ? { calls: a.length, came_true_pct: Math.round(hits(a) / a.length * 100), you_said_pct: Math.round(mean(a.map((c) => c.probability))) } : null; };
  return { marked: n, waiting: calls.filter((c) => c.happened === null).length, came_true_pct: Math.round(right), you_said_pct: Math.round(said), average_score: r3(score), a_coin_toss_scores: 0.25, better_than_a_coin_toss: score < 0.25,
    by_odds: Object.fromEntries(([["50 to 59", 50, 60], ["60 to 69", 60, 70], ["70 to 79", 70, 80], ["80 and over", 80, 101]] as const).flatMap(([k, a, b]) => { const g = group((c) => c.probability >= a && c.probability < b); return g ? [[k, g]] : []; })),
    by_evidence: Object.fromEntries(SIGNS.flatMap((s) => { const g = group((c) => c.signs.includes(s)); return g && g.calls >= 3 ? [[s, g]] : []; })),
    verdict: few ? `Only ${n} marked. Fewer than 20 can be luck either way, so draw no conclusion.` : said - right > 8 ? `You have been too bold: lower your odds by about ${r1(said - right)} points.` : right - said > 8 ? `You have been too timid: your calls came true ${r1(right - said)} points more often than you said.` : "Your odds have matched what happened." };
}
const missing = (m: string) => (/agent_calls|schema cache/.test(m) ? "The scorebook isn't set up on the live database yet: update 20270108090000_agent_calls needs applying. Carry on without it." : m);
const at = async (id: string, when: number) => { const [y, m, d] = new Date(when).toISOString().slice(0, 10).split("-"), x = await politeGet(`https://api.coingecko.com/api/v3/coins/${id}/history?date=${d}-${m}-${y}&localization=false`); return Number(x?.market_data?.current_price?.usd); };

/** `db` must be the server's own connection: signed-in people can read the scorebook but not change it. */
export async function runCall(db: any, by: string, name: string, a: any): Promise<any> {
  if (name === "make_call") {
    const coin = String(a?.coin ?? "").trim().toLowerCase(), days = Number(a?.days), probability = Math.round(Number(a?.probability)), reason = clean(a?.reason).slice(0, 400), signs = [...new Set((Array.isArray(a?.based_on) ? a.based_on : []).filter((s: any) => SIGNS.includes(s)))].slice(0, 4);
    if (!/^[a-z0-9-]{1,60}$/.test(coin) || !CLAIMS.includes(a?.claim) || ![30, 90, 180].includes(days) || !(probability >= 50 && probability <= 95) || reason.length < 15 || !signs.length) return { error: "Give a CoinGecko id, a claim, 30, 90 or 180 days, odds from 50 to 95, a reason with its figure, and what it is based on." };
    if (coin === "bitcoin" && /bitcoin/.test(a.claim)) return { error: "Bitcoin can't be compared with itself. Use rises or falls." };
    const { data: open, error: e } = await db.from("agent_calls").select("id,claim").eq("coin_id", coin).eq("days", days).is("happened", null).gt("created_at", new Date(Date.now() - 14 * DAY).toISOString()).limit(5); if (e) return { error: missing(e.message) };
    if (open?.length) return { error: "You made a call on this coin for the same period in the last two weeks. Making another would only count the same view twice." };
    const p = await politeGet(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${coin},bitcoin`), row = Array.isArray(p) ? p.find((x: any) => x.id === coin) : null, btc = Array.isArray(p) ? p.find((x: any) => x.id === "bitcoin") : null; if (!good(row?.current_price) || !good(btc?.current_price)) return { error: "The price couldn't be read, so the call wasn't saved. Try once more." };
    const { data, error } = await db.from("agent_calls").insert({ created_by: by, coin_id: coin, name: clean(row.name).slice(0, 80), claim: a.claim, days, probability, reason, signs, price_usd: row.current_price, btc_usd: btc.current_price, due_at: new Date(Date.now() + days * DAY).toISOString() }).select("id,due_at").single(); if (error) return { error: missing(error.message) };
    return { saved: true, due: String(data.due_at).slice(0, 10), note: "In the private scorebook. Never put it in a report, an alert or anything a client sees." };
  }
  const { data, error } = await db.from("agent_calls").select("*").order("created_at", { ascending: false }).limit(300); if (error) return { error: missing(error.message) };
  const calls = (data ?? []) as Call[], due = calls.filter((c) => c.happened === null && Date.parse(c.due_at) < Date.now() - DAY).sort((a, b) => a.due_at.localeCompare(b.due_at)).slice(0, 6); let unread = 0;
  for (const c of due) {
    const when = Date.parse(c.due_at), btc = await at("bitcoin", when), coin = c.coin_id === "bitcoin" ? btc : await at(c.coin_id, when); if (!good(coin) || !good(btc)) { unread++; continue; }
    const happened = cameTrue(c.claim, [Number(c.price_usd), coin], [Number(c.btc_usd), btc]), patch = { happened, score: scoreOf(c.probability, happened), end_price_usd: coin, end_btc_usd: btc, marked_at: new Date().toISOString() };
    const { error: e } = await db.from("agent_calls").update(patch).eq("id", c.id).is("happened", null); if (!e) Object.assign(c, patch);
  }
  return { ...report(calls), ...(unread ? { could_not_be_marked_now: unread } : {}), latest: calls.slice(0, 8).map((c) => ({ coin: c.name, claim: c.claim, days: c.days, odds: c.probability, made: c.created_at.slice(0, 10), result: c.happened === null ? `due ${c.due_at.slice(0, 10)}` : c.happened ? "came true" : "didn't come true", reason: c.reason })), private: "For the administrator only. Never quote it to clients or use it to promote the service." };
}
