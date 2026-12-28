// FlowPulse's use of Apify (engine in apify.ts): settings, daily limits and the audit log.
//   Token:    the APIFY_TOKEN secret (Apify Console > Settings > API & Integrations).
//   Settings: platform_config 'apify' { enabled, linkedin, daily_runs, daily_usd }, switched off until an admin turns it on.
//   Log:      apify_runs (migration 20261222160000). No log table, no runs, so every run is accounted for.
// FlowPulse sources assets, not people: actors that return data about individuals (profiles, employees) are never run
// here, whatever the settings say.
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { ACTORS, inputSummary, runActor, type ActorKey, type RunResult } from "./apify.ts";

export type ApifySettings = { enabled: boolean; linkedin: boolean; daily_runs: number; daily_usd: number };
export const APIFY_DEFAULTS: ApifySettings = { enabled: false, linkedin: false, daily_runs: 30, daily_usd: 5 };
/** The actors FlowPulse may use. People search, profiles and company employees are left out on purpose, and so is eBay, whose terms ban scraping and AI agents without its permission (2026-12-28). */
export const FP_ACTORS: ActorKey[] = ["linkedin_posts", "linkedin_company", "web_crawl"];

export function parseApifySettings(v: unknown): ApifySettings {
  const o = (v ?? {}) as Partial<ApifySettings>, n = (x: unknown, d: number, max: number) => (Number(x) > 0 ? Math.min(Number(x), max) : d);
  return { enabled: o.enabled === true, linkedin: o.linkedin === true, daily_runs: n(o.daily_runs, APIFY_DEFAULTS.daily_runs, 500), daily_usd: n(o.daily_usd, APIFY_DEFAULTS.daily_usd, 500) };
}

let service: SupabaseClient | null = null;
const db = () => service ??= createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const token = () => Deno.env.get("APIFY_TOKEN") ?? Deno.env.get("APIFY_API_TOKEN") ?? "";

/** Whether Apify can run now, and why not if it can't. Cheap: one config read. */
export async function apifyReady(key?: ActorKey): Promise<{ ok: true; settings: ApifySettings } | { ok: false; reason: string }> {
  if (!token()) return { ok: false, reason: "Apify isn't connected: the APIFY_TOKEN secret is missing. Tell the administrator; use the other tools." };
  const { data } = await db().from("platform_config").select("value").eq("key", "apify").maybeSingle();
  const settings = parseApifySettings(data?.value);
  if (!settings.enabled) return { ok: false, reason: "Apify is switched off. The administrator can turn it on in Agent, Sourcing, Apify." };
  if (key && !FP_ACTORS.includes(key)) return { ok: false, reason: "FlowPulse doesn't use Apify for that: no data about people, and no eBay." };
  if (key && ACTORS[key].linkedin && !settings.linkedin) return { ok: false, reason: "LinkedIn through Apify is switched off. The administrator can turn it on in Agent, Sourcing, Apify." };
  return { ok: true, settings };
}

/** One run, checked against the switches and today's limits, written to the log before it starts and when it ends. */
export async function apifyRun(key: ActorKey, input: Record<string, unknown>, ctx: { fn: string; userId: string | null; purpose: string; maxItems?: number }): Promise<RunResult> {
  const none = (error: string): RunResult => ({ items: [], runId: null, status: "REFUSED", usd: null, ms: 0, error });
  const ready = await apifyReady(key); if (!ready.ok) return none(ready.reason);
  const since = new Date(); since.setUTCHours(0, 0, 0, 0);
  const today = await db().from("apify_runs").select("usd,max_usd").gte("created_at", since.toISOString());
  if (today.error) return none(/relation|does not exist|schema cache/i.test(today.error.message) ? "Apify's run log isn't set up yet: the database update 20261222160000 needs applying first." : "Apify's run log couldn't be read, so nothing was run.");
  const rows = today.data ?? [], spent = rows.reduce((t, r: any) => t + Number(r.usd ?? r.max_usd ?? 0), 0); // eslint-disable-line @typescript-eslint/no-explicit-any
  if (rows.length >= ready.settings.daily_runs) return none(`Today's Apify limit of ${ready.settings.daily_runs} runs is used up. The administrator can raise it.`);
  const spec = ACTORS[key], maxUsd = Math.min(spec.maxUsd, Math.max(0, ready.settings.daily_usd - spent));
  if (maxUsd < 0.02) return none(`Today's Apify budget of $${ready.settings.daily_usd} is used up. The administrator can raise it.`);
  const { data: logged, error } = await db().from("apify_runs").insert({ actor: key, actor_id: spec.id, purpose: ctx.purpose.slice(0, 200), input_summary: inputSummary(input), max_usd: maxUsd, function_name: ctx.fn, requested_by: ctx.userId }).select("id").single();
  if (error || !logged) return none("Apify's run log couldn't be written, so nothing was run.");
  const out = await runActor(token(), key, input, { maxItems: ctx.maxItems, maxUsd, deadlineMs: 100_000 });
  await db().from("apify_runs").update({ status: out.status, items: out.items.length, usd: out.usd, run_id: out.runId, ms: out.ms, error: out.error ?? null, finished_at: new Date().toISOString() }).eq("id", logged.id);
  return out;
}

/** postedLimit wording the LinkedIn post actor accepts, from a number of days. */
export const postedWithin = (days: number) => (days <= 1 ? "24h" : days <= 7 ? "week" : days <= 31 ? "month" : days <= 92 ? "3months" : days <= 183 ? "6months" : "year");
