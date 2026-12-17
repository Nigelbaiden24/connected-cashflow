// Creates the document folder for a deal: PDF memorandum and summary, editable Word files, an Excel
// workbook, a source record, the photo and one zip of everything.
//   Admin:  { opportunity_id }            creates or re-creates one folder, whether or not the switch is on.
//   Timer:  { triggered_by: "cron" }      takes the next queued deal, only while the switchboard job is on.
// Replies 202 at once and carries on working; the admin screen follows public.deal_packages.status.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { identify } from "../_shared/guard.ts";
import { meteredFetch } from "../_shared/metered.ts";
import { evidenceOf, folderName, groundWritten, planDocs, publicHttps, sourcesOf, WRITER_TOOL, writerPrompt, type Deal, type Source } from "../_shared/dealPackage/content.ts";
import { readPhoto, type Photo } from "../_shared/dealPackage/photo.ts";
import { toPdf } from "../_shared/dealPackage/pdf.ts";
import { toDocx } from "../_shared/dealPackage/word.ts";
import { toXlsx, toZip } from "../_shared/dealPackage/sheet.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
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
    .order("created_at").limit(1);
  return data?.[0] ? await claim(sb, data[0], false) : null;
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

async function getPhoto(deal: Deal): Promise<Photo | null> {
  const urls = [deal.thumbnail_url, ...(deal.gallery_images ?? [])].map(publicHttps).filter((u, i, a): u is string => !!u && a.indexOf(u) === i);
  for (const u of urls.slice(0, 3)) {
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

async function write(deal: Deal, evidence: string) {
  const key = Deno.env.get("LOVABLE_API_KEY"); if (!key) throw new Error("The AI key (LOVABLE_API_KEY) is not set.");
  const r = await meteredFetch(FN, "https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(110_000),
    body: JSON.stringify({ model: "google/gemini-2.5-pro", messages: writerPrompt(deal, evidence), tools: [WRITER_TOOL], tool_choice: { type: "function", function: { name: "write_deal" } } }),
  });
  if (r.status === 402) throw new Error((await r.json().catch(() => null))?.error?.message ?? "AI credits or the daily AI budget have run out.");
  if (!r.ok) throw new Error(`The AI writer returned an error (${r.status}).`);
  const args = (await r.json())?.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
  const out = groundWritten(typeof args === "string" ? JSON.parse(args) : args, evidence);
  if (!out.written.summary.length || !out.written.asset.length || out.written.risks.length < 2) throw new Error("The AI draft had too little that could be traced to the deal's sources. Add more detail to the deal and try again.");
  return out;
}

async function build(sb: Db, pkg: any) {
  const uploaded: string[] = [];
  try {
    const { data: deal, error } = await sb.from("opportunity_products").select("*").eq("id", pkg.opportunity_id).maybeSingle();
    if (error || !deal) throw new Error("The deal could not be found.");
    const listed = sourcesOf(deal as Deal), warnings: string[] = [];
    const [texts, photo] = await Promise.all([Promise.all(listed.slice(0, 2).map((s) => readPage(s.url))), getPhoto(deal as Deal)]);
    const sources: Source[] = listed.map((s, i) => ({ ...s, read: !!texts[i] }));
    const evidence = evidenceOf(deal as Deal, listed.flatMap((s, i) => (texts[i] ? [{ url: s.url, text: texts[i]! }] : [])));
    if (!sources.some((s) => s.read)) warnings.push("No source page could be read, so the documents rely on the deal record alone.");
    if (!photo) warnings.push("No usable photo of this item was found, so the documents have none.");
    const { written, dropped } = await write(deal as Deal, evidence);
    if (dropped.length) warnings.push(`${dropped.length} drafted ${dropped.length === 1 ? "sentence was" : "sentences were"} removed because a figure or claim could not be supported.`);

    const files: { name: string; kind: string; bytes: Uint8Array; shareable: boolean }[] = [];
    for (const d of planDocs(deal as Deal, written, sources)) files.push({ name: `${d.file}.${d.format}`, kind: d.format, shareable: d.shareable, bytes: d.format === "pdf" ? await toPdf(d.doc, photo) : await toDocx(d.doc, photo) });
    files.push({ name: "04 Costs and scenarios.xlsx", kind: "xlsx", shareable: false, bytes: toXlsx(deal as Deal) });
    if (photo) files.push({ name: `07 Photo.${photo.kind}`, kind: photo.kind, shareable: false, bytes: photo.bytes });
    files.sort((a, b) => a.name.localeCompare(b.name));
    const folder = folderName(deal.title); files.push({ name: `${folder}.zip`, kind: "zip", shareable: false, bytes: toZip(folder, files) });

    // A new version goes in beside the old one, then the record switches over, then the old files go.
    const version = pkg.version + 1, rows = files.map((f, position) => ({ package_id: pkg.id, version, position, name: f.name, kind: f.kind, path: `${pkg.id}/v${version}-${pkg.attempts}-${Date.now()}/${f.name}`, bytes: f.bytes.length, shareable: f.shareable }));
    for (let i = 0; i < files.length; i++) {
      const { error: e } = await sb.storage.from(BUCKET).upload(rows[i]!.path, files[i]!.bytes, { contentType: MIME[files[i]!.kind] });
      if (e) throw new Error(`Could not save ${files[i]!.name}: ${e.message}`);
      uploaded.push(rows[i]!.path);
    }
    const { data: old } = await sb.from("deal_package_files").select("id,path").eq("package_id", pkg.id);
    const { error: insErr } = await sb.from("deal_package_files").insert(rows); if (insErr) throw new Error(insErr.message);
    const now = new Date().toISOString();
    const { error: upErr } = await sb.from("deal_packages").update({ status: "ready", version, warnings, error: null, released: false, released_at: null, built_at: now, updated_at: now }).eq("id", pkg.id);
    if (upErr) { await sb.from("deal_package_files").delete().eq("package_id", pkg.id).eq("version", version); throw new Error(upErr.message); }
    uploaded.length = 0;
    if (old?.length) { await sb.storage.from(BUCKET).remove(old.map((f: any) => f.path)); await sb.from("deal_package_files").delete().in("id", old.map((f: any) => f.id)); }
  } catch (e) {
    console.error("deal-package:", e);
    if (uploaded.length) await sb.storage.from(BUCKET).remove(uploaded);
    await sb.from("deal_packages").update({ status: "failed", error: String((e as Error).message ?? e).slice(0, 400), updated_at: new Date().toISOString() }).eq("id", pkg.id);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const body = await req.json().catch(() => ({})), caller = await identify(req), sb = service();
    const trusted = caller.kind === "admin" || caller.kind === "internal";
    let pkg: any = null;
    if (body.opportunity_id) {
      if (!trusted) return json({ error: "Sign in as an admin to create a folder." }, caller.kind === "user" ? 403 : 401);
      if (!/^[0-9a-f-]{36}$/i.test(String(body.opportunity_id))) return json({ error: "Unknown deal." }, 400);
      await sb.from("deal_packages").upsert({ opportunity_id: body.opportunity_id }, { onConflict: "opportunity_id", ignoreDuplicates: true });
      const { data: row, error } = await sb.from("deal_packages").select("*").eq("opportunity_id", body.opportunity_id).maybeSingle();
      if (error || !row) return json({ error: "The folder could not be started. Check that the deal still exists and the database update has been applied." }, 400);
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
    const work = build(sb, pkg), rt = (globalThis as any).EdgeRuntime;
    if (rt?.waitUntil) rt.waitUntil(work); else await work;
    return json({ ok: true, id: pkg.id }, 202);
  } catch (e) { console.error(e); return json({ error: "The folder could not be started." }, 500); }
});
