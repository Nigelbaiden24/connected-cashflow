// AI-powered research report generator (HTTP entry point). Administrators and FlowPulse's own functions only.
// Company reports are written while the caller waits. Crypto reports start at once, are written from live figures in the background,
// checked by the CIO and corrected, and are left in the drafts for the owner. Stages: { measure | write | check | revise: id }. A stopped check starts again with { resume: id }.
import { CRYPTO_ONLY } from "../_shared/cryptoMode.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { identify } from "../_shared/guard.ts";
import { begin, check, measure, resume, revise, write } from "../_shared/reportDesk.ts";
import { runGeneration } from "../_shared/researchReportGenerator.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const later = (p: Promise<unknown>) => { const safe = p.catch((e) => console.error("report stage failed:", e?.message ?? e)); (globalThis as any).EdgeRuntime?.waitUntil?.(safe); };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const who = await identify(req);
    if (who.kind === "anonymous") return json({ error: "Unauthenticated" }, 401);
    if (who.kind === "user") return json({ error: "Admin only" }, 403);
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const body: any = await req.json();

    const stage = who.kind === "internal" ? Object.entries({ measure, write, check, revise }).find(([k]) => body[k]) : undefined;
    if (stage) {
      const id = String(body[stage[0]]); if (!UUID.test(id)) return json({ error: "Which report?" }, 400);
      later(stage[1](admin, id)); return json({ ok: true });
    }
    if (body.resume) return json(UUID.test(String(body.resume)) ? await resume(admin, String(body.resume)) : { error: "Which report?" });

    const by = who.kind === "admin" ? who.userId : String(body.by ?? ""); if (!UUID.test(by)) return json({ error: "Who asked for it?" }, 400);
    const topic: string = String(body.topic || body.ticker || "").trim();
    if (!topic) throw new Error("topic is required");
    const ticker = String(body.ticker || "").trim().toUpperCase(), extraUrls = Array.isArray(body.extraUrls) ? body.extraUrls : [];

    if (body.assetType === "crypto") {
      const a = { topic, ticker, type: body.reportType, coins: Array.isArray(body.coins) ? body.coins.map(String) : [], question: typeof body.question === "string" ? body.question : undefined, extraUrls };
      const row = await begin(admin, by, a); if ("error" in row) return json({ success: false, held: true, error: row.error });
      return json({ success: true, started: true, id: row.id });
    }

    if (CRYPTO_ONLY) return json({ success: false, held: true, error: "FlowPulse covers crypto only, so stock reports are switched off. Nothing was spent." });
    const result = await runGeneration({ assetType: "stock", topic, ticker, extraUrls, createdBy: by, admin, reportType: body.reportType });
    return json({ success: true, ...result });
  } catch (e) {
    console.error("generate-research-report-ai error:", e);
    // A report held back by the research standard is an answer, not a fault: say why so the admin can see it.
    const held = /^Not saved: the report scored/.test((e as Error).message);
    return json({ success: false, held, error: (e as Error).message }, held ? 200 : 500);
  }
});
