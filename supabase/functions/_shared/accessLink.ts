// Private access links. The admin sends one by email; the person opens it, chooses a password and is in.
// Only a hash of the link is kept (in the account's app_metadata, which members can't write to), so nobody can read a
// working link out of the database. A link works once, for a limited time, and a newer one replaces it.
export const LINK_DAYS = 7;
export const MIN_PASSWORD = 10;

export type StoredLink = { hash?: string; sent_at?: string; expires_at?: string; opened_at?: string };
export type LinkState = "none" | "sent" | "expired" | "opened";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export async function hashSecret(secret: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret))));
}

/** A new link: the code that goes in the email, and what to keep. */
export async function newLink(userId: string, now = Date.now()): Promise<{ code: string; stored: StoredLink }> {
  const secret = b64url(crypto.getRandomValues(new Uint8Array(32)));
  return {
    code: `${userId}.${secret}`,
    stored: { hash: await hashSecret(secret), sent_at: new Date(now).toISOString(), expires_at: new Date(now + LINK_DAYS * 86_400_000).toISOString() },
  };
}

export function readCode(code: unknown): { userId: string; secret: string } | null {
  if (typeof code !== "string" || code.length > 200) return null;
  const [userId, secret, extra] = code.split(".");
  return UUID.test(userId ?? "") && /^[\w-]{40,60}$/.test(secret ?? "") && extra === undefined ? { userId, secret } : null;
}

export async function linkWorks(stored: StoredLink | null | undefined, secret: string, now = Date.now()): Promise<boolean> {
  if (!stored?.hash || !stored.expires_at || !(Date.parse(stored.expires_at) > now)) return false;
  const given = await hashSecret(secret);
  if (given.length !== stored.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ stored.hash.charCodeAt(i);
  return diff === 0;
}

export function linkState(stored: StoredLink | null | undefined, now = Date.now()): LinkState {
  if (stored?.hash) return Date.parse(stored.expires_at ?? "") > now ? "sent" : "expired";
  return stored?.opened_at ? "opened" : "none";
}

/** After # so it never reaches a server log or a Referer header. */
export const accessUrl = (site: string, code: string) => `${site}/fp/access#access_link=${code}`;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function accessEmail(o: { name: string; url: string; note?: string; returning: boolean }): { subject: string; html: string; text: string } {
  const first = o.name.trim().split(/\s+/)[0] || "there";
  const lead = o.returning ? "Here is a new link to your private Stanford Berkswell account." : "You've been invited to our private research platform.";
  const how = `Open it, choose a password and set up the sign-in code on your phone. The link is yours alone, works once and lasts ${LINK_DAYS} days.`;
  const end = "If you weren't expecting this, you can ignore it and nothing will happen.";
  const note = o.note?.trim().slice(0, 600);
  const p = (t: string) => `<p style="margin:0 0 18px;font-size:16px;line-height:1.6;color:#334155">${t}</p>`;
  return {
    subject: o.returning ? "Your new Stanford Berkswell access link" : "Your private access to Stanford Berkswell",
    text: [`Hi ${first},`, lead, note, `Open your access: ${o.url}`, how, end, "Stanford Berkswell"].filter(Boolean).join("\n\n"),
    html: `<div style="background:#f1f5f9;padding:32px 16px;font-family:Arial,Helvetica,sans-serif"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden">
<div style="background:#0b1533;padding:26px 32px;color:#fff;font-size:19px;font-weight:bold">Stanford Berkswell</div>
<div style="padding:32px">${p(`Hi ${esc(first)},`)}${p(lead)}${note ? p(esc(note).replace(/\n/g, "<br>")) : ""}
<p style="margin:28px 0"><a href="${esc(o.url)}" style="display:inline-block;background:#1d4ed8;color:#fff;text-decoration:none;font-weight:bold;font-size:16px;padding:15px 30px;border-radius:999px">Open your access</a></p>
${p(how)}<p style="margin:0;font-size:13px;line-height:1.6;color:#64748b">${end}</p></div></div></div>`,
  };
}
