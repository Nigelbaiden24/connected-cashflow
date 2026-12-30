// Takes a crypto report through its stages, each in a run of its own: figures measured live, written, put into plain words, checked by the CIO, corrected if it is
// sent back (a second time only when what is left is minor), and checked again. It ends as passed, for the owner to publish, or held with the reasons. Nothing here publishes.
import { ask } from "./strategy/analyse.ts";
import { blocksOf, grounded, judgeReport, liveSources, nextStep, queries, REPORT_CHECK, reportCheckPrompt, reportText, sameFacts, tipsIn, tooSure, unmatched, type Ruling } from "./cryptoReport.ts";
import { composeReport } from "./reportComposer.ts";
import { bodyOf, citations, factsOf, minutesOf, runGeneration, writeReport, type Work } from "./researchReportGenerator.ts";
import { isReportType, REPORT_TYPES, researchBrief, scoreReport } from "./researchStandard.ts";

const PRO = "google/gemini-2.5-pro", FN = "research-report-generator", DAILY = 10;
export interface Cio extends Partial<Ruling> { state: "writing" | "checking" | "revising" | "passed" | "held" | "failed"; round: number; note?: string; at?: string; plain?: boolean }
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
/** What the CIO found wrong with reports held in the past month, so the next one doesn't repeat it. */
export async function lessons(admin: any): Promise<string[]> {
  const { data } = await table(admin).select("intelligence").eq("asset_type", "crypto").eq("intelligence->cio->>state", "held").gt("created_at", new Date(Date.now() - 30 * 86_400_000).toISOString()).order("created_at", { ascending: false }).limit(8);
  return [...new Set(((data ?? []) as any[]).flatMap((r) => (r.intelligence?.cio?.faults ?? []).slice(0, 3).map((f: Ruling["faults"][number]) => String(f.problem ?? "").replace(/\s+/g, " ").trim().slice(0, 240))).filter((x) => x.length > 12))].slice(0, 8);
}
export async function write(admin: any, id: string) {
  const row = await read(admin, id), a = row.intelligence?.asked, live = row.intelligence?.live; if (!a || !live || row.intelligence.cio?.state !== "writing") return;
  try { await runGeneration({ assetType: "crypto", topic: a.topic, ticker: a.ticker ?? "", reportType: a.type, live, question: a.question, lessons: await lessons(admin), extraUrls: a.extraUrls, createdBy: a.by, admin, rowId: id }); }
  catch (e) { const note = String((e as Error).message ?? e).slice(0, 600); console.error("report failed:", note); await table(admin).update({ excerpt: "Not finished.", intelligence: { cio: { state: "failed", round: 0, note, at: new Date().toISOString() } } }).eq("id", id); }
}

