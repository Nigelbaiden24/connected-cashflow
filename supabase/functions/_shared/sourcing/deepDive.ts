// The sourcing pass for one category:
//   1. searches inside well-known platforms and inside specialist ones, a different few each time;
//   2. searches the open web for companies beyond those lists;
//   3. checks every unfamiliar company (verify.ts) and drops pages from any that aren't approved;
//   4. opens the listing pages in full, then follows index pages through to individual listings.
// The AI only ever sees pages that got through step 3.
import { meteredFetch } from "../metered.ts";
import { builtIn, DIRECTORY, FINANCIAL, isNoise, rotate, SITE_TERM, siteOf } from "./directory.ts";
import { type Check, getText, type Hit, siteMatch, verifySite } from "./verify.ts";

export interface SiteCheck { site: string; status: "known" | "trusted" | "verified" | "review" | "blocked"; company: string | null; checks: Check[] }
export interface Page { url: string; title: string; image: string | null; text: string; full: boolean; site: string }
export interface DiveRecord { url: string; type: "search" | "scrape"; query?: string; scrapedAt: string; status: "success" | "error"; contentLength: number; error?: string }
export interface Dive { pages: Page[]; records: DiveRecord[]; checks: Record<string, SiteCheck>; held: string[] }
interface Cand extends Hit { image: string | null; site: string }
export interface DiveOptions { category: string; subCategory?: string | null; subs: string[]; openQueries: string[]; thorough: boolean; turn?: number }

const FN = "opportunity-research", API = "https://api.firecrawl.dev/v1", RECHECK = 90 * 86_400_000;
const LIST = /(lots?|items?|listings?|products?|propert(?:y|ies)|for-sale|auctions?|invest|opportunit|offers?|deals?|campaigns?|pitch|raise|shop|watch(?:es)?|wine|whisky|casks?|details?|companies|businesses|buy|sale)([/_-]|$)|\/\d{4,}|-\d{5,}/i;
const NOT_LIST = /(^|[/_-])(blog|news|guides?|articles?|press|about|careers|jobs|terms|privacy|help|faqs?|login|sign-?in|register|author|tags?|insights?|research|podcast|cookies?|contact|basket|cart|account|valuations?|sold|results)([/_.-]|$)/i;

/** How likely an address is to be a listing. Below zero is skipped. */
export function listingScore(url: string): number {
  let p: string; try { p = new URL(url).pathname; } catch { return -9; }
  if (NOT_LIST.test(p)) return -3;
  const depth = p.split("/").filter(Boolean).length;
  return (LIST.test(p) ? 2 : 0) + (/\d{4,}/.test(p) ? 2 : 0) + Math.min(depth, 3) * 0.5 - (depth === 0 ? 2 : 0);
}

