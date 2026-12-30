// Sends a visitor's details from the website chat to the CRM (RecRoute) as a signed webhook. RecRoute adds the contact and an
// enquiry. The address and secret are made in RecRoute: Settings, Developers, Inbound. They are kept here as the secrets
// CRM_WEBHOOK_URL and CRM_WEBHOOK_SECRET. The chat's own id goes with every try, so the CRM can't add the same lead twice.
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
/** The same signature RecRoute checks: HMAC-SHA256 of "<time>.<body>". It is refused after five minutes. */
export async function signature(secret: string, body: string, at = Math.floor(Date.now() / 1000)): Promise<string> {
  const enc = new TextEncoder(), key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return `t=${at},v1=${hex(await crypto.subtle.sign("HMAC", key, enc.encode(`${at}.${body}`)))}`;
}

// deno-lint-ignore no-explicit-any
export function leadEvent(s: any, messages: { role: string; content: string }[]) {
  return {
    type: "lead.created", id: s.id, site: "Stanford Berkswell",
    lead: { name: s.visitor_name, email: s.visitor_email, phone: s.visitor_phone, consent_at: s.contact_consent_at, marketing_consent_at: s.marketing_consent_at ?? null, side: s.side, interests: s.asset_classes ?? [], wants: s.wants, budget: s.budget, timescale: s.timescale, experience: s.experience, summary: s.summary, score: s.score, page: s.first_page },
    conversation: messages.filter((m) => m.role === "visitor" || m.role === "assistant").slice(-40).map((m) => ({ from: m.role, text: m.content })),
  };
}

export type Sent = { ok: true; created: boolean } | { ok: false; reason: string; setup?: true };
export async function sendToCrm(event: { id: string }, opts: { url?: string; secret?: string; tries?: number; wait?: number; fetcher?: typeof fetch } = {}): Promise<Sent> {
  const url = opts.url, secret = opts.secret, fetcher = opts.fetcher ?? fetch;
  if (!url || !secret) return { ok: false, setup: true, reason: "The CRM isn't connected: CRM_WEBHOOK_URL and CRM_WEBHOOK_SECRET need adding." };
  if (!/^https:\/\//.test(url)) return { ok: false, setup: true, reason: "CRM_WEBHOOK_URL must start with https://" };
  const body = JSON.stringify(event); let reason = "";
  for (let i = 0; i < (opts.tries ?? 3); i++) {
    if (i) await new Promise((r) => setTimeout(r, (opts.wait ?? 1500) * i * i));
    try {
      const res = await fetcher(url, { method: "POST", headers: { "Content-Type": "application/json", "RecRoute-Signature": await signature(secret, body), "RecRoute-Idempotency-Key": event.id }, body, signal: AbortSignal.timeout(12_000) });
      const out = await res.json().catch(() => ({}));
      // An older CRM answers ok without saying what it did, which means it only stored the event.
      if (res.ok && (out.contact_id || out.already)) return { ok: true, created: out.created === true };
      reason = res.ok ? "The CRM received it but didn't add a contact. Its inbound-webhook function needs updating." : `The CRM answered ${res.status}: ${String(out.error ?? "no reason given").slice(0, 160)}`;
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) break;
    } catch (e) { reason = `The CRM couldn't be reached: ${String((e as Error).message ?? e).slice(0, 120)}`; }
  }
  return { ok: false, reason };
}
