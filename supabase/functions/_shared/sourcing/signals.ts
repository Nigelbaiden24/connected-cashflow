// News and announcements as a deal source. A story is a lead, never a deal: it says someone may have to sell, or that
// something new is coming to market. The agent reads the primary source, finds who controls the sale and only saves a
// deal once it has read a priced listing. Nothing here runs by itself.
import { meteredFetch } from "../metered.ts";
import { publicHttps } from "../dealPackage/content.ts";

export interface Signal {
  key: string; name: string; categories: string[];
  /** Phrases a story about this would use. Joined with the asset's words to search. */
  phrases: string[];
  /** Why it can lead to a deal, who to approach, and what to be careful of. */
  why: string; approach: string; caution: string;
}

export const SIGNALS: Signal[] = [
  { key: "insolvency", name: "Administration, liquidation and receivership", categories: ["businesses", "uk_property", "real_estate", "land", "vehicles", "collectibles", "luxury_assets", "fine_wine", "infrastructure_energy"],
    phrases: ["administrators appointed", "for sale by the administrators", "receivers appointed", "liquidation sale"],
    why: "Office-holders must sell to repay creditors, often quickly and below market, and their sales are less contested than open auctions.",
    approach: "Find the insolvency practitioner named in the Gazette notice or story and ask for the sale particulars or the auction they will use.",
    caution: "Sold as seen, with no warranties. Title, liens, stock condition and staff obligations (TUPE) need checking." },
  { key: "collection", name: "Collections and estates coming to auction", categories: ["art", "timepieces", "fine_wine", "collectibles", "memorabilia", "vehicles", "luxury_assets"],
    phrases: ["single-owner collection", "collection to go under the hammer", "collection to be sold at auction", "important private collection"],
    why: "A whole collection reaching the market at once means choice, provenance from one owner and sometimes lots that are rarely offered.",
    approach: "Open the auction house's catalogue for lot numbers, estimates, viewing dates and the condition-report contact.",
    caution: "An estimate isn't a price. Add buyer's premium and VAT; collections with famous owners can sell far above estimate." },
  { key: "record", name: "Record prices and market heat", categories: ["art", "timepieces", "fine_wine", "collectibles", "memorabilia", "vehicles", "luxury_assets"],
    phrases: ["sets auction record", "sold for a record", "world record price", "highest price ever paid"],
    why: "Records bring other owners to market and show where demand is. They are also the best price evidence for similar items.",
    approach: "Use the result as a comparable, then look for similar pieces offered privately or at the next sales.",
    caution: "A record can mark a peak. One result doesn't make a market; look for depth below the top lot." },
  { key: "sale_process", name: "Businesses and assets put up for sale", categories: ["businesses", "real_estate", "uk_property", "overseas_property", "infrastructure_energy", "sports_investments", "alternatives"],
    phrases: ["put up for sale", "exploring a sale", "strategic review", "to divest", "disposal of non-core assets", "portfolio sale"],
    why: "Sellers running a process need buyers; non-core disposals and portfolio sales can be priced to clear.",
    approach: "Identify the adviser running the sale (corporate finance house, agent or broker) and ask for the teaser under a confidentiality agreement.",
    caution: "Processes favour the seller. Check what's excluded, debt, and whether the business depends on its owner." },
  { key: "succession", name: "Owners retiring and family sales", categories: ["businesses", "land", "uk_property"],
    phrases: ["owner to retire", "family business for sale", "succession sale", "management buyout"],
    why: "Retiring owners care about legacy and certainty as well as price, which suits a well-prepared private buyer.",
    approach: "Work through the company's adviser, accountant or trade association rather than approaching the family directly.",
    caution: "Owner dependence, customer concentration and unrecorded liabilities are common." },
  { key: "fundraise", name: "Companies and projects raising money", categories: ["fractional_pe_vc", "private_market_platforms", "businesses", "infrastructure_energy", "esg"],
    phrases: ["seeking investment", "raising funds", "funding round", "crowdfunding campaign"],
    why: "A raise is a chance to invest early, but only through a properly authorised route.",
    approach: "Find the lead investor, platform or adviser. Anything financial needs the administrator's decision and an FCA-authorised route before it is shown to anyone.",
    caution: "Promoting shares or debt to the public in the UK is regulated. Early-stage companies often fail; check dilution and rights." },
  { key: "property_distress", name: "Distressed property and land disposals", categories: ["uk_property", "overseas_property", "real_estate", "land", "rent_to_rent", "rent_to_sa"],
    phrases: ["LPA receivers", "repossessed portfolio", "council surplus land for sale", "land disposal", "developer collapse"],
    why: "Receivers, lenders and public bodies sell to a deadline, and surplus public land comes with known history.",
    approach: "Contact the receiver, lender's agent or the council's estates team for the sale pack and bidding deadline.",
    caution: "Planning status, title, tenancies, cladding and building-safety issues need a surveyor and solicitor." },
  { key: "planning", name: "Planning consents", categories: ["land", "uk_property", "real_estate", "infrastructure_energy"],
    phrases: ["planning permission granted", "outline planning consent", "plans approved for homes", "consent granted for solar farm"],
    why: "Consent can multiply land value; landowners with new consents often sell to developers or investors.",
    approach: "Read the decision on the council's planning portal for the applicant and agent, then approach the agent.",
    caution: "Conditions, Section 106 costs and judicial-review windows can change the value." },
  { key: "energy", name: "Energy and digital infrastructure projects", categories: ["infrastructure_energy", "esg", "land"],
    phrases: ["battery storage project for sale", "ready-to-build solar", "grid connection secured", "data centre site sale"],
    why: "Developers sell consented, grid-connected projects to fund the next ones; grid access is the scarce part.",
    approach: "Find the developer or its adviser and ask for the project data room.",
    caution: "Grid dates slip, subsidy and price regimes change, and these are usually large, specialist deals." },
  { key: "drinks", name: "Wine and whisky: releases, closures and estates", categories: ["fine_wine", "collectibles"],
    phrases: ["distillery to close", "limited release whisky", "cask sale", "vineyard for sale", "en primeur release"],
    why: "Closures make existing stock scarcer; limited releases and estate sales are where supply first appears.",
    approach: "Go to the producer, a recognised merchant or the auction house; for casks, ask for the bonded-warehouse confirmation.",
    caution: "Whisky casks aren't regulated as investments. Provenance, storage, duty, fill level and exit route all need checking." },
  { key: "royalties", name: "Music and intellectual-property royalties", categories: ["royalties", "entertainment_finance"],
    phrases: ["music catalogue sale", "catalog acquired", "royalty portfolio for sale", "song rights sold"],
    why: "Catalogue sales set prices as multiples of yearly income and show which rights holders are selling.",
    approach: "Find the broker or marketplace handling the sale and ask for the income history.",
    caution: "Income decays and depends on streaming rates; check which rights and territories are included." },
  { key: "sports", name: "Sports clubs and media rights", categories: ["sports_investments", "businesses", "entertainment_finance"],
    phrases: ["club takeover talks", "club up for sale", "minority stake sale", "media rights deal"],
    why: "Ownership changes and rights deals reprice clubs and leagues.",
    approach: "Identify the adviser or bank running the sale.",
    caution: "Usually loss-making, with league rules on owners and financial regulation." },
  { key: "transport", name: "Aircraft, ships and fleets", categories: ["alternatives", "vehicles"],
    phrases: ["aircraft portfolio sale", "vessel sold", "fleet disposal", "lessor sells aircraft"],
    why: "Lessors and operators sell assets and portfolios when they reposition or refinance.",
    approach: "Find the broker or lessor; these are specialist markets with few buyers.",
    caution: "Maintenance records, lease terms and resale depth decide value." },
  { key: "policy", name: "Rule and tax changes that force sales", categories: ["uk_property", "rent_to_sa", "rent_to_rent", "vehicles", "businesses", "land"],
    phrases: ["new rules force landlords to sell", "tax change prompts sell-off", "ban forces owners to sell", "regulation leads to disposals"],
    why: "When the rules change, some owners must or will sell, often at the same time, which can push prices down.",
    approach: "Identify the agents and auction houses seeing the extra stock.",
    caution: "The same change may lower the asset's value for the buyer too. Check how it affects you as the next owner." },
  { key: "public_sale", name: "Government and public asset sales", categories: ["real_estate", "land", "infrastructure_energy", "businesses"],
    phrases: ["government to sell", "public asset sale", "privatisation", "tender for the sale of"],
    why: "Public bodies sell surplus assets through published processes with fixed deadlines.",
    approach: "Find the tender notice and the agent appointed.",
    caution: "Fixed processes, heavy paperwork and conditions on use." },
];
const BY_KEY = new Map(SIGNALS.map((s) => [s.key, s]));

