// Is there a real, established company behind this website?
// "verified" needs ALL of: a company number shown on the site itself; that company active at Companies House for
// two years or more; its registered name tied to the site; a web address at least two years old; independent
// reviews or press; and no match in an FCA warning or scam report. Anything short of that is "review": its deals
// are held back until an admin decides. These checks show a company exists and is established. They do not prove
// that a deal is sound.
import { publicHttps } from "../dealPackage/content.ts";

export interface Check { label: string; ok: boolean; detail: string }
export interface Verdict { status: "verified" | "review"; company: string | null; company_number: string | null; checks: Check[]; complete: boolean }
export interface Hit { title: string; url: string; description: string }
export type Search = (q: string) => Promise<Hit[] | null>;

const UA = "Mozilla/5.0 (compatible; FlowPulseResearch/1.0)", YEAR = 365.25 * 86_400_000;
const REGISTER = "https://find-and-update.company-information.service.gov.uk/company/";

/** Fetches a public page, checking every redirect so a site can't send us somewhere private. */
export async function getText(url: string, max = 600_000, ms = 10_000): Promise<{ text: string; url: string } | null> {
  let at = publicHttps(url);
  try {
    for (let hop = 0; at && hop < 4; hop++) {
      const r: Response = await fetch(at, { redirect: "manual", signal: AbortSignal.timeout(ms), headers: { "User-Agent": UA, Accept: "text/html,application/json,text/plain" } });
      const next = r.status >= 300 && r.status < 400 ? r.headers.get("location") : null;
      if (next) { await r.body?.cancel(); at = publicHttps(new URL(next, at).toString()); continue; }
      if (!r.ok || !r.body) { await r.body?.cancel(); return null; }
      const dec = new TextDecoder(), rd = r.body.getReader(); let out = "";
      for (;;) { const { done, value } = await rd.read(); if (done) break; out += dec.decode(value, { stream: true }); if (out.length > max) { await rd.cancel(); break; } }
      return { text: out, url: at };
    }
  } catch { /* unreachable or too slow */ }
  return null;
}

const plain = (h: string) => h.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;|&#160;/g, " ").replace(/&#0?39;|&rsquo;|&#x27;/g, "'").replace(/\s+/g, " ").trim();
const squash = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
const bare = (s: string) => s.replace(/\b(limited|ltd|plc|llp|holdings?|group|uk|the)\b\.?/gi, " ").replace(/\s+/g, " ").trim();

/** Company numbers a site gives for itself, most likely first. */
export function companyNumbers(text: string): string[] {
  const out: string[] = [];
  const re = /(?:compan(?:y|ies)|registered|registration|incorporated|\breg\.?|\bco\.?)[^0-9]{0,70}?\b((?:SC|NI|OC|SO)\d{6}|\d{8}|\d{7})\b/gi;
  for (const m of text.matchAll(re)) {
    if (/\b(vat|tel|phone|call|frn|firm reference)\b[^0-9]*$/i.test(m[0].replace(m[1]!, ""))) continue;
    const n = m[1]!.toUpperCase().padStart(8, "0"); if (!out.includes(n)) out.push(n);
  }
  return out.slice(0, 3);
}

