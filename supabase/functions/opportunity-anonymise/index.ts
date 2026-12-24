// Writes public versions for up to ten opportunities, when an admin presses the button. Body: { ids: string[], save?: boolean }
// With save false, one version comes back for the admin to edit. The real details stay on the server.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { identify } from "../_shared/guard.ts";
import { writeVersions, type Row } from "../_shared/publicVersions.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const caller = await identify(req);
    if (caller.kind !== "admin") return json({ error: "Admin access required" }, caller.kind === "user" ? 403 : 401);
    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) return json({ error: "The AI key (LOVABLE_API_KEY) is not set." }, 500);
    const body = await req.json().catch(() => ({}));
    const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).filter((x: unknown) => /^[0-9a-f-]{36}$/i.test(String(x))))].slice(0, 10) as string[];
    if (!ids.length) return json({ error: "Choose at least one opportunity." }, 400);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { data, error } = await sb.from("opportunity_products").select("id,title,category,location,country,short_description,full_description,product_details").in("id", ids);
    if (error) throw error;
    const results = await writeVersions("opportunity-anonymise", key, (data ?? []) as Row[]);
    const good = results.filter((r) => r.version);
    if (body.save !== false && good.length) {
      const { error: failed } = await sb.from("opportunity_teasers").upsert(good.map((r) => ({ opportunity_id: r.id, ...r.version, written_by: caller.userId, updated_at: new Date().toISOString() })), { onConflict: "opportunity_id" });
      if (failed) throw failed;
    }
    return json({ ok: true, written: good.length, results });
  } catch (e) {
    console.error("opportunity-anonymise error:", e);
    return json({ error: e instanceof Error ? e.message : "The public versions couldn't be written." }, 500);
  }
});
