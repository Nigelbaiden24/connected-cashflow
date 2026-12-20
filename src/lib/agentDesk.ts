// The FlowPulse Agent's desk: saved conversations, and the one queue of deals it shares with the scraper.
import { supabase } from "@/integrations/supabase/client";
import type { DealFile } from "@/lib/dealPackages";
import type { SourceCheck } from "@/lib/sourceCheck";

export type Mode = "investment" | "operations";
export type VerdictWord = "pursue" | "hold" | "reject";
export interface Proposal { id: string; tool: string; args: Record<string, unknown>; summary: string; state?: "pending" | "running" | "done" | "failed" | "dismissed"; outcome?: string }
export interface AgentDoc { id?: string; title: string; kind: string; files: DealFile[]; created_at?: string; sources?: number }
export interface Scan { categories: string[]; since: string }
export interface Message {
  role: "user" | "assistant"; content: string; at?: string; steps?: string[]; proposals?: Proposal[];
  folders?: { id_number?: string; deal: string; opportunity_id: string }[]; scans?: Scan[]; documents?: AgentDoc[];
  verdicts?: { deal_id: string; title: string; verdict: VerdictWord; because?: string[] }[];
}
export interface Conversation { id: string; title: string; mode: Mode; status: "idle" | "working"; messages: Message[]; progress: string[]; created_at: string; updated_at: string }

const db = (t: string) => supabase.from(t as any) as any;
const STALE = 6 * 60_000, LOCAL = "flowpulse-agent-desk", OLD = "flowpulse-admin-agent-v1";
export const isLocal = (id: string) => id.startsWith("local-");
/** Still being worked on. One that hasn't moved for six minutes has stopped. */
export const isWorking = (c?: Conversation | null) => c?.status === "working" && Date.now() - Date.parse(c.updated_at) < STALE;
export const isStopped = (c?: Conversation | null) => c?.status === "working" && !isWorking(c);

// If the database update hasn't been applied yet, conversations stay in this browser instead.
const readLocal = (): Conversation[] => { try { return JSON.parse(localStorage.getItem(LOCAL) ?? "[]"); } catch { return []; } };
const writeLocal = (c: Conversation) => { try { localStorage.setItem(LOCAL, JSON.stringify([c, ...readLocal().filter((x) => x.id !== c.id)].slice(0, 20))); } catch { /* storage unavailable */ } };
/** The chat kept by the earlier version of the agent becomes a saved conversation. */
function earlierChat(): Message[] {
  try { const m = JSON.parse(localStorage.getItem(OLD) ?? "[]"); return Array.isArray(m) ? m : []; } catch { return []; }
}

export async function loadConversations(): Promise<{ list: Conversation[]; saved: boolean }> {
  const read = () => db("agent_conversations").select("id,title,mode,status,progress,messages,created_at,updated_at").order("updated_at", { ascending: false }).limit(60);
  let { data, error } = await read();
  const old = earlierChat();
  if (old.length) {
    await createConversation("Earlier conversation", "investment", old, !error);
    try { localStorage.removeItem(OLD); } catch { /* storage unavailable */ }
    if (!error) ({ data, error } = await read());
  }
  return error ? { list: readLocal(), saved: false } : { list: (data ?? []) as Conversation[], saved: true };
}
export async function createConversation(title: string, mode: Mode, messages: Message[], saved: boolean, working = false): Promise<Conversation> {
  const now = new Date().toISOString(), base = { title: title.replace(/\s+/g, " ").trim().slice(0, 120) || "New conversation", mode, messages, status: working ? "working" as const : "idle" as const, progress: [] };
  if (saved) { const { data, error } = await db("agent_conversations").insert(base).select().single(); if (!error && data) return data as Conversation; }
  const c: Conversation = { ...base, id: `local-${Date.now()}`, created_at: now, updated_at: now };
  writeLocal(c); return c;
}
export async function saveConversation(c: Conversation, patch: Partial<Conversation>): Promise<Conversation> {
  const next = { ...c, ...patch, updated_at: new Date().toISOString() };
  if (isLocal(c.id)) { writeLocal(next); return next; }
  const { error } = await db("agent_conversations").update({ ...patch, updated_at: next.updated_at }).eq("id", c.id);
  if (error) throw error;
  return next;
}
export async function readConversation(id: string): Promise<Conversation | null> {
  if (isLocal(id)) return readLocal().find((c) => c.id === id) ?? null;
  const { data } = await db("agent_conversations").select("*").eq("id", id).maybeSingle(); return data as Conversation | null;
}
export async function deleteConversation(id: string): Promise<void> {
  if (isLocal(id)) { try { localStorage.setItem(LOCAL, JSON.stringify(readLocal().filter((c) => c.id !== id))); } catch { /* storage unavailable */ } return; }
  const { error } = await db("agent_conversations").delete().eq("id", id); if (error) throw error;
}

