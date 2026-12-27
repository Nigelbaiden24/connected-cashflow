// Creates the numbered folder for a deal: 43 documents (PDF and Word), an Excel workbook, the photos, any real
// certificates an admin has added, one zip of everything and a client pack.
//   Admin or agent: { opportunity_id }                 researches, writes and builds the folder.
//   Admin:          { opportunity_id, refresh: true }  rebuilds from the saved research after a change. No AI or searches.
//   Timer:          { triggered_by: "cron" }           takes the next queued deal, only while the switchboard job is on.
// The work is split into short steps that each call the next, because one request may only use a little processing time.
// It replies 202 at once; the admin screen follows public.deal_packages.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { identify, internalHeaders } from "../_shared/guard.ts";
import { meteredFetch } from "../_shared/metered.ts";
import { evidenceOf, folderName, groundWritten, groupOf, publicHttps, sourcesOf, WRITER_TOOL, writerPrompt, type Deal, type Source, type Written } from "../_shared/dealPackage/content.ts";
import { checkFigures, choosePages, FIGURES_TOOL, figuresPrompt, NO_FIGURES, queriesFor, type Figures, type SourcePage } from "../_shared/dealPackage/research.ts";
import { cleanTerms, type Company } from "../_shared/dealPackage/finance.ts";
import { joinEvidence, type PageAnalysis, reviewNotes, workOut } from "../_shared/dealPackage/figures.ts";
import { faultsOf, planDossier, SECTIONS, TITLES, type Audience } from "../_shared/dealPackage/dossier.ts";
import { readPhoto, type Photo } from "../_shared/dealPackage/photo.ts";
import { toPdf } from "../_shared/dealPackage/pdf.ts";
import { toDocx } from "../_shared/dealPackage/word.ts";
import { toXlsx, toZip } from "../_shared/dealPackage/sheet.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
// Folders are made only for deals approved for the Stanford Berkswell Opportunities page (user's rule, 2026-12-21).
const SITE = "stanford-berkswell";
const approvedForSite = (d: { status?: string | null; platform?: string | null } | null) => d?.status === "active" && d?.platform === SITE;
const NOT_APPROVED = "Folders are made only for deals approved for the Opportunities page. Approve it in Agent and deals first: approving starts its folder.";
const FN = "deal-package", BUCKET = "deal-packages", STUCK_MS = 10 * 60_000, RETRY_MS = 30 * 60_000, MAX_TRIES = 3;
const MIME: Record<string, string> = {
  pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", jpg: "image/jpeg", png: "image/png", zip: "application/zip",
};
const service = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
type Db = ReturnType<typeof service>;

/** Marks a folder as being built. Matching on updated_at means two callers can never both take it. */
async function claim(sb: Db, row: any, manual: boolean): Promise<any | null> {
  const { data } = await sb.from("deal_packages").update({ status: "building", error: null, attempts: manual ? 1 : row.attempts + 1, ...(manual ? { trigger_kind: "manual" } : {}), updated_at: new Date().toISOString() })
    .eq("id", row.id).eq("updated_at", row.updated_at).select("*").maybeSingle();
  return data;
}
async function nextQueued(sb: Db): Promise<any | null> {
  const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
  const { data } = await sb.from("deal_packages").select("*").eq("trigger_kind", "auto").lt("attempts", MAX_TRIES)
    .or(`status.eq.queued,and(status.eq.building,updated_at.lt.${ago(STUCK_MS)}),and(status.eq.failed,updated_at.lt.${ago(RETRY_MS)})`)
    .order("created_at").limit(25);
  // A queued folder waits until its deal is approved for the Opportunities page.
  const ids = ((data ?? []) as any[]).map((r) => r.opportunity_id);
  const { data: deals } = ids.length ? await sb.from("opportunity_products").select("id,status,platform").in("id", ids) : { data: [] };
  const ok = new Set(((deals ?? []) as any[]).filter(approvedForSite).map((d) => d.id));
  const row = ((data ?? []) as any[]).find((r) => ok.has(r.opportunity_id));
  return row ? await claim(sb, row, false) : null;
}

