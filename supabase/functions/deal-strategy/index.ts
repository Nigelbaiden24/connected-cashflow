// Strategy analysis for sourced deals: the ways to make money from each one, its likely return against the administrator's
// targets, and the case for and against. Body: { ids: string[] }
//   Admin: up to 3 deals, and the answer waits for them.
//   Scraper (service key): any number up to 20. It replies at once and works through them two at a time, calling itself.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { identify, internalHeaders } from "../_shared/guard.ts";
import { PricingPaused } from "../_shared/opportunityPricing.ts";
import { analyseSavedDeal } from "../_shared/strategy/analyse.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const caller = await identify(req);
    if (caller.kind !== "admin" && caller.kind !== "internal") return json({ error: "Admin access required" }, caller.kind === "user" ? 403 : 401);
    const body = await req.json().catch(() => ({})), internal = caller.kind === "internal", ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).filter(uuid))].slice(0, internal ? 20 : 3) as string[];
    if (!ids.length) return json({ error: "Choose at least one deal." }, 400);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    let paused: string | null = null;
    const work = (list: string[]) => Promise.all(list.map(async (id) => {
      try { return await analyseSavedDeal(sb, "deal-strategy", id); }
      catch (e) { if (e instanceof PricingPaused) { paused = e.message; return { deal_id: id, error: e.message }; } console.error("[strategy]", id, e); return { deal_id: id, error: "The analysis didn't finish." }; }
    }));
    if (!internal) { const results = await work(ids); return json({ ok: true, paused, results: results.map((r) => "error" in r ? r : { deal_id: r.deal_id, title: r.title, rating: r.analysis.rating, headline: r.analysis.headline }) }); }

    const job = (async () => {
      await work(ids.slice(0, 2)); const rest = ids.slice(2);
      // A spent budget stops the chain. The deals are still in the queue with an Analyse button.
      if (rest.length && !paused) await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/deal-strategy`, { method: "POST", headers: internalHeaders(), body: JSON.stringify({ ids: rest }) }).then((r) => r.body?.cancel());
    })().catch((e) => console.error("[strategy chain]", e));
    (globalThis as any).EdgeRuntime?.waitUntil?.(job);
    return json({ ok: true, queued: ids.length }, 202);
  } catch (e) {
    console.error("deal-strategy error:", e);
    return json({ error: (e as Error).message }, 500);
  }
});