/** Asks the agent. `dropped` means the line was cut while it may still be working; its answer is then read from the saved conversation. */
export async function askAgent(c: Conversation, context: string, deep: boolean): Promise<{ answer?: Message; tab?: string; dropped?: boolean }> {
  const { data, error } = await supabase.functions.invoke("admin-agent", { body: { messages: c.messages.map((m) => ({ role: m.role, content: m.content })), context, deep, mode: c.mode, ...(isLocal(c.id) ? {} : { conversation_id: c.id }) } });
  if (error) {
    if (error.name === "FunctionsFetchError" && !isLocal(c.id)) return { dropped: true };
    const told = await (error as any).context?.json?.().catch(() => null);
    return { answer: { role: "assistant", content: `Sorry, that didn't work: ${told?.error ?? error.message}`, at: new Date().toISOString() } };
  }
  const { reply, error: failed, ui_actions, ...rest } = data as any;
  return { answer: { role: "assistant", content: failed ? `Sorry, that didn't work: ${failed}` : reply || "Done.", at: new Date().toISOString(), ...rest }, tab: (ui_actions ?? []).filter((a: any) => a.type === "open_tab" && a.tab).pop()?.tab };
}
export async function runProposal(p: Proposal): Promise<string> {
  const { data, error } = await supabase.functions.invoke("admin-agent", { body: { execute: { tool: p.tool, args: p.args } } });
  if (error) throw error;
  if (!data?.ok) throw new Error(data?.error ?? "That didn't work.");
  return typeof data.result === "object" ? JSON.stringify(data.result).slice(0, 300) : String(data.result ?? "");
}

// ── Deals ──
export interface Comparable { item: string; price: number; currency: string; date: string; basis: string; url: string }
export interface Assessment {
  verdict: VerdictWord; lowered?: string[]; summary: string; reasons: string[]; missing: string[]; red_flags: string[]; price: number; currency: string; comps: Comparable[];
  range?: { low: number; mid: number; high: number; confidence: string }; against_middle?: string; conversation_id?: string | null; at: string;
}
export type Rating = "above" | "average" | "below" | "unproven";
export interface Route { key: string; name: string; years: number; rating: Rating; outlay: number | null; cases: { name: string; annual: number; net: number; sale: number; income: number }[]; break_even: number | null; max_price: { average: number | null; above: number | null } | null; basis: string[]; missing: string[] }
export interface Strategy {
  rating: Rating; best: string | null; headline: string; options: Route[]; warnings: string[]; targets: Targets; price: number; case_for: string[]; case_against: string[]; confirm: string[];
  explained: { key: string; why: string; steps: string[]; risks: string[] }[]; sources: { title: string; url: string }[]; at: string;
}
/** Yearly returns after costs, in per cent, and how many finds each scan analyses. */
export interface Targets { average: number; above: number; per_scan?: number }
export const DEFAULT_TARGETS: Required<Targets> = { average: 7, above: 12, per_scan: 8 };
export interface Deal {
  id: string; kind: "found" | "draft" | "live"; title: string; category: string; price: number | null; currency: string; estimated: boolean; url: string | null; summary: string | null;
  check?: SourceCheck | null; assessment?: Assessment | null; score: number; at: string; payload: any; tags: string[]; ref?: string | null; folder?: string | null;
  image: string | null; drawn: boolean; strategy?: Strategy | null;
}
/** Waiting for approval, posted on the Stanford Berkswell opportunities page, and live in the database but not posted there. */
export interface DealFlow { approve: Deal[]; live: Deal[]; off: Deal[] }