/** Search words for each category's assets. */
const ASSET_WORDS: Record<string, string> = {
  uk_property: "property portfolio UK", overseas_property: "property portfolio", real_estate: "commercial property", land: "land development site", rent_to_rent: "HMO portfolio", rent_to_sa: "serviced accommodation portfolio",
  vehicles: "classic cars", timepieces: "watches", fine_wine: "fine wine", art: "art", collectibles: "whisky OR rare coins OR stamps", luxury_assets: "jewellery OR handbags", memorabilia: "memorabilia",
  commodities: "gold silver bullion", businesses: "company", infrastructure_energy: "battery storage OR solar farm", alternatives: "aircraft OR shipping", esg: "carbon credits OR renewable energy", fractional_pe_vc: "start-up",
  private_market_platforms: "private markets", royalties: "music catalogue", entertainment_finance: "film rights", sports_investments: "football club", mini_bonds: "bond", insurance_investments: "life settlements",
};

export interface Lead { signal: string; headline: string; url: string; site: string; date: string | null; extract: string; found_in: "news" | "gazette" | "gdelt" }
export interface ScanInput { signals?: string[]; category?: string; words?: string; region?: string; days?: number }

const siteOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
const clean = (s: unknown, n: number) => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

/** Recent news through the search service, newest first where the service allows. */
async function newsSearch(fn: string, query: string, days: number): Promise<Omit<Lead, "signal">[] | null> {
  const key = Deno.env.get("FIRECRAWL_API_KEY"); if (!key) return null;
  const tbs = days <= 1 ? "qdr:d" : days <= 7 ? "qdr:w" : days <= 31 ? "qdr:m" : "qdr:y";
  try {
    const r = await meteredFetch(fn, "https://api.firecrawl.dev/v2/search", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(35_000),
      body: JSON.stringify({ query, limit: 8, sources: ["news", "web"], tbs }) });
    if (!r.ok) return null;
    const d = (await r.json())?.data ?? {}, list = [...(d.news ?? []), ...(d.web ?? []), ...(Array.isArray(d) ? d : [])];
    return list.map((x: any) => ({ headline: clean(x.title, 180), url: String(x.url ?? ""), site: siteOf(String(x.url ?? "")), date: x.date ? clean(x.date, 40) : null, extract: clean(x.snippet ?? x.description, 280), found_in: "news" as const }))
      .filter((x) => publicHttps(x.url) && x.headline);
  } catch { return null; }
}