/** Follows robots.txt: a page it closes to automated readers is not opened. */
export function robotsAllows(txt: string, path: string): boolean {
  let mine = false, inAgents = false; const rules: [boolean, string][] = [];
  for (const raw of txt.split(/\r?\n/)) {
    const m = raw.replace(/#.*/, "").match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i); if (!m) continue;
    const k = m[1]!.toLowerCase(), v = m[2]!;
    if (k === "user-agent") { mine = (inAgents && mine) || v === "*"; inAgents = true; continue; }
    inAgents = false;
    if (mine && v && (k === "allow" || k === "disallow")) rules.push([k === "allow", v]);
  }
  let best = -1, ok = true;
  for (const [allow, rule] of rules) {
    const re = new RegExp(`^${rule.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*+/g, ".*").replace(/\$$/, "$").replace(/\$(?!$)/g, "\\$")}`);
    if (re.test(path) && (rule.length > best || (rule.length === best && allow))) { best = rule.length; ok = allow; }
  }
  return ok;
}

async function call(path: string, body: unknown, key: string): Promise<any | null> {
  try {
    const r = await meteredFetch(FN, `${API}/${path}`, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(40_000), body: JSON.stringify(body) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

export async function deepDive(sb: any, key: string, o: DiveOptions): Promise<Dive> {
  const turn = o.turn ?? Math.floor(Date.now() / 10_800_000), records: DiveRecord[] = [], checks: Record<string, SiteCheck> = {}, held: string[] = [];
  const size = o.thorough ? { major: 4, specialist: 4, open: 4, verify: 6, pages: 12, follow: 6 } : { major: 2, specialist: 2, open: 2, verify: 3, pages: 7, follow: 3 };
  const list = DIRECTORY[o.category] ?? { major: [], specialist: [] };

  const { data: saved } = await sb.from("sourcing_sites").select("site,status,company,company_number,checks,categories,checked_at").limit(5000);
  const known = new Map<string, any>((saved ?? []).map((r: any) => [r.site, r]));
  const blocked = (s: string) => known.get(s)?.status === "blocked";
  const grown = [...known.values()].filter((r) => ["trusted", "verified"].includes(r.status) && r.categories?.includes(o.category)).map((r) => r.site as string);

  const log = (type: "search" | "scrape", url: string, n: number, query?: string, error?: string) => records.push({ type, url, query, scrapedAt: new Date().toISOString(), status: error ? "error" : "success", contentLength: n, error });
  const search = async (query: string, limit = 8): Promise<Cand[] | null> => {
    const j = await call("search", { query, limit }, key);
    log("search", `${API}/search`, (j?.data ?? []).length, query, j ? undefined : "The search didn't complete");
    return j ? (j.data ?? []).flatMap((r: any) => { const url = r.url ?? r.metadata?.sourceURL, site = url && siteOf(url); return site ? [{ title: String(r.title ?? ""), url, description: String(r.description ?? ""), image: r.metadata?.ogImage ?? null, site }] : []; }) : null;
  };

  // 1 and 2: search inside platforms, then the open web.
  const topic = o.subCategory || rotate(o.subs, 1, turn)[0] || "", term = SITE_TERM[o.category] ?? "for sale price";
  const sites = [...rotate(list.major.filter((s) => !blocked(s)), size.major, turn), ...rotate([...new Set([...grown, ...list.specialist])].filter((s) => !blocked(s)), size.specialist, turn)];
  const found = await Promise.all([...[...new Set(sites)].map((s) => search(`site:${s} ${topic} ${term}`.replace(/\s+/g, " "), 6)), ...rotate(o.openQueries, size.open, turn).map((q) => search(q, 10))]);
  const cands: Cand[] = [], seen = new Set<string>();
  for (const c of found.flatMap((x) => x ?? [])) if (/^https:/.test(c.url) && !isNoise(c.site) && !blocked(c.site) && !seen.has(c.url) && listingScore(c.url) >= 0) { seen.add(c.url); cands.push(c); }

  // 3: who is behind each site?
  const unfamiliar = new Map<string, Cand[]>();
  for (const c of cands) {
    const k = known.get(c.site);
    if (k?.status === "trusted" || (k?.status === "verified" && !builtIn(c.site) && Date.now() - Date.parse(k.checked_at) < RECHECK)) checks[c.site] = { site: c.site, status: k.status, company: k.company, checks: k.checks ?? [] };
    else if (builtIn(c.site)) checks[c.site] = { site: c.site, status: "known", company: null, checks: [] };
    else if (k?.status === "review" && Date.now() - Date.parse(k.checked_at) < RECHECK) held.push(c.site);
    else unfamiliar.set(c.site, [...(unfamiliar.get(c.site) ?? []), c]);
  }
  const toCheck = [...unfamiliar.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, size.verify);
  await Promise.all(toCheck.map(async ([site, cs]) => {
    try {
      const v = await verifySite(site, cs.map((c) => `${c.title} ${c.description}`).join(" "), (q) => search(q, 6), FINANCIAL.has(o.category));
      checks[site] = { site, status: v.status, company: v.company, checks: v.checks };
      if (v.status === "review") held.push(site);
      const prior = known.get(site);
      const row = { status: v.status, company: v.company, company_number: v.company_number, checks: v.checks, example_url: cs[0]!.url, categories: [...new Set([...(prior?.categories ?? []), o.category])],
        checked_at: new Date(v.complete ? Date.now() : Date.now() - RECHECK + 86_400_000).toISOString(), updated_at: new Date().toISOString() }; // an unfinished check is tried again after a day
      // Never overwrites a decision an admin made while this was running.
      if (prior) await sb.from("sourcing_sites").update(row).eq("site", site).in("status", ["verified", "review"]);
      else await sb.from("sourcing_sites").upsert({ site, ...row }, { onConflict: "site", ignoreDuplicates: true });
    } catch (e) { console.warn("[sourcing] check failed", site, e); held.push(site); }
  }));
  const approved = (s: string) => ["known", "trusted", "verified"].includes(checks[s]?.status ?? "");

  // 4: open listings in full. At most three pages from one site, so no platform crowds out the rest.
  const robots = new Map<string, Promise<string>>();
  const allowed = async (url: string) => { const u = new URL(url); if (!robots.has(u.origin)) robots.set(u.origin, getText(`${u.origin}/robots.txt`, 200_000, 6_000).then((r) => r?.text ?? "")); return robotsAllows(await robots.get(u.origin)!, u.pathname + u.search); };
  const open = async (c: Cand): Promise<{ page: Page; links: string[] }> => {
    const thin = { page: { url: c.url, title: c.title, image: c.image, text: `${c.title}. ${c.description}`, full: false, site: c.site }, links: [] };
    if (!(await allowed(c.url))) { log("scrape", c.url, 0, undefined, "The site doesn't allow automated reading"); return thin; }
    const j = await call("scrape", { url: c.url, formats: ["markdown", "links"], onlyMainContent: true }, key), md = j?.data?.markdown;
    if (typeof md !== "string" || md.length < 150) { log("scrape", c.url, 0, undefined, "The page couldn't be read"); return thin; }
    log("scrape", c.url, md.length);
    const text = md.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\n{3,}/g, "\n\n").slice(0, 7_000);
    return { page: { ...thin.page, title: j.data.metadata?.title ?? c.title, image: j.data.metadata?.ogImage ?? c.image, text, full: true }, links: (j.data.links ?? []).filter((l: unknown): l is string => typeof l === "string") };
  };
  const per = new Map<string, number>(), pick = cands.filter((c) => approved(c.site)).sort((a, b) => listingScore(b.url) - listingScore(a.url))
    .filter((c) => { const n = per.get(c.site) ?? 0; per.set(c.site, n + 1); return n < (o.thorough ? 3 : 2); }).slice(0, size.pages);
  const first = await Promise.all(pick.map(open));
  // An index page links to many listings on its own site: follow a few through.
  const next: Cand[] = [];
  for (const f of first) {
    const kids = [...new Set(f.links.map((l) => l.split("#")[0]!))].filter((l) => /^https:/.test(l) && siteMatch(l, f.page.site) && !seen.has(l) && listingScore(l) >= 4);
    if (kids.length < 4) continue;
    for (const url of kids.slice(0, 2)) { seen.add(url); next.push({ url, title: "", description: "", image: null, site: f.page.site }); }
  }
  const second = await Promise.all(next.slice(0, size.follow).map(open));
  const pages = [...first, ...second].map((x) => x.page).filter((p) => p.full || p.text.length > 60);
  return { pages, records, checks, held: [...new Set(held)] };
}

/** The pages as one text for the AI, with a fair share for each page. */
export function diveText(pages: Page[], max = 70_000): string {
  const each = Math.max(1_500, Math.floor(max / Math.max(1, pages.length)));
  return pages.map((p) => `### PAGE ${p.url}\nTitle: ${p.title}\nImage: ${p.image ?? "none"}${p.full ? "" : "\n(Search summary only: the page itself was not opened.)"}\n${p.text.slice(0, each)}`).join("\n\n");
}

/** True when a price's main figure really is on that site's pages. Stops an invented price getting through. */
export function priceOnPage(price: string, url: string, pages: Page[]): boolean {
  const nums = [...price.matchAll(/\d[\d,. ]*\d|\d/g)].map((m) => m[0].replace(/[, ]/g, "").replace(/\.0+$/, "")); if (!nums.length) return true;
  // If the listing itself was opened, the price must be there. Otherwise it may be on a catalogue page of the same site.
  const site = siteOf(url), bare = (u: string) => u.split("#")[0]!.replace(/\/$/, ""), own = pages.filter((p) => p.full && bare(p.url) === bare(url));
  const text = (own.length ? own : pages.filter((p) => p.site === site)).map((p) => p.text).join(" ").replace(/(\d)[, ](?=\d{3})/g, "$1");
  return nums.every((n) => new RegExp(`(^|[^\\d.])${n.replace(/\./g, "\\.")}(?!\\d)`).test(text));
}
