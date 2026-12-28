// Where the FlowPulse Agent and the scraper meet. The scraper finds in bulk, the agent judges what it finds, and both
// write to one queue of deals. Ported from the RecRoute Agent: the platform finder and sourced documents.
// Verdicts are worked out here from prices checked against pages that were really read, never taken on the AI's word.
import { builtIn, FINANCIAL, siteOf } from "./sourcing/directory.ts";
import { clean, HYPE, money, NOTICE, numbersIn, publicHttps, type Block, type DealDoc } from "./dealPackage/content.ts";
import { pct, priceRange, type Basis, type Comp } from "./dealPackage/finance.ts";
import { toPdf } from "./dealPackage/pdf.ts";
import { toDocx } from "./dealPackage/word.ts";
import { PricingPaused, priceSavedDeal } from "./opportunityPricing.ts";
import { cryptoLabel } from "./cryptoExpert.ts";
import { MARKET_NAMES, marketLabel } from "./marketsExpert.ts";
import type { ExpertSession } from "./investmentExpert.ts";
import { intelLabel } from "./intelligence/desk.ts";
import { officialLabel } from "./officialData.ts";
import { africaLabel } from "./africa/desk.ts";
import { labLabel } from "./lab/desk.ts";
import { xrayLabel } from "./xray/desk.ts";
import { analyseSavedDeal } from "./strategy/analyse.ts";
import { cioLabel } from "./cio/desk.ts";

/** The categories the scraper can search. */
export const SCAN_CATEGORIES = ["real_estate", "overseas_property", "land", "rent_to_rent", "rent_to_sa", "commodities", "alternatives", "esg", "fractional_pe_vc", "private_market_platforms", "capital_protected_notes", "thematics_packaged", "copy_trading", "royalties", "businesses", "mini_bonds", "timepieces", "fine_wine", "art", "collectibles", "luxury_assets", "entertainment_finance", "insurance_investments", "sports_investments"];
const VENUES: Record<string, (s: string, place: string, year: number) => string> = {
  auction: (s, p) => `${s} specialist auction house online bidding ${p}`, marketplace: (s, p) => `${s} online marketplace verified sellers ${p}`,
  price_data: (s) => `${s} sold prices database auction results archive`, dealer: (s, p) => `independent ${s} specialist dealer ${p}`,
  private_sale: (s, p) => `${s} private sales broker off-market consignment ${p}`, newcomer: (s, _p, y) => `new ${s} trading platform launched ${y}`,
  service: (s, p) => `${s} independent authentication valuation storage service ${p}`,
};
const NOT_A_VENUE = /(^|\.)(wikipedia\.org|youtube\.com|facebook\.com|instagram\.com|x\.com|twitter\.com|tiktok\.com|pinterest\.[a-z.]+|linkedin\.com|reddit\.com|quora\.com|medium\.com)$/i;
export const DOC_KINDS: Record<string, string> = { market_briefing: "Market briefing", acquisition_memo: "Acquisition memo", due_diligence: "Due diligence report", platform_review: "Platform review", pricing_note: "Pricing note", sale_strategy: "Sale strategy", other: "Research paper" };