async function readPage(url: string): Promise<string | null> {
  const key = Deno.env.get("FIRECRAWL_API_KEY"); if (!key) return null;
  try {
    const r = await meteredFetch(FN, "https://api.firecrawl.dev/v1/scrape", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({ url, formats: ["markdown"], onlyMainContent: true }),
    });
    const md = r.ok ? (await r.json())?.data?.markdown : null;
    return typeof md === "string" && md.trim().length > 80 ? md.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\]\([^)]*\)/g, "]").slice(0, 14_000) : null;
  } catch { return null; }
}

const photoUrls = (deal: Deal) => [deal.thumbnail_url, ...(deal.gallery_images ?? [])].map(publicHttps).filter((u, i, a): u is string => !!u && a.indexOf(u) === i).slice(0, 5);
async function getPhoto(urls: string[]): Promise<Photo | null> {
  for (const u of urls) {
    if (/images\.unsplash\.com|source\.unsplash\.com|picsum\.photos|placehold/.test(u)) continue; // a stock picture is not this item
    try {
      const r = await fetch(u, { redirect: "error", signal: AbortSignal.timeout(15_000), headers: { Accept: "image/jpeg,image/png" } });
      if (!r.ok || !r.body || Number(r.headers.get("content-length") ?? 0) > 5e6) { await r.body?.cancel(); continue; }
      const parts: Uint8Array[] = []; let n = 0, big = false;
      for (const rd = r.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > 5e6) { big = true; await rd.cancel(); break; } parts.push(value); }
      if (big) continue;
      const b = new Uint8Array(n); let o = 0; for (const x of parts) { b.set(x, o); o += x.length; }
      const photo = readPhoto(b); if (photo) return photo;
    } catch { /* try the next one */ }
  }
  return null;
}


interface Draft {
  pages?: SourcePage[]; sources: (Source & { listing?: boolean })[]; photos: string[]; warnings: string[]; written?: Written; figures?: Figures;
}

async function ask(model: string, messages: unknown, tool: { function: { name: string } }): Promise<any> {
  const key = Deno.env.get("LOVABLE_API_KEY"); if (!key) throw new Error("The AI key (LOVABLE_API_KEY) is not set.");
  const r = await meteredFetch(FN, "https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(140_000),
    body: JSON.stringify({ model, messages, tools: [tool], tool_choice: { type: "function", function: { name: tool.function.name } } }),
  });
  if (r.status === 402) throw new Error((await r.json().catch(() => null))?.error?.message ?? "AI credits or the daily AI budget have run out.");
  if (!r.ok) throw new Error(`The AI writer returned an error (${r.status}).`);
  const args = (await r.json())?.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
  return typeof args === "string" ? JSON.parse(args) : args;
}
async function search(query: string): Promise<{ url?: string; title?: string; description?: string }[]> {
  const key = Deno.env.get("FIRECRAWL_API_KEY"); if (!key) return [];
  try {
    const r = await meteredFetch(FN, "https://api.firecrawl.dev/v1/search", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(40_000), body: JSON.stringify({ query, limit: 6 }) });
    return r.ok ? (await r.json())?.data ?? [] : [];
  } catch { return []; }
}

async function research(deal: Deal): Promise<Draft> {
  const listed = sourcesOf(deal), [lists, photos] = await Promise.all([Promise.all(queriesFor(deal).map(search)), Promise.all(photoUrls(deal).map(async (u) => ((await getPhoto([u])) ? u : null)))]);
  const found = choosePages(lists, listed.map((s) => s.url)), all = [...listed.slice(0, 3).map((s) => ({ ...s, listing: true })), ...found.map((s) => ({ ...s, listing: false }))];
  const texts = await Promise.all(all.map((s) => readPage(s.url))), warnings: string[] = [];
  // Only pages that were really read become sources, so every number beside a fact leads somewhere. The listing stays either way.
  const pages = all.map((s, i) => ({ ...s, text: (texts[i] ?? "").slice(0, 8000), read: !!texts[i] })).filter((s) => s.read || s.listing), good = photos.filter((u): u is string => !!u).slice(0, 4);
  if (!pages.some((p) => p.read)) warnings.push("No web page could be read, so the documents rely on the deal record alone.");
  if (!good.length) warnings.push("No usable photo of this item was found, so the documents have none.");
  return { pages: pages.map(({ title, url, text, listing }) => ({ title, url, text, listing })), sources: pages.map(({ title, url, listing, read }) => ({ title, url, listing, read })), photos: good, warnings };
}

