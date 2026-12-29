// Sends an approved alert by email and text to the people who asked for each. Every person is claimed in the database before
// anything goes out, so running it again after a failure reaches only those not yet sent to.
import { inQuietHours } from "../cryptoAlerts/engine.ts";
import { asText, RISK, type Alert } from "./draft.ts";
import { priced } from "./study.ts";

const env = (k: string) => (globalThis as any).Deno?.env.get(k) as string | undefined;
export const SITE = () => (env("PUBLIC_SITE_URL") || "https://connected-cashflow.lovable.app").replace(/\/$/, "");
/** Which ways out are set up. Only whether each key exists is read, never its value. */
export const channels = () => ({ app: !!(env("ONESIGNAL_APP_ID") && (env("ONESIGNAL_REST_API_KEY") || env("ONESIGNAL_API_KEY"))), email: !!env("RESEND_API_KEY"), text: !!(env("TWILIO_ACCOUNT_SID") && env("TWILIO_AUTH_TOKEN") && env("TWILIO_FROM")) });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), clock = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });

export function emailOf(a: Alert, id: string, holding: string, stop: string): { subject: string; text: string; html: string } {
  const link = `${SITE()}/investor/crypto-alerts?sent=${id}`, off = `${SITE()}/stop-alerts?t=${stop}`, p = (t: string) => `<p style="margin:0 0 14px">${esc(t)}</p>`, h = (t: string) => `<h2 style="font-size:16px;margin:24px 0 8px">${esc(t)}</h2>`, ul = (l: string[]) => `<ul style="margin:0 0 14px;padding-left:20px">${l.map((x) => `<li style="margin-bottom:8px">${esc(x)}</li>`).join("")}</ul>`;
  const foot = `You get this because you asked for market alerts by email. Stop these emails: ${off}`;
  const html = `<!doctype html><html lang="en-GB"><body style="margin:0;background:#f4f6fa;color:#14203a;font:16px/1.55 Arial,sans-serif"><div style="max-width:600px;margin:0 auto;padding:28px 22px;background:#fff"><p style="margin:0 0 6px;font-size:14px;color:#52607a">FlowPulse market alert, ${esc(clock(a.read_at))} UK time</p><h1 style="font-size:23px;line-height:1.3;margin:0 0 14px">${esc(a.title)}</h1>${p(`Price when read: ${priced(a.price.usd, a.price.gbp)}`)}${p(a.happened.text)}${h("How unusual it is")}${p(a.unusual.text)}${h("How the readings fit together")}${p(a.together.text)}${h("Signs of demand")}${ul(a.demand.map((x) => x.text))}${h("Signs of pressure")}${ul(a.pressure.map((x) => x.text))}${a.levels.length ? h("Levels for reference (facts, not targets)") + ul(a.levels.map((l) => `${l.label}: ${priced(l.usd)}`)) : ""}${a.history ? h("After similar days") + p(a.history) : ""}${h("What isn't known")}${p(a.unknown)}${h("If you're weighing the risk")}${ul(a.risk)}<p style="margin:22px 0"><a href="${esc(link)}" style="color:#1652d8">Open it in FlowPulse, with the source of every figure</a></p>${p(holding)}${p(RISK)}<p style="font-size:14px;color:#52607a">You get this because you asked for market alerts by email. <a href="${esc(off)}" style="color:#1652d8">Stop these emails</a></p></div></body></html>`;
  return { subject: a.title, text: `${asText(a)}\n\n${holding}\n\nIn FlowPulse: ${link}\n\n${foot}`, html };
}
/** Plain letters only, so a text isn't split into expensive parts. */
export const textOf = (a: Alert, stop: string) => `FlowPulse: ${a.title}. ${priced(a.price.usd)} at ${clock(a.read_at)}. Data on both sides: ${SITE()}/investor/crypto-alerts Not advice. High risk. Stop texts: ${SITE()}/stop-alerts?t=${stop}`.replace(/[^\x20-\x7E]/g, "");

export async function sendEmails(to: { email: string; stop: string }[], a: Alert, id: string, holding: string, tag = ""): Promise<string | null> {
  const api = `${env("SUPABASE_URL")}/functions/v1/notify-event?do=alerts`;
  const r = await fetch("https://api.resend.com/emails/batch", { method: "POST", headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json", ...(tag ? { "Idempotency-Key": tag } : {}) }, signal: AbortSignal.timeout(30_000), body: JSON.stringify(to.map((p) => ({ from: env("ALERTS_EMAIL_FROM") || "FlowPulse alerts <support@flowpulse.co.uk>", to: [p.email], ...emailOf(a, id, holding, p.stop), headers: { "List-Unsubscribe": `<${api}&stop=${p.stop}&channel=email>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }))) });
  return r.ok ? null : String((await r.json().catch(() => null))?.message ?? `The email service answered ${r.status}.`).slice(0, 200);
}
export async function sendText(phone: string, body: string): Promise<string | null> {
  const sid = env("TWILIO_ACCOUNT_SID"), from = env("TWILIO_FROM")!, r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, { method: "POST", signal: AbortSignal.timeout(20_000), headers: { Authorization: `Basic ${btoa(`${sid}:${env("TWILIO_AUTH_TOKEN")}`)}`, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ To: phone, Body: body, [from.startsWith("MG") ? "MessagingServiceSid" : "From"]: from }) });
  return r.ok ? null : String((await r.json().catch(() => null))?.message ?? `The text service answered ${r.status}.`).slice(0, 200);
}

export interface Tally { sent: number; failed: number; error?: string }
/** Email and text for one send. `sb` is the service client. */
export async function deliver(sb: any, id: string, a: Alert, holding: string, until: number): Promise<{ email: Tally; text: Tally; left: boolean }> {
  const out = { email: { sent: 0, failed: 0 } as Tally, text: { sent: 0, failed: 0 } as Tally, left: false }, on = channels();
  for (const way of ["email", "text"] as const) {
    if (!on[way]) continue;
    for (;;) {
      if (Date.now() > until) { out.left = true; break; }
      const { data, error } = await sb.rpc("claim_alert_recipients", { _send: id, _way: way, _limit: way === "email" ? 100 : 20 }); if (error) throw new Error(error.message); if (!data?.length) break;
      const mark = async (ids: string[], v: string) => { if (ids.length) { const { error } = await sb.from("member_send_recipients").update({ [way]: v }).eq("send_id", id).in("user_id", ids); if (error) throw new Error(error.message); } };
      const good: string[] = [], bad: string[] = [], quiet: string[] = [];
      if (way === "email") { const e = await sendEmails(data.map((p: any) => ({ email: p.address, stop: p.stop_token })), a, id, holding, `${id}-${data[0].user_id}`).catch((x: Error) => x.message); (e ? bad : good).push(...data.map((p: any) => p.user_id)); if (e) out.email.error = e; }
      else await Promise.all(data.map(async (p: any) => { if (inQuietHours(p, Date.now())) { quiet.push(p.user_id); return; } const e = await sendText(p.address, textOf(a, p.stop_token)).catch((x: Error) => x.message); (e ? bad : good).push(p.user_id); if (e) out.text.error = e; }));
      await mark(good, "sent"); await mark(bad, "failed"); await mark(quiet, "quiet hours"); out[way].sent += good.length; out[way].failed += bad.length;
      if (bad.length && !good.length) break; // the service is refusing everything, so stop and say why
    }
  }
  return out;
}