const fn = (name: string, description: string, properties: Record<string, unknown>, required: string[]) => ({ type: "function", function: { name, description, parameters: { type: "object", properties, required, additionalProperties: false } } });
const str = { type: "string" }, list = (max: number) => ({ type: "array", maxItems: max, items: str });
export const DESK_TOOLS = [
  fn("deal_flow", "The shared queue of deals the scraper and you have found. to_assess: no verdict yet. assessed: waiting for the administrator. drafts: saved by you, not published.", { stage: { type: "string", enum: ["to_assess", "assessed", "drafts"] }, category: { type: "string", enum: SCAN_CATEGORIES }, limit: { type: "integer", minimum: 1, maximum: 20 } }, ["stage"]),
  fn("run_scan", "Start the scraper on one to three categories. It searches known platforms and the open web in bulk, reads listings, checks sellers and adds finds to the queue in a few minutes. Uses credits. Use it only when the administrator asks to find, scan or source deals, once per request.", { categories: { type: "array", minItems: 1, maxItems: 3, items: { type: "string", enum: SCAN_CATEGORIES } } }, ["categories"]),
  fn("assess_deal", "Record your verdict on one deal in the queue. Give comparables only from pages you opened with read_web_page, with the page address. The price range is worked out from them, and a pursue verdict is lowered to hold if the evidence doesn't support it.", {
    deal_id: str, verdict: { type: "string", enum: ["pursue", "hold", "reject"] }, summary: { type: "string", description: "Two sentences at most" }, reasons: list(5), missing: { ...list(6), description: "What must be confirmed before buying" }, red_flags: list(5),
    comparables: { type: "array", maxItems: 12, items: { type: "object", required: ["item", "price", "basis", "url"], properties: { item: str, price: { type: "number", minimum: 0 }, currency: str, date: { type: "string", description: "YYYY, YYYY-MM or YYYY-MM-DD" }, basis: { type: "string", enum: ["sold", "hammer", "dealer", "asking"] }, url: str } } },
  }, ["deal_id", "verdict", "summary", "reasons", "comparables"]),
  fn("find_price", "Research the real price of a deal in the queue or in FlowPulse that has none, and save it with its evidence. Reads the item's own page, then confirms comparable sales on other sites. Saves no price if the evidence isn't there. Uses credits: up to about 8 page reads and 2 AI calls. Four deals at most per request.", { deal_id: str }, ["deal_id"]),
  fn("analyse_strategy", "Work out the different ways to make money from a deal, the likely yearly return of each in a low, middle and high case, the highest price that still reaches the administrator's targets, and the case for and against. Saves it on the deal. Returns the saved analysis if there is a recent one. Needs a price. Uses credits: about 3 searches, 5 page reads and 2 AI calls. Three new analyses at most per request.", { deal_id: str, again: { type: "boolean", description: "Redo it, after the price or facts changed" } }, ["deal_id"]),
  fn("find_platforms", "Find auctions, marketplaces, dealers, brokers, price databases and new platforms for a subject, and say which ones the scraper already uses. Results are unchecked leads.", { subject: str, kinds: { type: "array", minItems: 1, maxItems: 3, items: { type: "string", enum: Object.keys(VENUES) } }, region: str }, ["subject", "kinds"]),
  fn("write_document", "Write a sourced document, saved as PDF and Word. Use it when the administrator asks for a report, memo or briefing that isn't a deal folder. Cite only pages opened in this conversation.", {
    kind: { type: "string", enum: Object.keys(DOC_KINDS) }, title: str, subtitle: str, sources: { ...list(20), description: "Addresses of the pages used" },
    sections: { type: "array", minItems: 2, maxItems: 12, items: { type: "object", required: ["heading"], properties: { heading: str, paragraphs: list(6), bullets: list(10), table: { type: "object", required: ["head", "rows"], properties: { head: list(6), rows: { type: "array", maxItems: 25, items: list(6) } } } } } },
  }, ["kind", "title", "sections", "sources"]),
];
export const DESK_NAMES = new Set(DESK_TOOLS.map((t) => t.function.name));

export const DESK_BRIEF = `
YOU AND THE SCRAPER ARE ONE SYSTEM
The scraper is your bulk search. It finds listings across many platforms; you decide which deserve money and attention. Both of you write to one queue of deals, which the administrator sees beside this conversation.
- Our focus is timepieces (watches), luxury_assets (handbags, signed jewellery) and collectibles (cards). If asked to scan without a category, use these three.
- "Find", "scan" or "source" across a whole category: look at deal_flow first, because suitable finds may already be waiting. If they're too few or old, use run_scan. Say it takes a few minutes and that finds appear under Deals. Don't wait for it or guess at its results.
- One specific item, a narrow brief or a deal needed now: search it yourself with web_research, then save_deal.
- "Assess", "judge" or "which are best": for each deal, read its listing, find real sales, then call assess_deal. Three deals at most per request, best prospects first. Pursue means the evidence supports buying at this price. Hold means something important is missing. Reject means overpriced, unproven or unsafe.
- No deal is priced by guesswork. If one has no stated price, use find_price before assess_deal. If find_price finds no price, say why and give a hold or reject verdict. Never quote a typical or average figure as a price.
- Every deal needs a strategy analysis. The scraper does it for its best finds and save_deal does it for yours. For any other, call analyse_strategy before assess_deal. Lead your answer with the best route, its low, middle and high yearly return, the highest price worth paying, and why it is or isn't a good investment, with the evidence. Then give the runner-up route. Use its figures exactly.
- The administrator wants deals that reach an average or above-average return. Rank by that. If a deal falls short, say so, and say what price or proof would change it. Never stretch a figure to reach the target.
- Verdicts don't publish anything. After pursue, propose approve_pending_item. After reject, propose reject_pending_item. Build the folder once a deal is approved, or straight away for a deal you saved yourself.
- Good sources you discover make the scraper better. Use find_platforms, check the promising ones, then propose set_sourcing_site as trusted with the categories to search.`;