async function write(deal: Deal, draft: Draft): Promise<Draft> {
  const pages = draft.pages ?? [], evidence = evidenceOf(deal, pages.filter((p) => p.text).map((p) => ({ url: p.listing ? "the listing for this item" : p.url, text: p.text.slice(0, 6000) })));
  const [raw, figs] = await Promise.all([
    ask("google/gemini-2.5-pro", writerPrompt(deal, evidence), WRITER_TOOL),
    pages.some((p) => p.text) ? ask("google/gemini-2.5-flash", figuresPrompt(deal, pages), FIGURES_TOOL).catch((e) => { console.error("figures:", e); return null; }) : Promise.resolve({}),
  ]);
  const { written, dropped } = groundWritten(raw, evidence), figures = figs ? checkFigures(figs, deal, pages) : NO_FIGURES, warnings = [...draft.warnings];
  if (!written.summary.length || !written.asset.length || written.risks.length < 2) throw new Error("The AI draft had too little that could be traced to the deal's sources. Add more detail to the deal and try again.");
  if (dropped.length) warnings.push(`${dropped.length} drafted ${dropped.length === 1 ? "sentence was" : "sentences were"} removed because a figure or claim could not be supported.`);
  if (!figs) warnings.push("The price research could not be read this time. Create the folder again to retry it.");
  const sales = figures.comps.filter((c) => c.basis === "sold" || c.basis === "hammer").length;
  if (sales < 3) warnings.push(`${sales === 0 ? "No" : `Only ${sales}`} completed ${sales === 1 ? "sale" : "sales"} could be confirmed. Find at least three before relying on the price.`);
  return { sources: draft.sources, photos: draft.photos, warnings, written, figures };
}

const PER_STEP = 8, slug = (v: string) => v.normalize("NFKD").replace(/[^\w .()-]+/g, "").replace(/\s+/g, " ").trim().slice(0, 90) || "file";
/** A picture the platform drew. It may be shown, but never described as the item. */
const isDrawn = (deal: Deal, url?: string) => !!url && [deal.product_details?.generated_thumbnail_url, deal.product_details?.ai_thumbnail_url].includes(url);
async function plan(sb: Db, pkg: any, deal: Deal, draft: Draft) {
  const [{ data: held }, { data: cfg }, { data: page }] = await Promise.all([
    sb.from("deal_package_evidence").select("*").eq("package_id", pkg.id).order("created_at"),
    sb.from("platform_config").select("value").eq("key", "deal_company").maybeSingle(),
    sb.from("deal_strategies").select("analysis").eq("deal_id", deal.id).maybeSingle(),
  ]);
  const analysis = (page?.analysis ?? null) as PageAnalysis | null, drawn = isDrawn(deal, draft.photos[0]);
  const terms = cleanTerms(pkg.terms), company = ((cfg?.value ?? {}) as Company), evidence = (held ?? []) as any[];
  return { terms, evidence, analysis, drawn, docs: planDossier({ ref: pkg.ref, deal, written: draft.written!, figures: draft.figures ?? NO_FIGURES, sources: draft.sources, terms, company, held: evidence.map((h) => ({ no: h.doc_no, name: h.name, created_at: h.created_at })), photos: draft.photos.length, drawn, analysis }) };
}
const base = (pkg: any) => `${pkg.id}/v${pkg.version + 1}-${String(pkg.build_id).slice(0, 8)}`;
interface Out { no: number | null; section: string; name: string; kind: string; audience: Audience; state: string; bytes: Uint8Array; position: number }
async function save(sb: Db, pkg: any, files: Out[]) {
  const rows = files.map((f) => ({ package_id: pkg.id, version: pkg.version + 1, position: f.position, name: f.name, kind: f.kind, path: `${base(pkg)}/${f.position}-${f.name}`, bytes: f.bytes.length, doc_no: f.no, section: f.section, audience: f.audience, state: f.state, shareable: f.audience === "open" && f.state === "ready" && f.kind !== "zip" }));
  for (let i = 0; i < files.length; i++) {
    const { error } = await sb.storage.from(BUCKET).upload(rows[i]!.path, files[i]!.bytes, { contentType: MIME[files[i]!.kind], upsert: true });
    if (error) { await sb.storage.from(BUCKET).remove(rows.slice(0, i).map((r) => r.path)); throw new Error(`Could not save ${files[i]!.name}: ${error.message}`); }
  }
  const { error } = await sb.from("deal_package_files").insert(rows); if (error) { await sb.storage.from(BUCKET).remove(rows.map((r) => r.path)); throw new Error(error.message); }
}
/** Removes one version's files: the old ones after a success, or the new ones after a failure. */
async function drop(sb: Db, id: string, keep: (version: number) => boolean) {
  const { data } = await sb.from("deal_package_files").select("id,path,version").eq("package_id", id), gone = ((data ?? []) as any[]).filter((f) => !keep(f.version));
  if (!gone.length) return;
  await sb.storage.from(BUCKET).remove(gone.map((f) => f.path)); await sb.from("deal_package_files").delete().in("id", gone.map((f) => f.id));
}