/** The platform value the Stanford Berkswell site reads. Only a deal with it appears on the opportunities page. */
export const SITE = "stanford-berkswell";
/** Shares, funds, notes and similar. Promoting these to the public in the UK normally needs an FCA-authorised firm's approval. */
const REGULATED = new Set(["alternatives", "esg", "fractional_pe_vc", "private_market_platforms", "capital_protected_notes", "thematics_packaged", "copy_trading", "royalties", "mini_bonds", "insurance_investments", "entertainment_finance", "sports_investments"]);
export const needsClearance = (d: Deal) => REGULATED.has(d.category.toLowerCase().trim().replace(/[\s-]+/g, "_"));

// The same picture the database keeps when a deal is approved: stock photos don't count.
const IMAGE_KEYS = ["generated_thumbnail_url", "ai_thumbnail_url", "thumbnail_url", "image_url", "image", "logo_url", "cover_image", "hero_image", "og_image", "imageUrl"];
const usable = (u: unknown): u is string => typeof u === "string" && /^https?:\/\//i.test(u) && !/unsplash\.com|picsum\.photos|placehold/i.test(u);
const imageOf = (e: any): string | null => IMAGE_KEYS.map((k) => e?.[k]).find(usable) ?? (Array.isArray(e?.images) ? e.images.find(usable) : null) ?? null;