const LABEL: Record<string, (a: any) => string> = {
  web_research: (a) => `Searched: ${(a?.queries ?? []).slice(0, 3).map((q: unknown) => String(q).slice(0, 70)).join("; ")}`, read_web_page: (a) => `Read ${siteOf(String(a?.url ?? "")) ?? "a page"}`,
  buying_plan: (a) => `Planned a search: ${String(a?.item ?? "").slice(0, 60)}`, price_check: () => "Compared sale prices", project_returns: () => "Worked out costs and returns", save_market_pick: (a) => `Saved ${String(a?.code ?? "a pick").slice(0, 40)} for approval`, save_deal: (a) => `Saved ${String(a?.title ?? "a deal").slice(0, 80)}`, create_deal_folder: () => "Started a deal folder",
  deal_flow: () => "Looked through the deal queue", run_scan: (a) => `Started a scan: ${(a?.categories ?? []).join(", ").replace(/_/g, " ")}`, assess_deal: () => "Recorded a verdict", find_price: () => "Researched a price", analyse_strategy: () => "Compared ways to make a return", find_platforms: (a) => `Looked for platforms: ${String(a?.subject ?? "").slice(0, 60)}`,
  write_document: (a) => `Wrote ${String(a?.title ?? "a document").slice(0, 80)}`, platform_status: () => "Checked platform status", ai_usage: () => "Checked AI usage", query_table: (a) => `Looked up ${String(a?.table ?? "records").replace(/_/g, " ")}`,
  count_rows: (a) => `Counted ${String(a?.table ?? "records").replace(/_/g, " ")}`, find_users: () => "Searched users",
};
export const stepLabel = (name: string, args: any) => { try { return MARKET_NAMES.has(name) ? marketLabel(name, args) : LABEL[name]?.(args) ?? intelLabel(name, args) ?? officialLabel(name, args) ?? xrayLabel(name, args) ?? labLabel(name, args) ?? africaLabel(name, args) ?? cioLabel(name) ?? cryptoLabel(name, args) ?? name.replace(/_/g, " "); } catch { return name.replace(/_/g, " "); } };

const lines = (v: unknown, n: number, max = 300) => (Array.isArray(v) ? v : []).map((x) => clean(x).slice(0, max)).filter(Boolean).slice(0, n);
const uuid = (v: unknown) => /^[0-9a-f-]{36}$/i.test(String(v));
export type Verdict = "pursue" | "hold" | "reject";

/** The evidence decides how far a pursue can stand. Returns the reasons it was lowered, if any. */
export function verdictLimits(x: { price: number; estimated: boolean; comps: Comp[]; currency: string; site: string | undefined; financial: boolean; flags: number }): string[] {
  const r = priceRange(x.comps, x.currency), out: string[] = [];
  if (!(x.price > 0) || x.estimated) out.push("The listing doesn't state a price.");
  if (x.comps.length < 3 || !x.comps.some((c) => c.basis === "sold" || c.basis === "hammer")) out.push("Fewer than three comparable prices, with a completed sale among them, could be confirmed.");
  else if (r && x.price > r.high) out.push("The price is above the range of comparable sales.");
  if (x.site === "review" || x.site === "blocked") out.push("The website selling it hasn't been approved.");
  if (x.financial && x.site !== "trusted") out.push("This may be a regulated investment. Its FCA position needs checking first.");
  if (x.flags) out.push("Red flags were found.");
  return out;
}

