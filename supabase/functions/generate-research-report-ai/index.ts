// AI-powered research report generator (HTTP entry point).
// Wraps the shared `runGeneration` and stores results in `generated_research_reports`.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { runGeneration } from "../_shared/researchReportGenerator.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData } = await userClient.auth.getUser();
    const user = userData?.user;
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthenticated" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: isAdmin } = await admin.rpc("is_admin", { _user_id: user.id });
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Admin only" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const assetType: "stock" | "crypto" = body.assetType === "crypto" ? "crypto" : "stock";
    const topic: string = (body.topic || body.ticker || "").trim();
    if (!topic) throw new Error("topic is required");

    const result = await runGeneration({
      assetType,
      topic,
      ticker: (body.ticker || "").trim().toUpperCase(),
      extraUrls: Array.isArray(body.extraUrls) ? body.extraUrls : [],
      createdBy: user.id,
      admin,
      reportType: body.reportType,
    });

    return new Response(JSON.stringify({ success: true, ...result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-research-report-ai error:", e);
    // A report held back by the research standard is an answer, not a fault: say why so the admin can see it.
    const held = /^Not saved: the report scored/.test((e as Error).message);
    return new Response(JSON.stringify({ success: false, held, error: (e as Error).message }), {
      status: held ? 200 : 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