const product = (d: any, kind: "draft" | "live", folder?: any): Deal => ({
  id: d.id, kind, title: d.title, category: d.category, price: Number(d.price) || null, currency: d.price_currency ?? "GBP", estimated: d.product_details?.price_basis === "verified_comparables",
  url: d.product_details?.source_url ?? null, summary: d.short_description, check: d.product_details?.source_check, assessment: d.product_details?.assessment ?? null, score: 0, at: d.created_at, payload: d.product_details ?? {}, tags: [], ref: folder?.ref, folder: folder?.status,
  image: d.thumbnail_url || null, drawn: !!d.thumbnail_url && d.thumbnail_url === d.product_details?.generated_thumbnail_url,
});
export async function loadDeals(): Promise<DealFlow> {
  const cols = "id,title,category,price,price_currency,product_details,short_description,status,created_at,thumbnail_url,platform";
  const [found, drafts, live, folders, plans] = await Promise.all([
    db("pipeline_pending_items").select("*").eq("status", "pending").eq("target_table", "opportunity_products").order("created_at", { ascending: false }).limit(150),
    db("opportunity_products").select(cols).eq("source", "agent").eq("status", "draft").order("created_at", { ascending: false }).limit(50),
    db("opportunity_products").select(cols).eq("status", "active").order("created_at", { ascending: false }).limit(300),
    db("deal_packages").select("*").order("updated_at", { ascending: false }).limit(300),
    db("deal_strategies").select("deal_id,analysis").order("updated_at", { ascending: false }).limit(500),
  ]);
  if (found.error) throw found.error;
  const folder = new Map<string, any>((folders.data ?? []).map((f: any) => [f.opportunity_id, f]));
  const scraped = (found.data as any[]).map((d): Deal => { const e = d.enriched_payload ?? d.raw_payload ?? {}; return { id: d.id, kind: "found", title: d.title, category: e.category_key ?? d.category ?? "", price: Number(e.price) || null, currency: e.currency ?? "GBP", estimated: e.price_is_estimated === true, url: d.source_url, summary: d.summary, check: e.source_check, assessment: d.assessment ?? null, score: Number(d.ai_score) || 0, at: d.created_at, payload: e, tags: d.ai_tags ?? [], image: imageOf(e), drawn: !!e.generated_thumbnail_url }; });
  // Worth buying first, then finds nobody has judged, then holds and rejects.
  const rank = (d: Deal) => (d.assessment ? { pursue: 0, hold: 2, reject: 3 }[d.assessment.verdict] : 1), active = (live.data ?? []) as any[];
  const plan = new Map<string, Strategy>((plans.data ?? []).map((s: any) => [s.deal_id, s.analysis])), planned = (ds: Deal[]) => ds.map((d) => ({ ...d, strategy: plan.get(d.id) ?? null }));
  const worth = (d: Deal) => (d.strategy ? { above: 0, average: 1, unproven: 3, below: 4 }[d.strategy.rating] : 2);
  return {
    approve: planned([...(drafts.data ?? []).map((d: any) => product(d, "draft", folder.get(d.id))), ...scraped]).sort((a, b) => rank(a) - rank(b) || worth(a) - worth(b) || b.score - a.score),
    live: planned(active.filter((d) => d.platform === SITE).map((d) => product(d, "live", folder.get(d.id)))),
    off: planned(active.filter((d) => d.platform !== SITE).map((d) => product(d, "live", folder.get(d.id)))),
  };
}
/** Researches one deal's price and saves it with its evidence. Says what was found, or why there is no price. */
export async function findPrice(id: string): Promise<{ found: boolean; text: string }> {
  const { data, error } = await supabase.functions.invoke("opportunity-reprice", { body: { ids: [id] } });
  const r = data as any;
  if (error || r?.error) throw new Error(r?.error ?? "The pricing service didn't answer.");
  if (r.paused) throw new Error(r.paused);
  const one = r.results?.[0];
  if (!one || one.error) throw new Error(one?.error ?? "The price couldn't be researched.");
  return { found: one.price !== null, text: one.price !== null ? `${price(one.price, one.currency)}. ${one.why}` : one.why };
}
/** Works out the ways to make money from one deal and saves them on it. Takes about a minute. */
export async function analyseStrategy(id: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke("deal-strategy", { body: { ids: [id] } });
  const r = data as any;
  if (error || r?.error) throw new Error(r?.error ?? "The strategy service didn't answer.");
  const one = r.results?.[0]; if (!one || one.error) throw new Error(one?.error ?? r.paused ?? "The analysis didn't finish.");
  return one.headline;
}
export async function loadTargets(): Promise<Required<Targets>> {
  const { data } = await db("platform_config").select("value").eq("key", "deal_strategy").maybeSingle(); return { ...DEFAULT_TARGETS, ...(data?.value ?? {}) };
}
export async function saveTargets(t: Required<Targets>): Promise<void> {
  const { error } = await db("platform_config").upsert({ key: "deal_strategy", value: t, updated_at: new Date().toISOString() }, { onConflict: "key" }); if (error) throw error;
}
/** Approves a deal and posts it to the Stanford Berkswell opportunities page. Returns its id there. */
export async function approveDeal(d: Deal): Promise<string> {
  if (d.kind !== "found") {
    const { data, error } = await db("opportunity_products").update({ status: "active", platform: SITE }).eq("id", d.id).in("status", ["draft", "active"]).select("id");
    if (error) throw error; if (!data?.length) throw new Error("The deal wasn't posted.");
    return d.id;
  }
  // The listing's own picture is kept. One is drawn only when there is none, and the site labels it as an illustration.
  if (!d.image) await supabase.functions.invoke("generate-opportunity-thumbnail", { body: { item_id: d.id } }).catch(() => null);
  const { data, error } = await supabase.rpc("approve_pending_item" as any, { _item_id: d.id, _target_table: "opportunity_products", _platform: SITE } as any);
  if (error) throw error;
  const r = data as any; if (!r?.ok || !r.id) throw new Error(r?.error ?? "The deal wasn't approved.");
  return r.id;
}
/** Takes a deal off the opportunities page. It stays here and can be posted again. */
export async function takeOffSite(d: Deal): Promise<void> {
  const { data, error } = await db("opportunity_products").update({ platform: "investor" }).eq("id", d.id).eq("platform", SITE).select("id");
  if (error) throw error; if (!data?.length) throw new Error("The deal wasn't taken off the site.");
}
export async function rejectDeal(d: Deal): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = d.kind === "found" ? await db("pipeline_pending_items").update({ status: "rejected", reviewed_at: new Date().toISOString(), reviewed_by: user?.id }).eq("id", d.id).select("id")
    : await db("opportunity_products").update({ status: "archived" }).eq("id", d.id).eq("status", "draft").select("id");
  if (error) throw error; if (!data?.length) throw new Error("The deal wasn't rejected.");
}
export async function loadDocuments(): Promise<AgentDoc[]> {
  const { data, error } = await db("agent_documents").select("id,title,kind,files,sources,created_at").order("created_at", { ascending: false }).limit(100);
  if (error) throw error; return (data ?? []) as AgentDoc[];
}

