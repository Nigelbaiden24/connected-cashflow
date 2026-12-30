// The agents' opinion of one coin, reached as notify-event?do=coin because the project has no room for another function.
// Administrators only, and only when they press the button: { coin: "<CoinGecko id>" }. Two AI calls. It never posts or tells anyone.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { identify } from "../guard.ts";
import { PricingPaused } from "../opportunityPricing.ts";
import { ask } from "../strategy/analyse.ts";
import { AMARA_TOOL, amaraPrompt, gather, MARCUS_TOOL, marcusPrompt, MODEL, readAmara, readMarcus } from "./opinion.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const FN = "coin-opinion";

async function opinion(sb: any, coin: string, userId: string) {
  // Checked first: without its table the work would be lost after it was paid for.
  const { error: none } = await sb.from("coin_opinions").select("id").limit(1); if (none) return { error: "Opinions aren't on the live system yet. Apply the update called 20270107090000_coin_opinions." };
  const e = await gather(coin); if (!e) return { error: "The live figures for this coin couldn't be read, so the agents weren't asked and no credits were used. Try again in a minute." };
  const marcus = readMarcus(await ask(FN, MODEL, marcusPrompt(e), MARCUS_TOOL), e); if (!marcus) return { error: "Marcus's answer wasn't usable. Try again." };
  // If Amara can't answer, Marcus's view is still kept, marked as unchecked.
  let amara = null; try { amara = readAmara(await ask(FN, MODEL, amaraPrompt(e, marcus), AMARA_TOOL), e); } catch (x) { if (!(x instanceof PricingPaused)) console.error("coin-opinion:", x); }
  const { data, error } = await sb.from("coin_opinions").insert({ coin_id: coin, name: e.name, price_gbp: e.price, marcus, amara, sources: e.sources, missing: e.missing, created_by: userId }).select("*").single();
  return error ? { error: `The opinion wasn't saved: ${error.message}` } : { opinion: data };
}

export async function coinOpinion(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const caller = await identify(req); if (caller.kind !== "admin") return json({ error: "Admin access required" }, caller.kind === "user" ? 403 : 401);
  const coin = String((await req.json().catch(() => ({})))?.coin ?? ""); if (!/^[a-z0-9_.-]{1,100}$/.test(coin)) return json({ error: "Choose a coin." }, 400);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // It takes a minute or two and a silent request is cut off, so spaces are sent while it works. They are valid before JSON.
  const enc = new TextEncoder(); let beat: ReturnType<typeof setInterval> | undefined;
  return new Response(new ReadableStream({
    async start(c) {
      const send = (t: string) => { try { c.enqueue(enc.encode(t)); } catch { /* the page was closed */ } };
      send(" "); beat = setInterval(() => send(" "), 10_000);
      const job = opinion(sb, coin, caller.userId).catch((e) => { if (!(e instanceof PricingPaused)) console.error("coin-opinion:", e); return { error: e instanceof PricingPaused ? e.message : "Something went wrong. Try again." }; });
      (globalThis as any).EdgeRuntime?.waitUntil?.(job); // saved even if the page is closed
      const out = await job; clearInterval(beat); send(JSON.stringify(out)); try { c.close(); } catch { /* already closed */ }
    },
    cancel() { clearInterval(beat); },
  }), { headers: { ...cors, "Content-Type": "application/json" } });
}
