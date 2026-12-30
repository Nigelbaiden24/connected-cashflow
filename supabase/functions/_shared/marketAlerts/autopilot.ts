// The automatic mode: one short check every ten minutes, and only while the owner has it switched on. Each check moves things along by one
// step: it sends what has passed, restarts what stalled, and starts something new when there is reason to and the limits allow it.
// The database decides what may go out (auto_send_market_alert, auto_send_report), so nothing here can pass a limit or skip the CIO.
import { begin, stillTrue, type Row } from "./desk.ts";
import { scan } from "./study.ts";

const HOUR = 3_600_000, ago = (h: number) => new Date(Date.now() - h * HOUR).toISOString(), CREDITS = /\b(402|429)\b|credits|AI limit/i;
export interface Settings { alerts: boolean; reports: boolean; alerts_a_day: number; reports_a_week: number; held_at: string | null; switched_by: string; subscribers: number }
interface Log { id: string; at: string; updated_at: string; kind: string; item: string; subject: string; state: string; said: string | null }
export interface Tools {
  coins: () => Promise<string[]>;
  /** Carries an alert through its stages in the background. */
  run: (row: Row) => void;
  /** Phone, email and text for something already in members' accounts. */
  send: (id: string) => Promise<unknown>; notify: (id: string) => Promise<unknown>;
  report: (body: Record<string, unknown>) => Promise<any>;
}

// ───────── What to write next ─────────
export interface Plan { key: string; type: string; topic: string; question: string; coins?: string[]; ticker?: string }
/** The regular programme. Subjects a paying reader can't answer from headlines, each settled by live figures. */
export const PROGRAMME: Plan[] = [
  { key: "money", type: "market_outlook", topic: "Is new money entering crypto?", question: "Over the past 30 days, is new money entering crypto or is existing money moving between coins and networks? Set dollar-coin supply, deposits corrected for prices, trading, and how many coins beat bitcoin against each other, and say which figure decides it." },
  { key: "crowded", type: "positioning", topic: "Who is crowded in crypto futures and options", question: "Which side is crowded in bitcoin and ether, counted in coins and not dollars, what does it cost to stay there, and what do options charge for swings compared with the swings there have been?", coins: ["bitcoin", "ethereum"] },
  { key: "ethereum", type: "fundamentals", topic: "Ethereum: who pays, and what reaches holders", question: "Who pays to use Ethereum, how has that changed, how much of it reaches people who hold ether, and does its price move with any of it?", coins: ["ethereum"], ticker: "ETH" },
  { key: "bitcoin", type: "onchain", topic: "Bitcoin's network: use, cost and security", question: "Is the bitcoin network being used more or less than in the past year, what are miners paid for securing it, and do those figures agree with the price?", coins: ["bitcoin"], ticker: "BTC" },
  { key: "exchanges", type: "sector", topic: "Decentralised exchanges: trading, fees and who earns them", question: "Is trading on decentralised exchanges growing, which projects take the fees, and what do holders of their coins receive?", coins: ["uniswap", "hyperliquid"] },
  { key: "solana", type: "fundamentals", topic: "Solana: use without the rewards", question: "How much of Solana's use would remain without rewards, who pays its fees, and how do deposits look once the coin's own price is taken out?", coins: ["solana"], ticker: "SOL" },
  { key: "networks", type: "comparison", topic: "Ethereum, Solana and BNB Chain on the same measures", question: "On the same dates and measures, how do Ethereum, Solana and BNB Chain compare on dollar coins, deposits corrected for price, fees and trading, and where do the measures disagree?", coins: ["ethereum", "solana", "binancecoin"] },
  { key: "supply", type: "tokenomics", topic: "Supply arriving: which large coins are still being issued", question: "For XRP, Solana and Hyperliquid's coin, how much new supply arrives in the next year, who receives it, and how does it compare with a normal day's trading?", coins: ["ripple", "solana", "hyperliquid"] },
];
/** The subject left alone longest. The market question comes round after every other one, because it changes fastest. */
export function nextReport(recent: { subject: string }[]): Plan {
  const last = (k: string) => { const i = recent.findIndex((r) => r.subject === k); return i < 0 ? Infinity : i; }; if (last("money") >= 2) return PROGRAMME[0]!;
  return PROGRAMME.slice(1).reduce((best, p) => (last(p.key) > last(best.key) ? p : best));
}
/** Hours to leave between reports, so a week's worth is spread over the week. */
export const spacing = (aWeek: number) => (7 * 24) / Math.max(1, aWeek) - 2;

