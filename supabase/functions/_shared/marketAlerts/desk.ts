// Works an alert through its stages, one AI call at a time, saving after each: study, draft, revise, CIO check, and one more round if
// the CIO sends it back. It ends as ready for the owner to approve, or held with the reasons. Nothing here sends anything.
import { ask } from "../strategy/analyse.ts";
import { ALERT_MODEL, asText, build, CHECK_TOOL, checkPrompt, complete, DRAFT_TOOL, draftPrompt, judge, revisePrompt, tidy, type Alert, type Check, type Draft, type Reported } from "./draft.ts";
import { quotes, study, type Study } from "./study.ts";
import { wordingProblem } from "./wording.ts";

export type Stage = "draft" | "revise" | "check" | "revise_again" | "check_again" | "done";
export interface Row { id: string; asset_id: string; status: "working" | "ready" | "held" | "approved" | "declined"; stage: Stage; study: Study; draft: Draft | null; faults: string[]; alert: Alert | null; cio: Check | null; reported: Reported[]; versions: unknown[]; note: string | null; created_at: string; expires_at: string }
export const LASTS = 2 * 3_600_000, MOVED = 2;
export const stageLabel: Record<Stage, string> = { draft: "Drafting", revise: "The agent is revising its own draft", check: "The CIO is checking it", revise_again: "Correcting what the CIO sent back", check_again: "The CIO is checking the correction", done: "Finished" };

