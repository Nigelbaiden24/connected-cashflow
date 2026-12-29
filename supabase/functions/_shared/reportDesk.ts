// Takes a crypto report through its stages, each in a run of its own: figures measured live, written, checked by the CIO, corrected once if it is sent back, and
// checked again. It ends as passed, for the owner to publish, or held with the reasons. Nothing here publishes.
import { ask } from "./strategy/analyse.ts";
import { blocksOf, judgeReport, liveSources, nextStep, queries, REPORT_CHECK, reportCheckPrompt, reportText, tipsIn, unmatched, type Ruling } from "./cryptoReport.ts";
import { composeReport } from "./reportComposer.ts";
import { bodyOf, citations, factsOf, minutesOf, runGeneration, writeReport, type Work } from "./researchReportGenerator.ts";
import { isReportType, REPORT_TYPES, researchBrief, scoreReport } from "./researchStandard.ts";

const PRO = "google/gemini-2.5-pro", FN = "research-report-generator", DAILY = 10;
export interface Cio extends Partial<Ruling> { state: "writing" | "checking" | "revising" | "passed" | "held" | "failed"; round: number; note?: string; at?: string }
const table = (sb: any) => sb.from("generated_research_reports");
async function read(sb: any, id: string) { const { data, error } = await table(sb).select("id,title,status,intelligence").eq("id", id).maybeSingle(); if (error) throw error; if (!data) throw new Error("That report doesn't exist."); return data; }
/** Saved only if the stage is still the one this run started from, so two runs can't overwrite each other. */
async function save(sb: any, id: string, from: Cio["state"], patch: Record<string, unknown>) { const { data, error } = await table(sb).update(patch).eq("id", id).eq("intelligence->cio->>state", from).select("id"); if (error) throw error; return !!data?.length; }

export interface Asked { topic: string; ticker?: string; type?: string; coins?: string[]; question?: string; extraUrls?: string[] }
/** Puts a row in the drafts at once, so a report that fails is seen to have failed. */
export async function begin(admin: any, by: string, a: Asked): Promise<{ id: string } | { error: string }> {
  const topic = String(a.topic ?? "").replace(/\s+/g, " ").trim().slice(0, 160); if (topic.length < 3) return { error: "Say what the report is about." };
  const since = new Date(Date.now() - 86_400_000).toISOString(), { data: recent, error: e } = await table(admin).select("id,title,intelligence").eq("asset_type", "crypto").gt("created_at", since).limit(50); if (e) return { error: e.message };
  if ((recent ?? []).length >= DAILY) return { error: `${DAILY} crypto reports have been started in the last 24 hours, which is the limit.` };
  if ((recent ?? []).filter((r: any) => r.intelligence?.cio?.state === "writing" && Date.now() - Date.parse(r.intelligence.cio.at) < 600_000).length >= 3) return { error: "Three reports are being written already. Wait for one to finish." };
  const type = isReportType(a.type) ? a.type : "deep_dive", { data, error } = await table(admin).insert({ asset_type: "crypto", title: topic, slug: `draft-${crypto.randomUUID().slice(0, 12)}`, ticker: a.ticker || null, excerpt: "Being written.", html_content: "<p>Being written.</p>", status: "draft", created_by: by, report_type: type, quality_score: 0, intelligence: { cio: { state: "writing", round: 0, at: new Date().toISOString() }, asked: { ...a, topic, type, by } } }).select("id").single();
  if (error) return { error: error.message }; await nextStep({ measure: data.id }); return data;
}
/** Reads the market, which can take two minutes because the free price service is slow to answer. */
export async function measure(admin: any, id: string) {
  const row = await read(admin, id), a = row.intelligence?.asked; if (!a || row.intelligence.live) return;
  const live = await liveSources(a.type, a.coins ?? [], a.topic, a.ticker ?? "").catch(() => []);
  // Without figures measured now it would only be a summary of web pages, so it stops and says so.
  if (live.length < 3) { await save(admin, id, "writing", { excerpt: "Not finished.", intelligence: { cio: { state: "failed", round: 0, note: "The live market figures couldn't be read, so nothing was written. The free price service is probably busy. Try again in a few minutes.", at: new Date().toISOString() } } }); return; }
  if (await save(admin, id, "writing", { intelligence: { ...row.intelligence, live } })) await nextStep({ write: id });
}
export async function write(admin: any, id: string) {
  const row = await read(admin, id), a = row.intelligence?.asked, live = row.intelligence?.live; if (!a || !live || row.intelligence.cio?.state !== "writing") return;
  try { await runGeneration({ assetType: "crypto", topic: a.topic, ticker: a.ticker ?? "", reportType: a.type, live, question: a.question, extraUrls: a.extraUrls, createdBy: a.by, admin, rowId: id }); }
  catch (e) { const note = String((e as Error).message ?? e).slice(0, 600); console.error("report failed:", note); await table(admin).update({ excerpt: "Not finished.", intelligence: { cio: { state: "failed", round: 0, note, at: new Date().toISOString() } } }).eq("id", id); }
}

