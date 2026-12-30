// Turns platform events into notifications for client users. Admins and other
// edge functions only. Each event is notified once (de-duplicated by route).
// Body: { event, id }
//   report_published       id = generated_research_reports.id   → users following research
//   reports_published      ids = [...]                          → one summary notification
//   deal_published         id = opportunity_products.id         → users following deals (and that category)
//   portfolio_review_delivered  id = portfolio_review_requests.id → the client
//   member_send            id = member_sends.id                 → the people it was sent to who allow notifications
//   portfolio_message      id = portfolio_review_requests.id    → the client (analyst replied)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { identify } from "../_shared/guard.ts";
import { inQuietHours } from "../_shared/cryptoAlerts/engine.ts";
import { marketAlerts } from "../_shared/marketAlerts/handler.ts";
import { coinOpinion } from "../_shared/coinOpinion/handler.ts";
import { type PushMessage, type PushTarget, sendPush } from "../_shared/push.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const money = (n: number, currency = "GBP") => new Intl.NumberFormat("en-GB", { style: "currency", currency, maximumFractionDigits: 0, notation: n >= 10_000_000 ? "compact" : "standard" }).format(n);

/** Tells the people a signal or report was sent to. Once only, and only those who allow that kind of notification. */
async function memberSend(sb: any, id: string, sentBy: string | null): Promise<Response> {
  const { data: s, error } = await sb.from("member_sends").update({ notified_at: new Date().toISOString() }).eq("id", id).eq("notify", true).is("notified_at", null).is("recalled_at", null).select("id,kind,title,body,report_id,alert").maybeSingle();
  if (error) throw error;
  if (!s) return json({ ok: true, notified: 0, skipped: "Already notified, taken back, or no notification was asked for" });
  const people: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from("member_send_recipients").select("user_id").eq("send_id", id).order("user_id").range(from, from + 999);
    if (error) throw error;
    people.push(...data.map((r: any) => r.user_id)); if (data.length < 1000) break;
  }
  const signal = s.kind === "signal", send: string[] = [], held = new Map<string, string[]>();
  for (let i = 0; i < people.length; i += 200) {
    const some = people.slice(i, i + 200), of = async (table: string) => { const { data, error } = await sb.from(table).select("*").in("user_id", some); if (error) throw error; return new Map<string, any>(data.map((r: any) => [r.user_id, r])); };
    const [general, signals] = await Promise.all([of("notification_preferences"), signal ? of("crypto_alert_preferences") : new Map<string, any>()]);
    for (const u of some) {
      const g = general.get(u), c = signals.get(u);
      const why = g?.push_enabled === false || (signal ? !c?.push : g?.research === false) ? "notifications off" : signal && inQuietHours(c, Date.now()) ? "quiet hours" : null;
      if (why) held.set(why, [...(held.get(why) ?? []), u]); else send.push(u);
    }
  }
  const note = async (users: string[], notification: string) => { for (let i = 0; i < users.length; i += 200) await sb.from("member_send_recipients").update({ notification }).eq("send_id", id).in("user_id", users.slice(i, i + 200)); };
  for (const [why, users] of held) await note(users, why);
  if (!send.length) return json({ ok: true, notified: 0, targeted: 0, skipped: people.length });
  const r = await sendPush(sb, {
    topic: signal ? "crypto" : "research", title: signal ? s.title : "A report has been added to your account", body: signal ? String(s.alert?.push ?? s.body).slice(0, 180) : s.title,
    route: signal ? `/investor/crypto-alerts?sent=${s.id}` : `/investor/crypto-research?report=${s.report_id}`, data: { send_id: s.id }, ttl: 6 * 3600,
  }, { userIds: send, ignorePreferences: true }, sentBy);
  const went = r.ok && r.notificationIds.length > 0;
  await note(send, went ? "sent" : "failed");
  return json({ ok: r.ok, notified: went ? send.length : 0, targeted: send.length, skipped: people.length - send.length, error: went ? undefined : r.error ?? "No phone or browser could be reached" }, r.ok ? 200 : 502);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (new URL(req.url).searchParams.get("do") === "alerts") return await marketAlerts(req); // has its own checks on who is asking
  if (new URL(req.url).searchParams.get("do") === "coin") return await coinOpinion(req); // administrators only
  const caller = await identify(req);
  if (caller.kind !== "admin" && caller.kind !== "internal") return json({ error: "Admin access required" }, caller.kind === "user" ? 403 : 401);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const body = await req.json().catch(() => ({}));
  const sentBy = caller.kind === "admin" ? caller.userId : null;

  try {
    if (body.event === "member_send") return await memberSend(sb, String(body.id ?? ""), sentBy);
    let msg: PushMessage | null = null;
    let target: PushTarget = {};
    let dedupe = true;

    switch (body.event) {
      case "report_published": {
        const { data: r } = await sb.from("generated_research_reports").select("id,title,ticker,asset_type,ai_score").eq("id", body.id).maybeSingle();
        if (!r) return json({ error: "Report not found" }, 404);
        const desk = r.asset_type === "crypto" ? "crypto" : "stock";
        msg = {
          topic: "research",
          title: `New ${desk === "crypto" ? "digital asset" : "equity"} research${r.ticker ? `: ${r.ticker}` : ""}`,
          body: `${r.title}${typeof r.ai_score === "number" ? ` · conviction ${Number(r.ai_score).toFixed(1)}/5` : ""}`,
          route: `/investor/${desk}-research?report=${r.id}`,
          data: { report_id: r.id },
        };
        break;
      }
      case "reports_published": {
        const ids: string[] = Array.isArray(body.ids) ? body.ids.slice(0, 50) : [];
        if (!ids.length) return json({ error: "ids required" }, 400);
        msg = { topic: "research", title: `${ids.length} new research reports`, body: "Fresh analyst dossiers have just been published.", route: "/investor/research" };
        dedupe = false;
        break;
      }
      case "deal_published": {
        const { data: d } = await sb.rpc("public_opportunities", { _id: body.id }).maybeSingle() as { data: any }; // the public version: a phone notification must not name the deal
        if (!d) return json({ error: "Opportunity not found" }, 404);
        const price = d.price_low ? `${money(Number(d.price_low), d.price_currency || "GBP")}${d.price_high ? ` to ${money(Number(d.price_high), d.price_currency || "GBP")}` : " or more"}` : "";
        msg = {
          topic: "deals",
          title: "New investment opportunity",
          body: [d.title, price, d.location].filter(Boolean).join(" · "),
          route: `/investor/opportunities/${d.id}`,
          data: { product_id: d.id, category: d.category },
        };
        target = { dealCategory: d.category };
        break;
      }
      case "portfolio_review_delivered":
      case "portfolio_message": {
        const { data: p } = await sb.from("portfolio_review_requests").select("id,user_id,title").eq("id", body.id).maybeSingle();
        if (!p) return json({ error: "Review not found" }, 404);
        const delivered = body.event === "portfolio_review_delivered";
        msg = {
          topic: "portfolio",
          title: delivered ? "Your portfolio review is ready" : "New message from your analyst",
          body: delivered ? `${p.title}: your analyst's written review is ready to read.` : `About "${p.title}". Tap to read and reply.`,
          route: `/investor/portfolio-review?review=${p.id}`,
          data: { review_id: p.id },
        };
        target = { userIds: [p.user_id] };
        dedupe = delivered;
        break;
      }
      default:
        return json({ error: "Unknown event" }, 400);
    }

    if (dedupe && msg.route) {
      const { data: prior } = await sb.from("push_notification_logs").select("id").eq("url", `${(Deno.env.get("PUBLIC_SITE_URL") || "https://connected-cashflow.lovable.app").replace(/\/$/, "")}${msg.route}`).limit(1);
      if (prior?.length) return json({ ok: true, skipped: "already notified" });
    }

    const r = await sendPush(sb, msg, target, sentBy);
    return json({ ok: r.ok, recipients: r.recipients, targeted: r.targeted, skipped: r.skipped, error: r.error }, r.ok ? 200 : 502);
  } catch (e) {
    console.error("notify-event error:", e);
    return json({ error: (e as Error).message }, 500);
  }
});