// ── Scraper ──
export interface Run { id: string; source: string; status: string; started_at: string; finished_at: string | null; records_fetched: number; records_staged: number; records_new: number; errors: unknown }
export interface Schedule { source: string; enabled: boolean; cadence_minutes: number; next_run_at: string; last_run_at: string | null; last_status: string | null; consecutive_failures: number; last_error: string | null }
export async function runsSince(since?: string): Promise<Run[]> {
  let q = db("pipeline_runs").select("*").order("started_at", { ascending: false }).limit(20); if (since) q = q.gte("started_at", since);
  const { data } = await q; return (data ?? []) as Run[];
}
export async function loadEngine(): Promise<{ schedules: Schedule[]; runs: Run[]; auto: boolean }> {
  const [s, runs, m] = await Promise.all([db("pipeline_schedule").select("*").order("source"), runsSince(), db("platform_config").select("value").eq("key", "auto_scraper_enabled").maybeSingle()]);
  if (s.error) throw s.error;
  return { schedules: s.data ?? [], runs, auto: m.data?.value?.enabled === true };
}
export async function setAuto(enabled: boolean): Promise<void> {
  const { error } = await db("platform_config").upsert({ key: "auto_scraper_enabled", value: { enabled }, updated_at: new Date().toISOString() }, { onConflict: "key" }); if (error) throw error;
}
export async function setSchedule(source: string, patch: { enabled?: boolean; cadence_minutes?: number }): Promise<void> {
  const { error } = await db("pipeline_schedule").update({ ...patch, ...(patch.cadence_minutes ? { next_run_at: new Date(Date.now() + patch.cadence_minutes * 60_000).toISOString() } : {}) }).eq("source", source); if (error) throw error;
}
export async function startRun(source?: string): Promise<number> {
  const { data, error } = await supabase.functions.invoke("run-data-pipeline", { body: source ? { source, triggered_by: "manual" } : { triggered_by: "manual", force_all: true } });
  if (error) throw error; if (data?.ok === false) throw new Error(data.error ?? "The scraper refused the request."); return Number(data?.queued ?? 0);
}
export const price = (n: number | null | undefined, currency = "GBP") => { if (!n) return "Price not confirmed"; try { return new Intl.NumberFormat("en-GB", { style: "currency", currency, maximumFractionDigits: n < 100 && n % 1 ? 2 : 0 }).format(n); } catch { return `${currency} ${Math.round(n).toLocaleString("en-GB")}`; } };