// ───────── One check ─────────
export async function tick(sb: any, t: Tools): Promise<string> {
  const { data: s, error } = await sb.rpc("autopilot_claim"); if (error) throw error; if (!s) return "Switched off, or a check is already running.";
  const said: string[] = [];
  try {
    if (!s.subscribers) said.push("Nobody has a paid membership yet, so nothing was written.");
    else {
      // One part failing doesn't stop the other.
      for (const [on, part, name] of [[s.alerts, alerts, "Alerts"], [s.reports, reports, "Reports"]] as const) if (on) { const x = await part(sb, s, t).catch((e: Error) => { if (e instanceof Halt) throw e; return `stopped: ${e.message}`; }); said.push(`${name}: ${x}`); }
    }
  } catch (e) { if (!(e instanceof Halt)) throw e; await sb.rpc("autopilot_pause", { _why: e.message }); said.push(e.message); }
  finally { await sb.from("autopilot").update({ running_since: null, last_said: said.join(" ").slice(0, 600) }).eq("id", true); }
  return said.join(" ");
}
/** Something the owner has to put right. Everything is switched off. */
class Halt extends Error {}
const OUT = "The AI credits or today's AI limit have run out, so automatic mode switched itself off. Top up, then switch it on again.";

async function logs(sb: any, kind: string, hours: number): Promise<Log[]> { const { data, error } = await sb.from("autopilot_log").select("*").eq("kind", kind).gt("at", ago(hours)).order("at", { ascending: false }).limit(100); if (error) throw error; return data ?? []; }
const mark = async (sb: any, l: Log, state: string, said: string) => { await sb.from("autopilot_log").update({ state, said: said.slice(0, 500), updated_at: new Date().toISOString() }).eq("id", l.id).eq("state", "started"); };
/** Three failures in a row mean something is broken, and trying again only spends money. */
function broken(l: Log[], what: string) { const done = l.filter((x) => x.state !== "started").slice(0, 3); if (done.length === 3 && done.every((x) => x.state === "stopped")) throw new Halt(`The last three ${what} stopped before they finished, so automatic mode switched itself off. The last reason: ${done[0]!.said ?? "unknown"}`); }

