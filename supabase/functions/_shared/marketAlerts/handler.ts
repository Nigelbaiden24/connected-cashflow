// Market alerts, reached as notify-event?do=alerts because the project has no room for another function. Administrators look for unusual coins, start an alert, approve it and send it. Members choose email and text.
// The database makes the final checks (approve_market_alert), so nothing here can send an alert the CIO hasn't passed.
// The timer, while automatic mode is on: { action: "tick" } with its key.
// Administrators: { action: "status" | "scan" | "start" | "work" | "approve" | "deliver" }. The agent uses "start" with the service key.
// Members: { action: "channels" | "send_code" | "confirm_code" }. Anyone with a stop link: { action: "stop", token } or &stop=token.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { identify, internalHeaders } from "../guard.ts";
import { begin, readReported, stillTrue, work, type Row } from "./desk.ts";
import { tick } from "./autopilot.ts";
import { sendPush } from "../push.ts";
import { channels, deliver, sendText } from "./deliver.ts";
import { scan } from "./study.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, env = (k: string) => Deno.env.get(k)!;
const later = (p: Promise<unknown>) => { const q = p.catch((e) => console.error("market-alerts:", e)); (globalThis as any).EdgeRuntime?.waitUntil?.(q); };
const again = (body: unknown) => fetch(`${env("SUPABASE_URL")}/functions/v1/notify-event?do=alerts`, { method: "POST", headers: internalHeaders(), body: JSON.stringify(body) });
const hash = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${s}:${env("SUPABASE_SERVICE_ROLE_KEY")}`)))].map((b) => b.toString(16).padStart(2, "0")).join("");
/** Large coins looked at as well as the ones members can watch. */
const COINS = ["bitcoin", "ethereum", "ripple", "binancecoin", "solana", "tron", "dogecoin", "cardano", "hyperliquid", "chainlink", "stellar", "avalanche-2", "sui", "bitcoin-cash", "litecoin", "zcash", "aave", "uniswap", "near", "polkadot"];

/** Carries an alert through its stages. A long one hands over to a fresh run, and a failure is written on the alert. */
async function run(sb: any, row: Row) {
  try { const r = await work(sb, "market-alerts", row, Date.now() + 80_000); if (r.status === "working") { const x = await again({ action: "work", id: r.id }); if (!x.ok) throw new Error("The next stage didn't start."); } }
  catch (e) { await sb.from("market_alerts").update({ note: `Stopped: ${(e as Error).message}` }).eq("id", row.id).eq("status", "working"); }
}

/** Phone, email and text for an alert already in members' accounts. */
async function send(sb: any, id: string) {
  const { data: s, error } = await sb.from("member_sends").select("id,alert,holding,notify,recalled_at").eq("id", id).maybeSingle(); if (error) throw error; if (!s?.alert) return { error: "That isn't a market alert." }; if (s.recalled_at) return { error: "That alert was taken back." };
  const push = s.notify ? await fetch(`${env("SUPABASE_URL")}/functions/v1/notify-event`, { method: "POST", headers: internalHeaders(), body: JSON.stringify({ event: "member_send", id }) }).then((r) => r.json()).catch(() => ({ error: "The notification service didn't answer." })) : null;
  const r = await deliver(sb, id, s.alert, s.holding ?? "", Date.now() + 80_000); if (r.left) later(again({ action: "deliver", id }));
  return { app: push ? { sent: push.notified ?? 0, error: push.error } : null, ...r, set_up: channels() };
}
const watched = async (sb: any) => { const { data } = await sb.from("crypto_assets").select("id").eq("enabled", true); return [...new Set([...COINS, ...((data ?? []) as any[]).map((c) => c.id)])].slice(0, 30); };
const inside = (path: string, body: unknown) => fetch(`${env("SUPABASE_URL")}/functions/v1/${path}`, { method: "POST", headers: internalHeaders(), body: JSON.stringify(body) }).then((r) => r.json());

export async function marketAlerts(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Use the link in the app." }, 405);
  try {
    const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } }), url = new URL(req.url), stop = url.searchParams.get("stop"), b: any = stop ? { action: "stop", token: stop, channel: url.searchParams.get("channel") } : await req.json().catch(() => ({}));

    if (b.action === "stop") {
      if (!UUID.test(String(b.token))) return json({ error: "That link isn't complete. Copy the whole link from the message." }, 400);
      const off = b.channel === "email" ? { email: false } : b.channel === "text" ? { text: false } : { email: false, text: false }, { data, error } = await sb.from("member_alert_channels").update({ ...off, updated_at: new Date().toISOString() }).eq("stop_token", b.token).select("user_id"); if (error) throw error;
      return data.length ? json({ ok: true }) : json({ error: "That link is no longer in use. Sign in and check your alert settings." }, 404);
    }
    // The timed check. Only the timer, with its key, or an administrator can ask for it, and it does nothing unless the owner has switched it on.
    if (b.action === "tick" || b.action === "meeting_reminder") {
      const given = req.headers.get("x-engine-key"), { data: k } = given ? await sb.from("crypto_engine_key").select("key").single() : { data: null };
      if (given ? !k?.key || given !== k.key : (await identify(req)).kind !== "admin") return json({ error: "Not allowed" }, 403);
      if (b.action === "meeting_reminder") {
        const { data, error } = await sb.rpc("agent_meetings_claim"); if (error) throw error;
        for (const t of data ?? []) await sendPush(sb, { topic: "admin", title: "Your meeting with Marcus and Amara", body: `It's set for ${String(t.at_time).slice(0, 5)}. They're ready when you are.`, url: "https://stanfordberkswell.co.uk/flowpulse/admin?tab=team-meeting", ttl: 3600 }, { userIds: [t.user_id], ignorePreferences: true });
        return json({ ok: true, reminded: (data ?? []).length });
      }
      later(tick(sb, { coins: () => watched(sb), run: (row) => later(again({ action: "work", id: row.id })), send: (id) => send(sb, id), notify: (id) => inside("notify-event", { event: "member_send", id }), report: (body) => inside("generate-research-report-ai", body) })); return json({ ok: true });
    }
    const who = await identify(req); if (who.kind === "anonymous") return json({ error: "Please sign in." }, 401);
    const admin = who.kind === "admin" || who.kind === "internal", me = who.kind === "internal" ? null : who.userId;

    if (b.action === "channels") { const c = channels(); return json({ email: c.email, text: c.text }); }
    if (b.action === "send_code") {
      if (!me) return json({ error: "Please sign in." }, 401); if (!channels().text) return json({ error: "Text alerts aren't available yet." }, 409);
      const { data: paid, error: pe } = await sb.rpc("has_research_access", { _user_id: me }); if (pe) throw pe; if (!paid) return json({ error: "Text alerts are for members with a paid plan." }, 403);
      const phone = String(b.phone ?? "").replace(/[\s()-]/g, "").replace(/^0044/, "+44").replace(/^0(?=7)/, "+44"); if (!/^\+447\d{9}$/.test(phone)) return json({ error: "Enter a UK mobile number, such as 07700 900123." }, 400);
      const { data: old } = await sb.from("member_phone_codes").select("*").eq("user_id", me).maybeSingle(), today = new Date().toISOString().slice(0, 10), n = old?.day === today ? old.sent_today : 0;
      if (old && Date.now() - Date.parse(old.sent_at) < 60_000) return json({ error: "Wait a minute before asking for another code." }, 429); if (n >= 4) return json({ error: "That's the most codes we can send in a day. Try again tomorrow." }, 429);
      const code = String(crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000).padStart(6, "0"), { error } = await sb.from("member_phone_codes").upsert({ user_id: me, phone, code_hash: await hash(`${me}:${phone}:${code}`), sent_at: new Date().toISOString(), tries: 0, sent_today: n + 1, day: today }); if (error) throw error;
      const bad = await sendText(phone, `${code} is your FlowPulse code. It lasts 10 minutes. If you didn't ask for it, ignore this message.`); if (bad) { console.error("market-alerts code:", bad); return json({ error: "The code couldn't be sent. Check the number and try again." }, 502); }
      return json({ ok: true });
    }
    if (b.action === "confirm_code") {
      if (!me) return json({ error: "Please sign in." }, 401); const { data: c } = await sb.from("member_phone_codes").select("*").eq("user_id", me).maybeSingle();
      if (!c || Date.now() - Date.parse(c.sent_at) > 600_000 || c.tries >= 5) return json({ error: "That code has run out. Ask for a new one." }, 400);
      // The count goes up before the code is compared, and only from the value just read, so guesses can't be made side by side.
      const { data: counted } = await sb.from("member_phone_codes").update({ tries: c.tries + 1 }).eq("user_id", me).eq("tries", c.tries).select("user_id"); if (!counted?.length) return json({ error: "Try again." }, 409);
      if ((await hash(`${me}:${c.phone}:${String(b.code ?? "").trim()}`)) !== c.code_hash) return json({ error: "That code isn't right." }, 400);
      const at = new Date().toISOString(), { error } = await sb.from("member_alert_channels").upsert({ user_id: me, phone: c.phone, phone_checked_at: at, text: true, text_agreed_at: at, agreed_wording: String(b.wording ?? "").slice(0, 400), updated_at: at }); if (error) throw error;
      await sb.from("member_phone_codes").update({ tries: 5 }).eq("user_id", me); return json({ ok: true });
    }

    if (!admin) return json({ error: "Admins only" }, 403);
    if (b.action === "status") return json(channels());
    if (b.action === "scan") { return json(await scan(await watched(sb))); }
    if (b.action === "start") {
      // Links from the agent were checked against its own reading before they got here. A person starting one by hand sends none.
      const row = await begin(sb, me ?? String(b.by), String(b.coin ?? ""), who.kind === "internal" ? readReported(b.reported, () => true) : []); if ("error" in row) return json(row);
      later(run(sb, row)); return json({ id: row.id, name: row.study.coin.name, triggers: row.study.triggers.map((t) => t.short) });
    }
    if (!UUID.test(String(b.id))) return json({ error: "Which alert?" }, 400);
    if (b.action === "work") { const { data: row, error } = await sb.from("market_alerts").update({ note: null }).eq("id", b.id).eq("status", "working").select("*").maybeSingle(); if (error) throw error; if (!row) return json({ error: "That alert is finished." }, 409); later(run(sb, row)); return json({ ok: true }); }

    if (b.action === "deliver") return json(await send(sb, b.id));
    if (b.action === "approve") {
      if (who.kind !== "admin") return json({ error: "Only a signed-in administrator can approve an alert." }, 403);
      const { data: row, error } = await sb.from("market_alerts").select("*").eq("id", b.id).maybeSingle(); if (error) throw error; if (!row) return json({ error: "That alert doesn't exist." }, 404);
      if (row.status === "ready") { const old = await stillTrue(row); if (old) return json({ error: old }, 409); }
      const mine = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: req.headers.get("Authorization")! } }, auth: { persistSession: false } });
      const { data: r, error: e } = await mine.rpc("approve_market_alert", { _id: b.id, _holding: b.holding, _notify: b.notify !== false, _test: b.test === true, _dry: b.dry === true }); if (e) return json({ error: e.message }, 409);
      if (b.dry === true || r.already_sent) return json(r);
      return json({ ...r, delivery: await send(sb, r.id).catch((x: Error) => ({ error: x.message })) });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    const m = String((e as any)?.message ?? e); console.error("market-alerts error:", m);
    return json({ error: /market_alert|member_alert_channels|member_phone_codes|schema cache/.test(m) ? "Market alerts aren't installed on the live database yet: update 20270102090000_market_alerts needs applying." : m }, 500);
  }
}
