// The CIO's review of one deal, started by the owner's button. Body: { id: string }. Admins only. Nothing calls it on a timer.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { identify } from "../_shared/guard.ts";
import { PricingPaused, reviewDeal } from "../_shared/cio/review.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const caller = await identify(req);
  if (caller.kind !== "admin") return json({ error: "Admin access required" }, caller.kind === "user" ? 403 : 401);
  const body = await req.json().catch(() => ({})), id = String(body?.id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Choose a deal." }, 400);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
  // A review takes a minute or two and a silent request is cut off, so spaces are sent while it works. They are valid before JSON.
  const enc = new TextEncoder(); let beat: ReturnType<typeof setInterval> | undefined;
  return new Response(new ReadableStream({
    async start(c) {
      const send = (t: string) => { try { c.enqueue(enc.encode(t)); } catch { /* the page was closed */ } };
      send(" "); beat = setInterval(() => send(" "), 10_000);
      const job = reviewDeal(sb, "cio-review", id, caller.userId).then((r) => ("error" in r ? r : { ok: true, id: r.review_id, ruling: r.review.ruling, headline: r.review.headline }), (e) => { if (!(e instanceof PricingPaused)) console.error("cio-review error:", e); return { error: e instanceof PricingPaused ? e.message : "The review didn't finish. Try again." }; });
      (globalThis as any).EdgeRuntime?.waitUntil?.(job); // the review is saved even if the page is closed
      const out = await job; clearInterval(beat); send(JSON.stringify(out)); try { c.close(); } catch { /* already closed */ }
    },
    cancel() { clearInterval(beat); },
  }), { headers: { ...cors, "Content-Type": "application/json" } });
});