async function finish(sb: Db, pkg: any, deal: Deal, draft: Draft) {
  const { terms, evidence, analysis, docs } = await plan(sb, pkg, deal, draft), regulated = groupOf(deal.category) === "security";
  // The workbook uses the very same figures as the documents.
  const { figures: f, sources } = joinEvidence(deal, draft.figures ?? NO_FIGURES, draft.sources), worked = workOut(deal, terms, f), warnings = [...draft.warnings, ...reviewNotes(deal, worked, f, analysis), ...faultsOf(docs)], extra: Out[] = [];
  const from = (i: number) => (i === 0 ? "Deal record" : sources[i - 1]?.listing ? "Seller's listing (on file)" : sources[i - 1]?.url ?? "");
  extra.push({ no: 20, section: SECTIONS[1]!, name: "20 Costs, returns and break-even workbook.xlsx", kind: "xlsx", audience: "client", state: "ready", position: 200, bytes: toXlsx(deal, { terms: worked.filled, assumed: worked.assumed, forecast: worked.hold, resale: worked.resale, comps: f.comps.map((c) => ({ ...c, from: from(c.source) })) }) });
  const pics = await Promise.all(draft.photos.map((u) => getPhoto([u])));
  pics.filter((p): p is Photo => !!p).forEach((p, i) => extra.push({ no: 9, section: SECTIONS[1]!, name: `09 ${isDrawn(deal, draft.photos[i]) ? "Illustration" : "Photo"} ${i + 1}.${p.kind}`, kind: p.kind, audience: "client", state: "ready", position: 90 + i, bytes: p.bytes }));
  let size = 0;
  for (const [i, h] of evidence.entries()) {
    if (size + h.bytes > 60e6) { warnings.push(`${h.name} was left out of the zip because the folder would be too large. Download it on its own.`); continue; }
    const { data, error } = await sb.storage.from(BUCKET).download(h.path); if (error || !data) { warnings.push(`${h.name} could not be read. Add it again.`); continue; }
    const bytes = new Uint8Array(await data.arrayBuffer()); size += bytes.length;
    // Identity and ownership papers name people, so they never go into the client pack.
    extra.push({ no: h.doc_no, section: h.doc_no === 6 ? SECTIONS[0]! : h.doc_no <= 31 ? SECTIONS[1]! : h.doc_no <= 40 ? SECTIONS[2]! : SECTIONS[3]!, name: `${String(h.doc_no).padStart(2, "0")} ${slug(`${TITLES[h.doc_no]} - ${h.name.replace(/\.\w+$/, "")}`)} ${i + 1}.${h.kind}`, kind: h.kind, audience: [6, 14, 42].includes(h.doc_no) ? "private" : "client", state: "received", position: h.doc_no * 10 + 5, bytes });
  }
  await save(sb, pkg, extra);

  const { data: rows } = await sb.from("deal_package_files").select("*").eq("package_id", pkg.id).eq("version", pkg.version + 1), files: { row: any; bytes: Uint8Array }[] = [];
  for (const row of ((rows ?? []) as any[]).sort((a, b) => a.position - b.position)) {
    const mine = extra.find((e) => e.name === row.name); if (mine) { files.push({ row, bytes: mine.bytes }); continue; }
    const { data, error } = await sb.storage.from(BUCKET).download(row.path); if (error || !data) throw new Error(`Could not read ${row.name} back.`);
    files.push({ row, bytes: new Uint8Array(await data.arrayBuffer()) });
  }
  const folder = `${pkg.ref} ${folderName(deal.title)}`.slice(0, 90).trim(), at = (r: any) => (r.section ? `${r.section}/${r.name}` : r.name);
  const zips: Out[] = [{ no: null, section: "", name: `${folder}.zip`, kind: "zip", audience: "internal", state: "ready", position: 0, bytes: toZip(folder, files.map((x) => ({ name: at(x.row), bytes: x.bytes }))) }];
  // The client pack leaves out private and internal files, and anything with blanks still to fill in.
  const pack = files.filter((x) => ["open", "client"].includes(x.row.audience) && x.row.state !== "complete" && !x.row.name.includes("(editable)"));
  if (!regulated && pack.length) zips.push({ no: null, section: "", name: `${pkg.ref} client pack.zip`, kind: "zip", audience: "client", state: "ready", position: 1, bytes: toZip(`${pkg.ref} client pack`, pack.map((x) => ({ name: at(x.row), bytes: x.bytes }))) });
  if (regulated) warnings.push("This may be a regulated investment, so no prediction or client pack was made. Get legal clearance before you share anything.");
  await save(sb, pkg, zips);
  const now = new Date().toISOString(), { data: done, error } = await sb.from("deal_packages").update({ status: "ready", stage: null, version: pkg.version + 1, warnings, error: null, released: false, released_at: null, built_at: now, updated_at: now }).eq("id", pkg.id).eq("build_id", pkg.build_id).select("id").maybeSingle();
  if (error || !done) throw new Error(error?.message ?? "The folder was started again by someone else.");
  await drop(sb, pkg.id, (v) => v === pkg.version + 1);
}