export class Desk {
  private scanned = false; private verdicts = 0; private documents = 0; private priced = 0; private analysed = 0;
  constructor(private sb: any, private auth: string, private userId: string, private session: ExpertSession, private conversation: string | null) {}

  async run(name: string, a: any): Promise<any> {
    switch (name) {
      case "deal_flow": return await this.flow(a);
      case "run_scan": return await this.scan(a);
      case "assess_deal": return await this.assess(a);
      case "find_price": return await this.price(a);
      case "analyse_strategy": return await this.strategy(a);
      case "find_platforms": return await this.platforms(a);
      case "write_document": return await this.document(a);
    }
    return { error: `Unknown tool ${name}` };
  }

  private async flow(a: any) {
    const n = Math.min(20, Math.max(1, Number(a?.limit) || 10));
    if (a?.stage === "drafts") {
      let q = this.sb.from("opportunity_products").select("id,title,category,price,price_currency,product_details,created_at").eq("source", "agent").eq("status", "draft");
      if (a.category) q = q.eq("category", a.category);
      const { data, error } = await q.order("created_at", { ascending: false }).limit(n);
      if (error) return { error: error.message };
      for (const d of data ?? []) this.session.meet(String(d.product_details?.source_url ?? ""));
      return { deals: (data ?? []).map((d: any) => ({ deal_id: d.id, title: d.title, category: d.category, price: money(Number(d.price), d.price_currency ?? "GBP"), listing: d.product_details?.source_url, website: d.product_details?.source_check?.status, verdict: d.product_details?.assessment?.verdict ?? null })) };
    }
    const { data, error } = await this.sb.from("pipeline_pending_items").select("id,title,source_url,summary,ai_score,enriched_payload,assessment,created_at").eq("status", "pending").eq("target_table", "opportunity_products").order("created_at", { ascending: false }).limit(200);
    if (error) return { error: error.message };
    const rows = ((data ?? []) as any[]).filter((d) => (a?.stage === "assessed") === !!d.assessment && (!a?.category || d.enriched_payload?.category_key === a.category)).sort((x, y) => Number(y.ai_score ?? 0) - Number(x.ai_score ?? 0));
    for (const d of rows.slice(0, n)) this.session.meet(String(d.source_url ?? ""));
    return { waiting: rows.length, deals: rows.slice(0, n).map((d) => { const e = d.enriched_payload ?? {}; return { deal_id: d.id, title: d.title, category: e.category_key, price: e.price ? `${money(Number(e.price), e.currency ?? "GBP")}${e.price_is_estimated ? " (estimate, not stated)" : ""}` : "none confirmed yet, use find_price", listing: d.source_url, website: e.source_check?.status ?? "unknown", found: String(d.created_at).slice(0, 10), summary: String(d.summary ?? "").slice(0, 160), ...(d.assessment ? { verdict: d.assessment.verdict, why: d.assessment.summary } : {}) }; }) };
  }