/** GDELT: free, worldwide, in over 100 languages. It limits callers hard, so one query per scan and silence if it refuses. */
async function gdelt(query: string, days: number, region?: string): Promise<Omit<Lead, "signal">[]> {
  const country: Record<string, string> = { uk: "UK", "united kingdom": "UK", us: "US", usa: "US", "united states": "US", france: "FR", germany: "GM", switzerland: "SZ", italy: "IT", spain: "SP", japan: "JA", "hong kong": "HK", singapore: "SN", uae: "AE", australia: "AS", canada: "CA" };
  const c = region ? country[region.toLowerCase()] : undefined;
  const q = `${query}${c ? ` sourcecountry:${c}` : ""}`;
  try {
    const r = await fetch(`https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(q)}&mode=ArtList&format=json&maxrecords=25&sort=DateDesc&timespan=${Math.min(days, 90)}d`, { signal: AbortSignal.timeout(20_000) });
    const text = await r.text(); if (!text.trim().startsWith("{")) return [];
    return ((JSON.parse(text)?.articles ?? []) as any[]).map((a) => ({ headline: clean(a.title, 180), url: String(a.url ?? ""), site: clean(a.domain, 80), date: a.seendate ? `${a.seendate.slice(0, 4)}-${a.seendate.slice(4, 6)}-${a.seendate.slice(6, 8)}` : null,
      extract: [a.language && a.language !== "English" ? `In ${a.language}.` : "", a.sourcecountry ? `From ${a.sourcecountry}.` : ""].filter(Boolean).join(" "), found_in: "gdelt" as const })).filter((x) => publicHttps(x.url) && x.headline);
  } catch { return []; }
}