export function readReported(v: unknown, known: (u: string) => boolean): Reported[] {
  return (Array.isArray(v) ? v : []).slice(0, 3).flatMap((x: any): Reported[] => { const text = String(x?.text ?? "").replace(/\s+/g, " ").trim().slice(0, 300), url = String(x?.url ?? "").trim(); return text.length > 15 && /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}([/?#]\S*)?$/i.test(url) && known(url) && !wordingProblem(text) ? [{ text, url }] : []; });
}
/** The reasons alerts were sent back or declined in the past month, newest first. This is how the desk learns from the owner and the CIO. */
export async function lessons(sb: any): Promise<string[]> {
  const { data } = await sb.from("market_alerts").select("status,note,cio").in("status", ["declined", "held"]).gt("created_at", new Date(Date.now() - 30 * 86_400_000).toISOString()).order("created_at", { ascending: false }).limit(20);
  return lessonsFrom(data ?? []);
}
export function lessonsFrom(rows: { status: string; note: string | null; cio: Check | null }[]): string[] {
  const said = rows.flatMap((r) => [...(r.status === "declined" && r.note && !/^Stopped:/.test(r.note) ? [`The owner declined one: ${r.note}`] : []), ...(r.cio?.faults ?? []).map((f) => f.problem)]).map((x) => x.replace(/\s+/g, " ").trim().slice(0, 220)).filter((x) => x.length > 12);
  return [...new Set(said)].slice(0, 8);
}
/** Starts an alert. Refused when nothing unusual has happened, or the same thing was raised in the last day and hasn't grown. */
export async function begin(sb: any, by: string, coin: string, reported: Reported[]): Promise<Row | { error: string }> {
  const s = await study(coin.trim().toLowerCase()); if ("error" in s) return s;
  if (!s.triggers.length) return { error: `Nothing about ${s.coin.name} is unusual enough for an alert right now: ${s.facts[0]!.text} Alerts go out only when a fixed rule is met.` };
  const { data: before, error: e } = await sb.from("market_alerts").select("study,status").eq("asset_id", s.coin.id).in("status", ["working", "ready", "approved"]).gt("created_at", new Date(Date.now() - 86_400_000).toISOString()).limit(20); if (e) return { error: missing(e.message) };
  const same = (before ?? []).find((b: any) => b.study.triggers[0]?.id === s.triggers[0]!.id && Math.sign(b.study.change_24h) === Math.sign(s.change_24h) && Math.abs(s.change_24h) < Math.abs(b.study.change_24h) * 1.5); if (same) return { error: `An alert about the same thing for ${s.coin.name} was raised in the last 24 hours, and the move hasn't grown by half since. Another would repeat it.` };
  const { data, error } = await sb.from("market_alerts").insert({ asset_id: s.coin.id, created_by: by, study: { ...s, lessons: await lessons(sb) }, reported, stage: "draft", expires_at: new Date(Date.parse(s.at) + LASTS).toISOString() }).select("*").single(); return error ? { error: missing(error.message) } : data;
}
export const missing = (m: string) => (/market_alerts|schema cache/.test(m) ? "Market alerts aren't installed on the live database yet: update 20270102090000_market_alerts needs applying." : m);

/** One step. Each is a single AI call, so a slow one can be tried again without losing the work before it. */
export async function step(sb: any, fn: string, row: Row): Promise<Row> {
  if (row.status !== "working") return row; const s = row.study, save = async (p: Partial<Row>): Promise<Row> => { const { data, error } = await sb.from("market_alerts").update(p).eq("id", row.id).eq("status", "working").eq("stage", row.stage).select("*").maybeSingle(); if (error) throw new Error(missing(error.message)); if (data) return data; const { data: now } = await sb.from("market_alerts").select("*").eq("id", row.id).single(); return now; };
  const hold = (note: string, more: Partial<Row> = {}) => save({ status: "held", stage: "done", note, ...more });
  if (row.stage === "check" || row.stage === "check_again") {
    const cio = judge(await ask(fn, ALERT_MODEL, checkPrompt(s, row.alert!), CHECK_TOOL)); if (!cio) throw new Error("The CIO's check didn't come back. Try again.");
    const versions = [...row.versions, { stage: row.stage, at: new Date().toISOString(), cio }];
    if (cio.ruling === "ready") return await save({ status: "ready", stage: "done", cio, versions });
    if (cio.ruling === "reject" || row.stage === "check_again") return await hold(cio.headline || "The CIO didn't pass it.", { cio, versions });
    return await save({ stage: "revise_again", cio, versions, faults: cio.faults.map((f) => `${f.where}: ${f.problem} ${f.fix}`) });
  }
  const raw = await ask(fn, ALERT_MODEL, row.stage === "draft" ? draftPrompt(s, row.reported) : revisePrompt(s, row.reported, row.draft!, row.faults), DRAFT_TOOL); if (!raw) throw new Error("The draft didn't come back. Try again.");
  const { draft, faults } = tidy(raw, s), versions = [...row.versions, { stage: row.stage, at: new Date().toISOString(), raw, faults }];
  if (row.stage === "draft") return await save({ stage: "revise", draft, faults, versions });
  if (!complete(draft)) return await hold(`The draft lost too much when unsupported lines were taken out. ${faults[0] ?? ""}`, { draft, faults, versions });
  return await save({ stage: row.stage === "revise" ? "check" : "check_again", draft, faults, versions, alert: build(s, draft, row.reported) });
}
/** Runs the stages that fit in the time. */
export async function work(sb: any, fn: string, row: Row, until: number, told: (s: Stage) => unknown = () => {}): Promise<Row> { while (row.status === "working" && Date.now() < until) { await told(row.stage); row = await step(sb, fn, row); } return row; }

/** Whether a ready alert is still true enough to send. */
export async function stillTrue(row: Row): Promise<string | null> {
  if (Date.now() > Date.parse(row.expires_at)) return "This alert is more than two hours old. Ask for a new one, so clients get current figures.";
  const q = (await quotes([row.asset_id]))?.[0]; if (!q) return "The current price couldn't be checked, so nothing was sent. Try again in a minute.";
  const moved = (q.usd / row.study.usd - 1) * 100; return Math.abs(moved) > MOVED ? `The price has moved ${Math.abs(moved).toFixed(1)}% since this was written. Ask for a new alert.` : null;
}
export { asText };
