// Crypto alerts. "tick" is one check: only the timed job (with its key) or an administrator can ask for it.
// "ticker" is the public homepage strip, answered from a saved copy that is renewed at most once every five minutes.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { requireAdmin } from "../_shared/guard.ts";
import { sendPush } from "../_shared/push.ts";
import { geckoLargest } from "../_shared/cryptoAlerts/providers.ts";
import { runCheck } from "../_shared/cryptoAlerts/run.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const env = (k: string) => Deno.env.get(k);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return reply({ error: "Not found" }, 404);
  const sb = createClient(env("SUPABASE_URL")!, env("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { action } = await req.json().catch(() => ({}));

  if (action === "ticker") {
    const { data: due } = await sb.rpc("crypto_ticker_claim");
    if (due) try {
      const coins = await geckoLargest(env);
      if (coins.length >= 5) await sb.from("crypto_ticker").update({ coins, fetched_at: new Date().toISOString(), trying_since: null }).eq("id", true);
    } catch (e) { console.warn("ticker", e instanceof Error ? e.message : e); }
    const { data } = await sb.from("crypto_ticker").select("coins,fetched_at").maybeSingle();
    return reply({ coins: data?.coins ?? [], fetched_at: data?.fetched_at ?? null, provider: "CoinGecko" });
  }

  if (action === "tick") {
    const given = req.headers.get("x-engine-key");
    if (given) {
      const { data } = await sb.from("crypto_engine_key").select("key").single();
      if (!data?.key || given !== data.key) return reply({ error: "Not allowed" }, 403);
    } else { const no = await requireAdmin(req, cors); if (no) return no; }
    const { data: mine, error } = await sb.rpc("crypto_engine_claim");
    if (error) return reply({ error: error.message }, 500);
    if (!mine) return reply({ error: "A check is already running." }, 409);
    try {
      const r = await runCheck(sb, env, async (title, body, route, userIds) => { const p = await sendPush(sb, { title, body, route, topic: "crypto" }, { userIds }); return { ok: p.ok, sent: p.notificationIds.length > 0, error: p.error }; });
      await sb.from("crypto_engine").update({ running_since: null, last_error: r.problems.join("; ").slice(0, 500) || null, ...(r.problems.length ? {} : { last_ok_at: new Date().toISOString() }) }).eq("id", true);
      return reply(r);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      await sb.from("crypto_engine").update({ running_since: null, last_error: message.slice(0, 500) }).eq("id", true);
      return reply({ error: message }, 500);
    }
  }
  return reply({ error: "Not found" }, 404);
});