const GAZETTE_CODES: Record<string, string> = { "2410": "Administrators appointed", "2441": "Resolution to wind up", "2443": "Liquidators appointed", "2450": "Winding-up order", "2454": "Petition to wind up", "2432": "Receivers appointed", "2460": "Notice of dividend" };
/** The Gazette, the UK's official public record: company insolvency notices only, never notices about private individuals. */
async function gazette(words: string, days: number): Promise<Omit<Lead, "signal">[]> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  try {
    const r = await fetch(`https://www.thegazette.co.uk/insolvency/notice/data.json?text=${encodeURIComponent(words)}&sort-by=latest-date&start-publish-date=${since}&results-page-size=15`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
    if (!r.ok) return [];
    const seen = new Set<string>();
    return (((await r.json())?.entry ?? []) as any[]).filter((e) => String(e["f:notice-code"] ?? "").startsWith("24")).map((e) => {
      const url = String(e.link?.find((l: any) => !l["@rel"])?.["@href"] ?? e.id ?? "").replace("/id/notice/", "/notice/"), kind = GAZETTE_CODES[String(e["f:notice-code"])] ?? "Company insolvency notice";
      return { headline: `${clean(e.title, 120)}: ${kind}`, url, site: "thegazette.co.uk", date: clean(e.published, 10) || null, extract: clean(e.content, 260), found_in: "gazette" as const };
    }).filter((x) => publicHttps(x.url) && !seen.has(x.headline.split(":")[0]!) && seen.add(x.headline.split(":")[0]!));
  } catch { return []; }
}

/** Search recent news and official notices for the chosen signals. Returns leads plus how to read each signal. */
export async function scanNews(fn: string, input: ScanInput): Promise<{ leads: Lead[]; signals: Pick<Signal, "key" | "name" | "why" | "approach" | "caution">[]; searched: string[]; note?: string }> {
  const days = Math.min(Math.max(Math.round(Number(input.days) || 14), 1), 90), region = clean(input.region, 40), words = clean(input.words, 80);
  const asked = (input.signals ?? []).map((k) => BY_KEY.get(k)).filter((s): s is Signal => !!s);
  const chosen = (asked.length ? asked : SIGNALS.filter((s) => !input.category || s.categories.includes(input.category))).slice(0, asked.length ? 4 : 3);
  const asset = words || (input.category ? ASSET_WORDS[input.category] ?? input.category.replace(/_/g, " ") : "");
  const place = region && !/^(global|world|worldwide)$/i.test(region) ? ` ${region}` : "";
  // Two phrasings per signal, so one wording doesn't decide what is found.
  const queries = chosen.flatMap((s) => s.phrases.slice(0, 2).map((p) => ({ s, q: `"${p}"${asset ? ` ${asset}` : ""}${place}` })));
  const [lists, world, notices] = await Promise.all([
    Promise.all(queries.map(async ({ s, q }) => ((await newsSearch(fn, q, days)) ?? []).map((l) => ({ ...l, signal: s.key })))),
    gdelt(`(${chosen.flatMap((s) => s.phrases.slice(0, 2)).map((p) => `"${p}"`).join(" OR ")})${asset && !asset.includes(" OR ") ? ` ${asset.split(" ")[0]}` : ""}`, days, region).then((l) => l.map((x) => ({ ...x, signal: "news" }))),
    chosen.some((s) => s.key === "insolvency") && (!place || /uk|united kingdom|britain|england|scotland|wales/i.test(place)) ? gazette(asset.split(/ OR | /)[0] || "assets", days).then((l) => l.map((x) => ({ ...x, signal: "insolvency" }))) : Promise.resolve([]),
  ]);
  const seen = new Set<string>(), leads: Lead[] = [];
  const key = (l: Lead) => l.headline.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 70);
  for (const l of [...notices, ...lists.flat(), ...world]) { const k = key(l); if (seen.has(l.url) || seen.has(k)) continue; seen.add(l.url); seen.add(k); leads.push(l); }
  return {
    leads: leads.slice(0, 30), signals: chosen.map(({ key, name, why, approach, caution }) => ({ key, name, why, approach, caution })), searched: queries.map((x) => x.q),
    ...(leads.length ? {} : { note: lists.every((l) => !l.length) && !world.length ? "Nothing came back. The search service may be out of credit, or try a longer period, other signals or other words." : "No matching stories." }),
  };
}
