// Researches real prices for deals that have none, or whose price is more than 30 days old. Admin only, and only when asked.
// Body: { ids?: string[] (deals in the queue or in FlowPulse), category?: string, limit?: number (4 at most) }
// Each deal is looked up on its own page first, then against comparable sales (see _shared/opportunityPricing.ts).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { requireAdmin } from "../_shared/guard.ts";
import { PricingPaused, priceSavedDeal } from "../_shared/opportunityPricing.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const denied = await requireAdmin(req, corsHeaders);
  if (denied) return denied;
  try {
    const body = await req.json().catch(() => ({}));
    const limit = Math.min(Math.max(Number(body.limit) || 4, 1), 4);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    let ids: string[], due = 0;
    if (Array.isArray(body.ids)) ids = [...new Set((body.ids as unknown[]).filter(uuid))].slice(0, 4);
    else {
      let q = sb.from("opportunity_products").select("id,price,basis:product_details->>price_basis,checked:product_details->>price_checked_at").in("status", ["active", "draft"]).order("created_at", { ascending: false }).limit(1000);
      if (typeof body.category === "string" && body.category) q = q.eq("category", body.category);
      const { data, error } = await q;
      if (error) throw error;
      const old = Date.now() - 30 * 86_400_000;
      const todo = (data ?? []).filter((r: any) => r.basis !== "admin_entered" && !(r.price && !r.basis) && !(r.checked && Date.parse(r.checked) > old));
      due = todo.length;
      ids = todo.slice(0, limit).map((r: any) => r.id);
    }

    let paused: string | null = null;
    const results = (await Promise.all(ids.map(async (id) => {
      try { return await priceSavedDeal(sb, "opportunity-reprice", id); }
      catch (e) { if (e instanceof PricingPaused) { paused = e.message; return null; } console.error("[reprice]", id, e); return { id, error: "The research didn't finish." }; }
    }))).filter((r) => r !== null);
    const done = results.filter((r) => "result" in r);
    return json({
      ok: true, paused, processed: done.length, failed: results.length - done.length, remaining: Math.max(0, due - done.length),
      priced: done.filter((r: any) => r.result.price !== null || r.kept).length,
      results: results.map((r: any) => "error" in r ? r : { id: r.id, title: r.title, price: r.result.price, currency: r.result.currency, basis: r.result.basis, why: r.result.rationale, listing: r.result.listing, kept: r.kept ?? false }),
    });
  } catch (e) {
    console.error("opportunity-reprice error:", e);
    return json({ error: (e as Error).message }, 500);
  }
});