  private async scan(a: any) {
    const categories = [...new Set((a?.categories ?? []) as string[])].filter((c) => SCAN_CATEGORIES.includes(c)).slice(0, 3);
    if (!categories.length) return { error: "Choose one to three categories." };
    if (this.scanned) return { error: "A scan has already been started for this request." };
    const { data: live } = await this.sb.from("pipeline_runs").select("id,started_at").eq("status", "running").gte("started_at", new Date(Date.now() - 10 * 60_000).toISOString()).limit(1);
    if (live?.length) return { error: "A scan is already running. Its finds will appear under Deals in a few minutes." };
    const since = new Date().toISOString();
    const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/run-data-pipeline`, { method: "POST", headers: { Authorization: this.auth, apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "", "Content-Type": "application/json" }, body: JSON.stringify({ source: "opportunity-research", triggered_by: "agent", categories }) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || out?.ok === false) return { error: out?.error ?? "The scraper didn't answer." };
    if (!out?.queued) return { error: "The scraper has no opportunity-research source set up." };
    this.scanned = true;
    return { scan: { categories, since }, note: "Running in the background for a few minutes. Finds go to the queue unassessed. You can't see them in this reply." };
  }

  private async price(a: any) {
    if (!uuid(a?.deal_id)) return { error: "Give a deal_id from deal_flow." };
    if (this.priced >= 4) return { error: "Four prices have been researched for this request. Ask the administrator before doing more." };
    this.priced++;
    try {
      const r = await priceSavedDeal(this.sb, "admin-agent", a.deal_id);
      if ("error" in r) return r;
      const p = r.result; for (const e of p.evidence) this.session.meet(e.url);
      return { deal_id: r.id, title: r.title, price: p.price === null ? null : money(p.price, p.currency), ...(p.low && p.high && p.high > p.low ? { range: `${money(p.low, p.currency)} to ${money(p.high, p.currency)}` } : {}), basis: p.basis, why: p.rationale, listing: p.listing, as_written: p.original, ...(r.kept ? { note: "The price already proven was kept." } : {}),
        evidence: p.evidence.map((e) => ({ item: e.item, price: money(e.price, e.currency), kind: e.basis, date: e.date || "not given", url: e.url })) };
    } catch (e) { if (e instanceof PricingPaused) return { error: `${e.message} No price was saved.` }; throw e; }
  }

  async strategy(a: any) {
    if (!uuid(a?.deal_id)) return { error: "Give a deal_id from deal_flow." };
    const { data: have } = await this.sb.from("deal_strategies").select("analysis,updated_at").eq("deal_id", a.deal_id).maybeSingle();
    let x = !a.again && have && Date.now() - Date.parse(have.updated_at) < 30 * 86_400_000 ? have.analysis : null;
    if (!x) {
      if (this.analysed >= 3) return { error: "Three analyses have been done for this request. Ask the administrator before doing more." };
      this.analysed++;
      try { const r = await analyseSavedDeal(this.sb, "admin-agent", a.deal_id); if ("error" in r) return r; x = r.analysis; }
      catch (e) { if (e instanceof PricingPaused) return { error: `${e.message} Nothing was saved.` }; throw e; }
    }
    for (const s of x.sources ?? []) this.session.meet(s.url);
    const gbp = (n: number | null | undefined) => (n ? money(n, "GBP") : null);
    return { analysed: true, deal_id: a.deal_id, result: x.headline, rating: x.rating, targets: `${x.targets.average}% average, ${x.targets.above}% above average, a year after costs`, price: gbp(x.price), warnings: x.warnings, case_for: x.case_for, case_against: x.case_against, confirm: x.confirm,
      routes: x.options.map((o: any) => ({ route: o.name, best: o.key === x.best, rating: o.rating, years: o.years, a_year: o.cases.map((c: any) => `${c.name} ${pct(c.annual)}`).join(", ") || undefined, middle_profit: o.cases[1] ? money(o.cases[1].net, "GBP") : undefined, break_even_sale: gbp(o.break_even) ?? undefined, highest_price_for_average: gbp(o.max_price?.average) ?? undefined, highest_price_for_above: gbp(o.max_price?.above) ?? undefined, missing: o.missing, why: x.explained.find((e: any) => e.key === o.key)?.why })),
      sources: (x.sources ?? []).map((s: any) => s.url) };
  }

  private async assess(a: any) {
    if (!uuid(a?.deal_id) || !["pursue", "hold", "reject"].includes(a?.verdict)) return { error: "Give a deal_id from deal_flow and a verdict." };
    if (this.verdicts >= 5) return { error: "Five verdicts have been recorded for this request. Ask the administrator before doing more." };
    const { data: item } = await this.sb.from("pipeline_pending_items").select("id,title,source_url,enriched_payload,status").eq("id", a.deal_id).maybeSingle();
    const { data: deal } = item ? { data: null } : await this.sb.from("opportunity_products").select("id,title,category,price,price_currency,product_details,status").eq("id", a.deal_id).maybeSingle();
    if (!item && !deal) return { error: "That deal isn't in the queue." };
    if (item && item.status !== "pending") return { error: `That deal has already been ${item.status}.` };
    const e = item ? item.enriched_payload ?? {} : deal.product_details ?? {}, price = Number(item ? e.price : deal.price) || 0, currency = String((item ? e.currency : deal.price_currency) ?? "GBP"), listing = item ? item.source_url : e.source_url;
    const estimated = item ? e.price_is_estimated === true : e.price_basis !== undefined && !["source_stated", "admin_entered"].includes(e.price_basis);
    // A comparable counts only if its page was opened here and carries that exact price. The item's own listing never does.
    const given = (a.comparables ?? []) as any[], seen = new Set<string>();
    const comps = given.flatMap((c): (Comp & { url: string })[] => {
      const url = publicHttps(c?.url), text = url && this.session.pageText(url), p = Number(c?.price), key = `${url}|${p}|${c?.date ?? ""}`;
      if (!url || !text || url === listing || !(p > 0) || !numbersIn(text).has(String(p)) || seen.has(key) || !["sold", "hammer", "dealer", "asking"].includes(c?.basis)) return [];
      seen.add(key);
      return [{ item: clean(c.item).slice(0, 120), price: p, currency: /^[A-Z]{3}$/.test(String(c.currency)) ? c.currency : currency, date: String(c.date ?? "").slice(0, 10), basis: c.basis as Basis, source: 0, url }];
    });
    const range = priceRange(comps, currency), flags = lines(a.red_flags, 5), site = e.source_check?.status as string | undefined;
    const limits = verdictLimits({ price, estimated, comps: comps.filter((c) => c.currency === currency), currency, site, financial: FINANCIAL.has(String(item ? e.category_key : deal.category)), flags: flags.length });
    const { data: plan } = await this.sb.from("deal_strategies").select("rating").eq("deal_id", a.deal_id).maybeSingle();
    if (!plan) limits.push("Its ways of making a return haven't been analysed."); else if (plan.rating === "below") limits.push("No proven route reaches the target return."); else if (plan.rating === "unproven") limits.push("Its return couldn't be proven.");
    const verdict: Verdict = a.verdict === "pursue" && limits.length ? "hold" : a.verdict;
    const assessment = { verdict, ...(verdict !== a.verdict ? { lowered: limits } : {}), summary: clean(a.summary).slice(0, 400), reasons: lines(a.reasons, 5), missing: lines(a.missing, 6), red_flags: flags, price, currency, comps,
      ...(range ? { range: { low: range.low, mid: range.mid, high: range.high, confidence: range.confidence, notes: range.notes }, ...(price ? { against_middle: pct(price / range.mid - 1) } : {}) } : {}), conversation_id: this.conversation, at: new Date().toISOString() };
    const { data: saved, error } = item ? await this.sb.from("pipeline_pending_items").update({ assessment }).eq("id", item.id).eq("status", "pending").select("id")
      : await this.sb.from("opportunity_products").update({ product_details: { ...e, assessment } }).eq("id", deal.id).select("id");
    if (error || !saved?.length) return { error: error?.message ?? "The verdict wasn't saved." };
    this.verdicts++;
    return { assessed: true, deal_id: a.deal_id, title: (item ?? deal).title, verdict, ...(verdict !== a.verdict ? { lowered_from: a.verdict, because: limits } : {}), confirmed_comparables: comps.length, dropped_comparables: given.length - comps.length, range: range && { low: money(range.low, currency), middle: money(range.mid, currency), high: money(range.high, currency), confidence: range.confidence }, price: price ? money(price, currency) : null };
  }

  private async platforms(a: any) {
    const subject = clean(a?.subject).slice(0, 80), kinds = ((a?.kinds ?? []) as string[]).filter((k) => VENUES[k]).slice(0, 3), place = clean(a?.region).slice(0, 40) || "UK";
    if (!subject || !kinds.length) return { error: "Give a subject and at least one kind of platform." };
    const found = await Promise.all(kinds.map((k) => this.session.search(VENUES[k]!(subject, place, new Date().getFullYear()), 8))), rows = new Map<string, any>();
    for (let i = 0; i < 8; i++) found.forEach((l, k) => { const h = l?.[i], site = h && publicHttps(h.url) && siteOf(h.url); if (!site || NOT_A_VENUE.test(site) || rows.has(site) || rows.size >= 18) return; this.session.meet(h!.url); rows.set(site, { site, name: h!.title.split(/\s+[|–—-]\s+/)[0]!.slice(0, 70), kind: kinds[k], url: h!.url, about: h!.description.slice(0, 150) }); });
    if (!rows.size) return { platforms: [], note: found.every((l) => l === null) ? "The search service didn't answer, or today's limit is used up." : "Nothing came back. Try different words." };
    const { data } = await this.sb.from("sourcing_sites").select("site,status").in("site", [...rows.keys()]), known = new Map<string, string>((data ?? []).map((s: any) => [s.site, s.status]));
    return { platforms: [...rows.values()].map((p) => ({ ...p, scraper: known.get(p.site) ?? (builtIn(p.site) ? "already searched" : "new") })), note: "Unchecked leads. Read a site before recommending it." };
  }

  private async document(a: any) {
    const title = clean(a?.title).slice(0, 140), kind = DOC_KINDS[a?.kind] ? a.kind as string : "other"; if (title.length < 4) return { error: "Give the document a title." };
    if (this.documents >= 2) return { error: "Two documents have been written for this request." };
    const sources = [...new Set(((a?.sources ?? []) as unknown[]).map(publicHttps).filter((u): u is string => !!u))], unread = sources.filter((u) => !this.session.pageText(u));
    if (!sources.length || unread.length) return { error: unread.length ? `Open these pages with read_web_page before citing them: ${unread.slice(0, 5).join(", ")}` : "Cite at least one page you opened." };
    const blocks: Block[] = [];
    for (const s of (a.sections ?? []).slice(0, 12)) {
      const body: Block[] = lines(s?.paragraphs, 6, 1500).map((text): Block => ({ t: "p", text })), items = lines(s?.bullets, 10, 400), head = lines(s?.table?.head, 6, 60);
      if (items.length) body.push({ t: "ul", items });
      const rows = ((s?.table?.rows ?? []) as unknown[][]).slice(0, 25).map((r) => head.map((_, i) => clean(r?.[i]).slice(0, 200)));
      if (head.length > 1 && rows.length) body.push({ t: "table", head, rows, widths: head.map(() => 100 / head.length) });
      if (body.length) blocks.push({ t: "h", text: clean(s.heading).slice(0, 120) }, ...body);
    }
    if (!blocks.length) return { error: "The sections are empty." };
    const hype = JSON.stringify([title, a.subtitle, blocks]).match(HYPE); if (hype) return { error: `Remove "${hype[0]}". Documents can't promise results or give personal advice.` };
    blocks.push({ t: "h", text: "Sources" }, { t: "table", head: ["", "Address"], rows: sources.map((u, i) => [String(i + 1), u]), widths: [8, 92] }, { t: "note", title: "Important information", text: NOTICE });
    const doc: DealDoc = { kicker: DOC_KINDS[kind]!, title, subtitle: clean(a.subtitle).slice(0, 160) || undefined, date: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" }), facts: [], blocks, footer: "Research only, not financial advice." };
    const out = await this.saveDoc(doc, kind, title, sources.length); if (out.error) return out;
    this.documents++;
    return out;
  }
  /** Saves a finished document as PDF and Word, under Documents. */
  async saveDoc(doc: DealDoc, kind: string, title: string, sources: number): Promise<any> {
    const stem = title.normalize("NFKD").replace(/[^\w .()-]+/g, "").replace(/\s+/g, " ").trim().slice(0, 80) || "Document", dir = `agent/${crypto.randomUUID()}`, store = this.sb.storage.from("deal-packages"), files: any[] = [];
    const [pdf, docx] = await Promise.all([toPdf(doc, null), toDocx(doc, null)]);
    for (const [bytes, ext, type] of [[pdf, "pdf", "application/pdf"], [docx, "docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]] as const) {
      const path = `${dir}/${stem}.${ext}`, { error } = await store.upload(path, bytes, { contentType: type });
      if (error) { if (files.length) await store.remove(files.map((f) => f.path)); return { error: `The document wasn't saved: ${error.message}` }; }
      files.push({ name: `${stem}.${ext}`, kind: ext, path, bytes: bytes.length });
    }
    const { data, error } = await this.sb.from("agent_documents").insert({ user_id: this.userId, conversation_id: this.conversation, kind, title, files, sources }).select("id").single();
    if (error) { await store.remove(files.map((f) => f.path)); return { error: `The document wasn't saved: ${error.message}` }; }
    return { document: { id: data.id, title, kind: DOC_KINDS[kind] ?? doc.kicker, files }, where: "Documents, in the agent's menu" };
  }
}