async function next(pkg: any, stage: string) {
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/${FN}`, { method: "POST", headers: internalHeaders(), body: JSON.stringify({ step: stage, package_id: pkg.id, build_id: pkg.build_id }) });
  await r.body?.cancel(); if (!r.ok) throw new Error(`The next step could not start (${r.status}).`);
}
async function step(sb: Db, pkg: any, stage: string) {
  try {
    const { data: deal, error } = await sb.from("opportunity_products").select("*").eq("id", pkg.opportunity_id).maybeSingle();
    if (error || !deal) throw new Error("The deal could not be found.");
    const draft = (pkg.draft ?? {}) as Draft; let to: string | null = null, patch: Record<string, unknown> = {};
    if (stage === "research") { patch = { draft: await research(deal as Deal) }; to = "write"; }
    else if (stage === "write") { patch = { draft: await write(deal as Deal, draft) }; to = "render:0"; }
    else if (stage.startsWith("render:")) {
      const k = Number(stage.slice(7)), { docs } = await plan(sb, pkg, deal as Deal, draft), part = docs.slice(k * PER_STEP, (k + 1) * PER_STEP);
      if (k === 0) await drop(sb, pkg.id, (v) => v === pkg.version);
      const photo = part.some((d) => d.doc.photo) ? await getPhoto(draft.photos) : null, out: Out[] = [];
      for (const d of part) out.push({ no: d.no, section: d.section, name: `${d.file}.${d.format}`, kind: d.format, audience: d.audience, state: d.state, position: d.no * 10 + (d.format === "docx" && d.no === 8 ? 3 : 2), bytes: d.format === "pdf" ? await toPdf(d.doc, photo) : await toDocx(d.doc, photo) });
      await save(sb, pkg, out); to = (k + 1) * PER_STEP < docs.length ? `render:${k + 1}` : "finish";
    } else if (stage === "finish") await finish(sb, pkg, deal as Deal, draft);
    else throw new Error("Unknown step.");
    if (!to) return;
    const { data: ok, error: e2 } = await sb.from("deal_packages").update({ ...patch, stage: to, updated_at: new Date().toISOString() }).eq("id", pkg.id).eq("build_id", pkg.build_id).select("id").maybeSingle();
    if (e2) throw new Error(e2.message);
    if (ok) await next(pkg, to);
  } catch (e) {
    console.error("deal-package:", stage, e);
    const { data: mine } = await sb.from("deal_packages").update({ status: "failed", stage: null, error: String((e as Error).message ?? e).slice(0, 400), updated_at: new Date().toISOString() }).eq("id", pkg.id).eq("build_id", pkg.build_id).eq("status", "building").select("id").maybeSingle();
    if (mine) await drop(sb, pkg.id, (v) => v === pkg.version);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const body = await req.json().catch(() => ({})), caller = await identify(req), sb = service(), rt = (globalThis as any).EdgeRuntime;
    const trusted = caller.kind === "admin" || caller.kind === "internal";
    const run = async (work: Promise<unknown>) => { if (rt?.waitUntil) rt.waitUntil(work); else await work; };
    if (body.step) {
      if (caller.kind !== "internal") return json({ error: "Not allowed." }, 403);
      // Taking the step marks it, so the same step can never run twice.
      const { data: pkg } = await sb.from("deal_packages").update({ stage: `${body.step} running`, updated_at: new Date().toISOString() }).eq("id", body.package_id).eq("build_id", body.build_id).eq("stage", body.step).eq("status", "building").select("*").maybeSingle();
      if (!pkg) return json({ error: "That step has already run." }, 409);
      await run(step(sb, pkg, String(body.step)));
      return json({ ok: true }, 202);
    }
    let pkg: any = null;
    if (body.opportunity_id) {
      if (!trusted) return json({ error: "Sign in as an admin to create a folder." }, caller.kind === "user" ? 403 : 401);
      if (!/^[0-9a-f-]{36}$/i.test(String(body.opportunity_id))) return json({ error: "Unknown deal." }, 400);
      const { data: deal } = await sb.from("opportunity_products").select("status,platform").eq("id", body.opportunity_id).maybeSingle();
      if (!deal) return json({ error: "Unknown deal." }, 404);
      if (!approvedForSite(deal)) return json({ error: NOT_APPROVED }, 409);
      await sb.from("deal_packages").upsert({ opportunity_id: body.opportunity_id }, { onConflict: "opportunity_id", ignoreDuplicates: true });
      const { data: row, error } = await sb.from("deal_packages").select("*").eq("opportunity_id", body.opportunity_id).maybeSingle();
      if (error || !row) return json({ error: "The folder could not be started. Check that the deal still exists and the database update has been applied." }, 400);
      if (!row.ref) return json({ error: "The deal ID update (20261218090000_deal_dossiers.sql) needs applying first." }, 400);
      if (body.refresh && !row.draft?.written) return json({ error: "There is no saved research yet. Create the folder first." }, 400);
      if (row.status === "building" && Date.now() - Date.parse(row.updated_at) < STUCK_MS) return json({ error: "This folder is already being created." }, 409);
      pkg = await claim(sb, row, true);
      if (!pkg) return json({ error: "This folder is already being created." }, 409);
    } else {
      // The public timer can only reach deals the trigger queued, and only while the switch is on.
      const { data: job } = await sb.from("automation_jobs").select("enabled").eq("jobname", "deal-packages-tick").maybeSingle();
      if (!job?.enabled) return json({ ok: true, skipped: "Automatic folders are switched off." });
      pkg = await nextQueued(sb);
      if (!pkg) return json({ ok: true, skipped: "Nothing is waiting." });
    }
    // Research already paid for is used again after a failed build, unless the admin asked for a fresh one.
    const reuse = body.refresh === true || (!body.opportunity_id && pkg.draft?.written), stage = reuse ? "render:0" : "research", build_id = crypto.randomUUID();
    const { data: begun, error } = await sb.from("deal_packages").update({ build_id, stage, ...(body.refresh || reuse ? {} : { draft: null }) }).eq("id", pkg.id).select("*").maybeSingle();
    if (error || !begun) return json({ error: "The folder could not be started. Apply 20261218090000_deal_dossiers.sql first." }, 400);
    await run(next(begun, stage).catch((e) => sb.from("deal_packages").update({ status: "failed", error: String((e as Error).message).slice(0, 300) }).eq("id", pkg.id).eq("build_id", build_id)));
    return json({ ok: true, id: pkg.id, ref: pkg.ref }, 202);
  } catch (e) { console.error(e); return json({ error: "The folder could not be started." }, 500); }
});