const PLAIN = `PLAIN WORDS: write for someone who trades a little crypto and reads a good newspaper. Short sentences, everyday words, one idea at a time. Say "dollar coins (stablecoins)" the first time, "people betting on a rise" for longs, "money left in lending and trading apps" for total value locked, "bitcoin's share of the market" for dominance. Never write "liquidity regime", "velocity", "churn", "breadth", "retrenchment", "cascade", "rotation regime", "capital flight" or "zero-sum". Keep the doubt as well: where the draft says figures suggest or fit something, don't turn it into a plain fact, and never add a reason why people acted. Keep every figure, every [n] marker, every section, table and chart, and don't add a figure or a claim. Publish the whole report.`;
/** One stage. The report stays under the publishing bar until the CIO passes it. */
export async function check(sb: any, id: string): Promise<void> {
  const row = await read(sb, id), w: Work | undefined = row.intelligence?.work, was: Cio | undefined = row.intelligence?.cio; if (!w || was?.state !== "checking") return;
  const text = reportText(w.parsed), found = tipsIn(text), blocks = blocksOf(w.context), sure = tooSure(text, w.parsed.data_gaps ?? []), raw = await ask(FN, PRO, reportCheckPrompt(w.context, w.parsed, [...found, ...sure, ...unmatched(w.parsed, blocks), ...queries(`${w.date} ${text}`, w.context), ...w.score.failures]), REPORT_CHECK), r = judgeReport(raw, found, blocks, sure), at = new Date().toISOString();
  if (!r) { await save(sb, id, "checking", { intelligence: { ...row.intelligence, cio: { ...was, note: "The CIO's check didn't come back. Ask for the check again.", at } } }); return; }
  const { work: _done, ...kept } = row.intelligence;
  if (r.ruling === "ready" && w.score.score < 75) { r.ruling = "fix"; r.faults.push(...w.score.failures.slice(0, 6).map((f) => ({ where: "Standard", problem: f, fix: "" }))); }
  if (r.ruling === "ready") { await save(sb, id, "checking", { quality_score: w.score.score, intelligence: { ...kept, cio: { ...r, state: "passed", round: was.round, at } } }); return; }
  // What is left after a correction gets one more only if it is minor, or is cured by taking words out: no advice and no persuasion.
  const small = was.round === 1 && r.ruling === "fix" && !found.length && !r.persuades && r.useful >= 6 && r.faults.length > 0 && r.faults.length <= 6 && r.faults.every((f) => f.minor || f.cut);
  if (r.ruling === "reject" || (was.round > 0 && !small)) { await save(sb, id, "checking", { intelligence: { ...kept, cio: { ...r, state: "held", round: was.round, note: r.headline || "The CIO didn't pass it.", at } } }); return; }
  if (await save(sb, id, "checking", { intelligence: { ...row.intelligence, cio: { ...r, state: "revising", round: was.round, at } } })) await nextStep({ revise: id });
}
export async function revise(sb: any, id: string): Promise<void> {
  const row = await read(sb, id), w: Work | undefined = row.intelligence?.work, was: Cio | undefined = row.intelligence?.cio; if (!w || was?.state !== "revising") return;
  const { work: _w, ...kept } = row.intelligence, at = new Date().toISOString(), hold = (note: string) => save(sb, id, "revising", { intelligence: { ...kept, cio: { ...was, state: "held", note, at } } });
  const brief = `ASSET TYPE: crypto\nTOPIC: ${w.topic}${w.ticker ? ` (${w.ticker})` : ""}\nREPORT DATE: ${w.date}\nREPORT TYPE: ${REPORT_TYPES[w.type]}\n\nRESEARCH CONTEXT (${w.sources.length} numbered sources):\n${w.context}`;
  if (was.plain) {
    const { plain: _p, ...cio } = was, next = { ...cio, state: "checking" as const, at }, said = await writeReport(PRO, researchBrief(w.type, "crypto"), brief, `This is the finished draft:\n${JSON.stringify(w.parsed).slice(0, 60_000)}\n\n${PLAIN}`).catch(() => null);
    const p = said && grounded(said, blocksOf(w.context), !!w.earlier), s = p && scoreReport(p, w.sources, citations(p, w.sources.length));
    // The rewrite is used only if every figure and source came through it, and it didn't bring in advice or odds.
    const better = p && s && s.score >= Math.min(75, w.score.score) && sameFacts(w.parsed, p) && tipsIn(reportText(p)).length <= tipsIn(reportText(w.parsed)).length;
    if (!better) { if (await save(sb, id, "revising", { intelligence: { ...row.intelligence, cio: next } })) await nextStep({ check: id }); return; }
    const pages = composeReport(p, { assetType: "crypto", topic: w.topic, ticker: w.ticker, reportDate: w.date }, w.sources, s);
    if (await save(sb, id, "revising", { title: String(p.title).slice(0, 200), excerpt: String(p.excerpt ?? "").slice(0, 500), pages, html_content: bodyOf(pages), page_count: pages.length, reading_time_minutes: minutesOf(pages), quality_score: Math.min(s.score, 74), intelligence: { ...factsOf(p, s, w.type, w.sources), cio: next, work: { ...w, parsed: p, score: s } } })) await nextStep({ check: id });
    return;
  }
  const feedback = `This is your draft:\n${JSON.stringify(w.parsed).slice(0, 45_000)}\n\nThe chief investment officer sent it back:\n- ${(was.faults ?? []).map((f) => `${f.where}: ${f.problem} ${f.fix}`).join("\n- ") || was.headline}${was.persuades ? "\n- It reads as trying to persuade. Give both sides equal weight and leave the decision to the reader." : ""}${(was.useful ?? 10) < 6 ? "\n- It tells an experienced reader too little. Find what price, use, supply and positioning say together that none says alone." : ""}\nPublish the whole report again with these cured, using only the numbered sources. Keep what was right. If a fault can't be cured from the sources, take the claim out. ${PLAIN}`;
  const written = await writeReport(PRO, researchBrief(w.type, "crypto"), brief, feedback), parsed = written && grounded(written, blocksOf(w.context), !!w.earlier);
  if (!parsed) { await hold("The correction didn't come back, so it stays held. Start the report again."); return; }
  const cited = citations(parsed, w.sources.length), score = scoreReport(parsed, w.sources, cited); if (score.score < 75) { await hold(`The corrected report scored ${score.score}/100, under the 75 needed. ${score.failures.slice(0, 3).join(" ")}`); return; }
  const pages = composeReport(parsed, { assetType: "crypto", topic: w.topic, ticker: w.ticker, reportDate: w.date }, w.sources, score), type = isReportType(parsed.report_type) ? parsed.report_type : w.type;
  const ok = await save(sb, id, "revising", { title: String(parsed.title).slice(0, 200), excerpt: String(parsed.excerpt ?? "").slice(0, 500), pages, html_content: bodyOf(pages), page_count: pages.length, reading_time_minutes: minutesOf(pages), ai_score: Math.max(0, Math.min(5, Number(parsed.conviction ?? 3))), report_type: type, quality_score: Math.min(score.score, 74), intelligence: { ...factsOf(parsed, score, type, w.sources), cio: { ...was, state: "checking", round: (was.round ?? 0) + 1, at }, work: { ...w, parsed, type, score } } });
  if (ok) await nextStep({ check: id });
}
/** Starts a stuck report again from the stage it reached. */
export async function resume(sb: any, id: string): Promise<{ ok: true } | { error: string }> {
  const s = (await read(sb, id)).intelligence?.cio?.state; if (s !== "checking" && s !== "revising") return { error: s === "writing" ? "It is still being written." : "That report's check is finished. Start a new report to try again." };
  await nextStep(s === "checking" ? { check: id } : { revise: id }); return { ok: true };
}