/** One stage. The report stays under the publishing bar until the CIO passes it. */
export async function check(sb: any, id: string): Promise<void> {
  const row = await read(sb, id), w: Work | undefined = row.intelligence?.work, was: Cio | undefined = row.intelligence?.cio; if (!w || was?.state !== "checking") return;
  const text = reportText(w.parsed), found = tipsIn(text), raw = await ask(FN, PRO, reportCheckPrompt(w.context, w.parsed, [...found, ...unmatched(w.parsed, blocksOf(w.context)), ...queries(`${w.date} ${text}`), ...w.score.failures]), REPORT_CHECK), r = judgeReport(raw, found), at = new Date().toISOString();
  if (!r) { await save(sb, id, "checking", { intelligence: { ...row.intelligence, cio: { ...was, note: "The CIO's check didn't come back. Ask for the check again.", at } } }); return; }
  const { work: _done, ...kept } = row.intelligence;
  if (r.ruling === "ready" && w.score.score < 75) { r.ruling = "fix"; r.faults.push(...w.score.failures.slice(0, 6).map((f) => ({ where: "Standard", problem: f, fix: "" }))); }
  if (r.ruling === "ready") { await save(sb, id, "checking", { quality_score: w.score.score, intelligence: { ...kept, cio: { ...r, state: "passed", round: was.round, at } } }); return; }
  if (r.ruling === "reject" || was.round > 0) { await save(sb, id, "checking", { intelligence: { ...kept, cio: { ...r, state: "held", round: was.round, note: r.headline || "The CIO didn't pass it.", at } } }); return; }
  if (await save(sb, id, "checking", { intelligence: { ...row.intelligence, cio: { ...r, state: "revising", round: 0, at } } })) await nextStep({ revise: id });
}
export async function revise(sb: any, id: string): Promise<void> {
  const row = await read(sb, id), w: Work | undefined = row.intelligence?.work, was: Cio | undefined = row.intelligence?.cio; if (!w || was?.state !== "revising") return;
  const { work: _w, ...kept } = row.intelligence, at = new Date().toISOString(), hold = (note: string) => save(sb, id, "revising", { intelligence: { ...kept, cio: { ...was, state: "held", note, at } } });
  const feedback = `This is your draft:\n${JSON.stringify(w.parsed).slice(0, 45_000)}\n\nThe chief investment officer sent it back:\n- ${(was.faults ?? []).map((f) => `${f.where}: ${f.problem} ${f.fix}`).join("\n- ") || was.headline}${was.persuades ? "\n- It reads as trying to persuade. Give both sides equal weight and leave the decision to the reader." : ""}${(was.useful ?? 10) < 6 ? "\n- It tells an experienced reader too little. Find what price, use, supply and positioning say together that none says alone." : ""}\nPublish the whole report again with these cured, using only the numbered sources. Keep what was right. If a fault can't be cured from the sources, take the claim out.`;
  const parsed = await writeReport(PRO, researchBrief(w.type, "crypto"), `ASSET TYPE: crypto\nTOPIC: ${w.topic}${w.ticker ? ` (${w.ticker})` : ""}\nREPORT DATE: ${w.date}\nREPORT TYPE: ${REPORT_TYPES[w.type]}\n\nRESEARCH CONTEXT (${w.sources.length} numbered sources):\n${w.context}`, feedback);
  if (!parsed) { await hold("The correction didn't come back, so it stays held. Start the report again."); return; }
  const cited = citations(parsed, w.sources.length), score = scoreReport(parsed, w.sources, cited); if (score.score < 75) { await hold(`The corrected report scored ${score.score}/100, under the 75 needed. ${score.failures.slice(0, 3).join(" ")}`); return; }
  const pages = composeReport(parsed, { assetType: "crypto", topic: w.topic, ticker: w.ticker, reportDate: w.date }, w.sources, score), type = isReportType(parsed.report_type) ? parsed.report_type : w.type;
  const ok = await save(sb, id, "revising", { title: String(parsed.title).slice(0, 200), excerpt: String(parsed.excerpt ?? "").slice(0, 500), pages, html_content: bodyOf(pages), page_count: pages.length, reading_time_minutes: minutesOf(pages), ai_score: Math.max(0, Math.min(5, Number(parsed.conviction ?? 3))), report_type: type, quality_score: Math.min(score.score, 74), intelligence: { ...factsOf(parsed, score, type, w.sources), cio: { ...was, state: "checking", round: 1, at }, work: { ...w, parsed, type, score } } });
  if (ok) await nextStep({ check: id });
}
/** Starts a stuck report again from the stage it reached. */
export async function resume(sb: any, id: string): Promise<{ ok: true } | { error: string }> {
  const s = (await read(sb, id)).intelligence?.cio?.state; if (s !== "checking" && s !== "revising") return { error: s === "writing" ? "It is still being written." : "That report's check is finished. Start a new report to try again." };
  await nextStep(s === "checking" ? { check: id } : { revise: id }); return { ok: true };
}