export function readRegister(html: string): { name: string; status: string; since: number | null } | null {
  const name = plain(html.match(/<h1[^>]*class="heading-xlarge"[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "");
  if (!name) return null;
  const since = Date.parse(`${plain(html.match(/id="company-creation-date"[^>]*>([\s\S]*?)<\//)?.[1] ?? "")} UTC`);
  return { name, status: plain(html.match(/id="company-status"[^>]*>([\s\S]*?)<\/dd>/)?.[1] ?? "unknown"), since: Number.isFinite(since) ? since : null };
}

async function registeredOn(site: string): Promise<number | null> {
  const r = await getText(`https://rdap.org/domain/${site}`, 200_000, 8_000);
  try { const t = Date.parse(JSON.parse(r!.text).events.find((e: any) => e.eventAction === "registration").eventDate); return Number.isFinite(t) ? t : null; } catch { return null; }
}

const REVIEWS = /(trustpilot|reviews\.io|feefo|reviews\.co\.uk|google\.|which\.co\.uk|bbc\.|ft\.com|theguardian|telegraph|thetimes|reuters|bloomberg|forbes|cityam|standard\.co\.uk|independent\.co\.uk|hodinkee|decanter|antiquestradegazette|propertyweek|estatesgazette)/i;
const BAD = /\b(scams?|fraud(?:ulent)?|ponzi|unauthorised firm|beware|warning)\b/i;

export async function verifySite(site: string, pageText: string, search: Search, financial: boolean, now = Date.now()): Promise<Verdict> {
  const home = await getText(`https://${site}/`) ?? await getText(`https://www.${site}/`);
  let text = `${pageText}\n${home ? plain(home.text) : ""}`;
  // The company number is often only on the terms, contact or about page.
  if (home && !companyNumbers(text).length) {
    const links = [...home.text.matchAll(/href="([^"#]+)"/gi)].map((m) => { try { return new URL(m[1]!, home.url).toString(); } catch { return ""; } })
      .filter((u) => u && siteMatch(u, site) && /(terms|legal|contact|about|privacy|imprint)/i.test(new URL(u).pathname));
    for (const u of [...new Set(links)].slice(0, 3)) { const p = await getText(u); if (p) text += `\n${plain(p.text)}`; if (companyNumbers(text).length) break; }
  }
  const checks: Check[] = []; let company: string | null = null, number: string | null = null, active = false, aged = false;
  const label = site.split(".")[0]!, flat = squash(text);
  for (const n of companyNumbers(text)) {
    const r = await getText(REGISTER + n), c = r && readRegister(r.text); if (!c) continue;
    const key = squash(bare(c.name)), tied = key.length >= 3 && (flat.includes(squash(c.name)) || flat.includes(`${key}ltd`) || flat.includes(`${key}limited`) || squash(label).includes(key) || key.includes(squash(label)));
    if (!tied) continue;
    company = c.name; number = n; active = /^active\b/i.test(c.status) && !/strike/i.test(c.status); aged = c.since !== null && now - c.since >= 2 * YEAR;
    checks.push({ label: "Registered company", ok: active && aged, detail: `${c.name}, number ${n}: ${c.status.toLowerCase()}${c.since ? `, since ${new Date(c.since).getUTCFullYear()}` : ""}` });
    break;
  }
  if (!company) checks.push({ label: "Registered company", ok: false, detail: "No UK company number on the site could be matched to this business. It may be overseas or a sole trader." });

  const born = await registeredOn(site), old = born !== null && now - born >= 2 * YEAR;
  checks.push({ label: "Established web address", ok: old, detail: born ? `Registered in ${new Date(born).getUTCFullYear()}` : "The registration date isn't public" });

  const brand = bare(company ?? "") || label, names = [site, squash(label), squash(brand)].filter((x) => x.length >= 4);
  const about = (h: Hit) => { const t = `${h.title} ${h.description} ${h.url}`; return t.toLowerCase().includes(site) || names.some((n) => squash(t).includes(squash(n))); };
  const [warn, rep] = await Promise.all([search(`site:fca.org.uk/news/warnings "${site}" OR "${brand}"`), search(`"${site}" OR "${brand}" reviews complaints`)]);
  const warned = (warn ?? []).filter((h) => /fca\.org\.uk/.test(h.url) && about(h));
  const outside = (rep ?? []).filter((h) => !siteMatch(h.url, site) && about(h)), bad = outside.filter((h) => BAD.test(h.title));
  const good = outside.filter((h) => REVIEWS.test(h.url) && !BAD.test(h.title));
  checks.push({ label: "No warnings found", ok: warn !== null && rep !== null && !warned.length && !bad.length,
    detail: warned.length ? `Possible FCA warning: ${warned[0]!.title} (${warned[0]!.url})` : bad.length ? `Possible problem report: ${bad[0]!.title} (${bad[0]!.url})` : warn === null || rep === null ? "The warnings search couldn't be completed" : "No match in an FCA warning or scam report search" });
  checks.push({ label: "Independent reviews or press", ok: good.length > 0, detail: good.length ? good.slice(0, 2).map((h) => new URL(h.url).hostname.replace(/^www\./, "")).join(", ") : "None found" });
  const passed = checks.every((c) => c.ok);
  if (financial) checks.push({ label: "FCA authorisation", ok: false, detail: "Not checked automatically. Look the firm up on the Financial Services Register before you trust it." });
  return { status: passed && !financial ? "verified" : "review", company, company_number: number, checks, complete: warn !== null && rep !== null && home !== null };
}
const siteMatch = (url: string, site: string) => { try { const h = new URL(url).hostname.toLowerCase(); return h === site || h.endsWith(`.${site}`); } catch { return false; } };
export { siteMatch };