async function alerts(sb: any, s: Settings, t: Tools): Promise<string> {
  if (!s.held_at || Date.now() - Date.parse(s.held_at) > 30 * 24 * HOUR) throw new Halt("It's been 30 days since you confirmed which coins you or the business hold. Members are told this, so confirm the list and switch it on again.");
  const l = await logs(sb, "alert", 48), open = l.filter((x) => x.state === "started");
  for (const x of open) {
    const { data: r, error } = await sb.from("market_alerts").select("*").eq("id", x.item).maybeSingle(); if (error) throw error; if (!r) { await mark(sb, x, "stopped", "The alert was deleted."); continue; }
    if (r.status === "working") {
      if (CREDITS.test(r.note ?? "")) { await mark(sb, x, "stopped", r.note); throw new Halt(OUT); }
      if (Date.now() - Date.parse(r.created_at) > HOUR) { await sb.from("market_alerts").update({ status: "held", stage: "done", note: "It took too long to finish, so its figures are out of date." }).eq("id", r.id).eq("status", "working"); await mark(sb, x, "stopped", r.note ?? "It took too long to finish."); continue; }
      if (r.note || Date.now() - Date.parse(r.updated_at) > 180_000) { await sb.from("market_alerts").update({ note: null }).eq("id", r.id).eq("status", "working"); t.run(r); } return `${r.study.coin.name} is being written.`;
    }
    if (r.status !== "ready") { await mark(sb, x, r.status === "approved" ? "sent" : "held", r.status === "approved" ? "You sent it yourself." : r.note ?? "Not passed."); continue; }
    const old = await stillTrue(r); if (old && /couldn't be checked/.test(old)) return "waiting for a current price before sending."; if (old) { await mark(sb, x, "held", old); continue; }
    const { data: done, error: no } = await sb.rpc("auto_send_market_alert", { _id: r.id }); if (no) { await mark(sb, x, "held", no.message); continue; }
    // It is in members' accounts from here on. A failed notification is worth knowing about and mustn't send it twice.
    const out: any = await t.send(done.id).catch((e: Error) => ({ error: e.message })); if (out?.error) await sb.from("autopilot_log").update({ said: `Sent to ${done.people} people in the app. The rest stopped: ${String(out.error).slice(0, 300)}` }).eq("id", x.id);
    return `sent "${done.title}" to ${done.people} people.`;
  }
  broken(l, "alerts");
  const day = l.filter((x) => Date.parse(x.at) > Date.now() - 24 * HOUR), sent = l.filter((x) => x.state === "sent" && Date.parse(x.updated_at) > Date.now() - 24 * HOUR).length;
  if (sent >= s.alerts_a_day) return "today's limit has been reached."; if (day.length >= s.alerts_a_day * 2 + 2) return "enough have been tried today.";
  const seen: any = await scan(await t.coins()); if (seen.error) return seen.error;
  const { data: near, error: e2 } = await sb.from("market_alerts").select("asset_id").gt("created_at", ago(12)); if (e2) throw e2; const lately = new Set((near ?? []).map((x: any) => x.asset_id));
  for (const c of seen.unusual.filter((x: any) => !lately.has(x.coin)).slice(0, 3)) {
    const row = await begin(sb, s.switched_by, c.coin, []); if ("error" in row) continue;
    const { error: e3 } = await sb.from("autopilot_log").insert({ kind: "alert", item: row.id, subject: c.name, state: "started", said: c.triggers.join("; ").slice(0, 300) }); if (e3) throw e3;
    t.run(row); return `started one on ${c.name}.`;
  }
  return "nothing unusual enough.";
}

async function reports(sb: any, s: Settings, t: Tools): Promise<string> {
  const l = await logs(sb, "report", 24 * 60), open = l.filter((x) => x.state === "started");
  for (const x of open) {
    const { data: r, error } = await sb.from("generated_research_reports").select("id,title,status,quality_score,intelligence").eq("id", x.item).maybeSingle(); if (error) throw error; const c = r?.intelligence?.cio, age = Date.now() - Date.parse(x.at);
    if (!r || r.status !== "draft") { await mark(sb, x, r?.status === "promoted" ? "sent" : "stopped", r?.status === "promoted" ? "You published it yourself." : "The report was deleted or archived."); continue; }
    if (c?.state === "passed") {
      const { data: done, error: no } = await sb.rpc("auto_send_report", { _id: r.id }); if (no) { await mark(sb, x, "held", `${no.message} It is in the drafts for you to decide.`); continue; }
      const out: any = await t.notify(done.id).catch((e: Error) => ({ error: e.message })); if (out?.error) await sb.from("autopilot_log").update({ said: `Published and sent to ${done.people} people. Phone notifications: ${String(out.error).slice(0, 300)}` }).eq("id", x.id);
      return `published "${done.title}" and sent it to ${done.people} people.`;
    }
    if (c?.state === "held" || c?.state === "failed") { const why = c.note ?? c.headline ?? "Not passed."; await mark(sb, x, c.state === "failed" ? "stopped" : "held", why); if (CREDITS.test(why)) throw new Halt(OUT); continue; }
    if (age > 2 * HOUR) { await mark(sb, x, "stopped", c?.note ?? "It took too long to finish."); if (CREDITS.test(c?.note ?? "")) throw new Halt(OUT); continue; }
    if ((c?.state === "checking" || c?.state === "revising") && Date.now() - Date.parse(c.at) > 12 * 60_000) await t.report({ resume: r.id });
    return "one is being written.";
  }
  broken(l, "reports");
  const week = l.filter((x) => Date.parse(x.at) > Date.now() - 7 * 24 * HOUR), sent = l.filter((x) => x.state === "sent"), last = sent[0];
  if (sent.filter((x) => Date.parse(x.updated_at) > Date.now() - 7 * 24 * HOUR).length >= s.reports_a_week) return "this week's limit has been reached."; if (week.length >= s.reports_a_week * 2) return "enough have been tried this week.";
  if (last && Date.now() - Date.parse(last.updated_at) < spacing(s.reports_a_week) * HOUR) return "the next one isn't due yet."; if (l[0] && Date.now() - Date.parse(l[0].at) < 6 * HOUR) return "waiting a few hours before trying again.";
  const p = nextReport(l.map((x) => ({ subject: PROGRAMME.find((q) => q.topic === x.subject)?.key ?? x.subject })));
  const r = await t.report({ assetType: "crypto", topic: p.topic, reportType: p.type, question: p.question, coins: p.coins ?? [], ticker: p.ticker ?? "", by: s.switched_by }); if (!r?.id) return r?.error ?? "the report didn't start.";
  const { error } = await sb.from("autopilot_log").insert({ kind: "report", item: r.id, subject: p.topic, state: "started" }); if (error) throw error;
  return `started "${p.topic}".`;
}
