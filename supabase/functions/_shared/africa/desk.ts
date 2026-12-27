// The Africa desk: tools that make the FlowPulse Agent useful on African land, farms, property, gold, gems, art and shares.
// The order never changes: can it legally be bought and leave, is the seller real, then is it worth it.
import { clean, publicHttps } from "../dealPackage/content.ts";
import type { ExpertSession } from "../investmentExpert.ts";
import { quoted } from "../xray/asset.ts";
import { CROP_NAMES, farmCase, landSite } from "./farm.ts";
import { BORDER, CHECKED, LAWS, lawOf } from "./laws.ts";
import { africaShares, EXCHANGES } from "./shares.ts";

const str = { type: "string" }, num = { type: "number" }, obj = (properties: Record<string, unknown>, required: string[]) => ({ type: "object", properties, required });
const fn = (name: string, description: string, properties: Record<string, unknown>, required: string[]) => ({ type: "function", function: { name, description, parameters: { type: "object", properties, required, additionalProperties: false } } });
const KINDS = Object.keys(BORDER);
interface Check { key: string; ask: string; vital: boolean }
const k = (key: string, ask: string, vital = true): Check => ({ key, ask, vital });
const SELLER = [k("seller_real", "Is the seller a real person or registered company, confirmed on an official register or by a known firm?"), k("may_sell", "Do they own it, or hold written authority to sell it?"), k("no_upfront_money", "Is it true that nothing is asked for before checks are finished?"), k("safe_payment", "Will money be held by a lawyer, auction house or licensed broker, and not a personal account?"), k("no_sanctions", "Are seller, company and country clear of sanctions and money-laundering warnings?")];
export const CHECKS: Record<string, Check[]> = {
  land: [k("foreigner_may_hold", "Can this buyer legally hold it, by which route?"), k("official_search", "Does an official land registry search show this seller and no charges?"), k("survey_matches", "Has a surveyor matched the plan to the ground?"), k("no_claims", "Is it free of people living there, family, community and court claims?"), k("consents", "Is every government, chief or board consent in hand?"), k("water", "Is there a legal right to enough water?", false), k("access", "Is there legal road access all year?", false), k("visited", "Has someone independent visited it?", false)],
  gold: [k("may_leave", "Does the country let this form of gold out today?"), k("licence", "Is the seller's export licence confirmed by the authority itself?"), k("tested", "Has a refinery the buyer chose tested it?"), k("origin", "Do papers show which mine or licensed buyer it came from?"), k("fair_price", "Is it priced close to the world price, not well below?")],
  minerals: [k("may_leave", "Does the country let this mineral out raw today?"), k("licence", "Is there an export permit for this shipment?"), k("tested", "Has an independent laboratory tested and weighed it?"), k("origin", "Is its origin proved?")],
  gemstones: [k("may_leave", "Is there an export permit, and a Kimberley Process certificate if it is a rough diamond?"), k("tested", "Is there a report from a laboratory the buyer chose, including treatment?"), k("licence", "Is the dealer's licence confirmed?"), k("origin", "Is its origin proved?", false)],
  art: [k("may_leave", "Is there an export permit or clearance, or proof none is needed?"), k("history", "Is there an unbroken history from the artist or first owner?"), k("genuine", "Has the artist, estate or a recognised expert confirmed it?"), k("not_stolen", "Is a stolen-art search clear?"), k("no_protected_animals", "Is it free of ivory and other protected animal parts?")],
  shares: [k("licensed_broker", "Is the broker on the regulator's own list?"), k("price_today", "Is the price current?"), k("can_sell", "Could the holding be sold within a time the buyer accepts?"), k("money_home", "Is there a clear, legal way to bring the money home?"), k("tax", "Is the tax on dividends and gains known?", false)],
};
export const AFRICA_TOOLS = [
  fn("africa_rules", "What an African country allows: whether a foreigner can hold farmland or homes, where title is checked, and what gold, minerals, gems, art or shares need before they can be bought or leave. Shows whether each rule was read in the law or only reported. Free. Always first for anything in Africa.", { country: str, kind: { type: "string", enum: KINDS } }, ["country", "kind"]),
  fn("land_site", "Study any point in Africa from its map position: 20 years of rain with the bad year in ten, temperature, height, soil, nearest main road, towns, power line and river, protected land, and which crops suit it with and without irrigation. Free. Needs a pin or survey corner from the seller.", { latitude: num, longitude: num, crops: { type: "array", maxItems: 8, items: { type: "string", enum: CROP_NAMES }, description: "Leave out to compare all" } }, ["latitude", "longitude"]),
  fn("farm_case", "Work out whether a farm pays: three cases with failed seasons, currency loss and an expiring lease, the return in sterling, and the most to pay. Every harvest, price and cost must come from a page you opened for that country, in the currency of the asking price. Free.", { country: str, hectares: num, price: num, currency: str, price_source_url: str, lease_years_left: { ...num, description: "Leave out only if it can be owned outright" }, setup_cost: { ...num, description: "Clearing, irrigation, buildings, machinery" }, overheads_a_year: num, years_to_full_crop: { ...num, description: "1 for yearly crops, 4 to 7 for trees" }, return_wanted_pct: num, currency_loss_a_year_pct: { ...num, description: "Leave out to use the worse of the last three and five years" },
    crops: { type: "array", minItems: 1, maxItems: 6, items: obj({ crop: str, hectares: num, tonnes_a_hectare: num, price_a_tonne: num, cost_a_hectare: num, yield_source_url: str, price_source_url: str, cost_source_url: str }, ["crop", "hectares", "tonnes_a_hectare", "price_a_tonne", "cost_a_hectare"]) } }, ["country", "hectares", "price", "currency", "crops"]),
  fn("africa_shares", `Share prices with dates on ten African exchanges (${Object.entries(EXCHANGES).map(([c, e]) => `${c} ${e.name}`).join(", ")}). Without a code it lists the most traded. With one it gives price, how long a holding takes to sell, and what the currency did against sterling. Refuses old prices. Free.`, { exchange: { type: "string", enum: Object.keys(EXCHANGES) }, code: str, words: { ...str, description: "Part of a company's name" } }, ["exchange"]),
  fn("africa_deal_check", "The last gate for one African deal: stop, hold or go on. Answer each check for its kind with exact words from a page you opened. An unproved yes counts as unknown. Call it with no answers first to see the checks. Free.", { country: str, kind: { type: "string", enum: KINDS }, name: str, answers: { type: "array", maxItems: 14, items: obj({ key: str, answer: { type: "string", enum: ["yes", "no", "unknown"] }, quote: { ...str, description: "Exact words, 20 characters or more" }, source_url: str }, ["key", "answer"]) } }, ["country", "kind", "name"]),
];
export const AFRICA_NAMES = new Set(AFRICA_TOOLS.map((t) => t.function.name));
export const africaLabel = (name: string, a: any): string | null => ({ africa_rules: `Checked the rules on ${clean(a?.kind)} in ${clean(a?.country).slice(0, 30)}`, land_site: `Studied the land at ${Number(a?.latitude).toFixed(2)}, ${Number(a?.longitude).toFixed(2)}`, farm_case: `Worked out whether the farm in ${clean(a?.country).slice(0, 30)} pays`, africa_shares: a?.code ? `Checked ${clean(a.code).toUpperCase().slice(0, 15)} on the ${EXCHANGES[a?.exchange]?.name ?? "African"} exchange` : `Read ${EXCHANGES[a?.exchange]?.name ?? "African"} share prices`, africa_deal_check: `Ran the final checks on ${clean(a?.name).slice(0, 70)}` } as Record<string, string>)[name] ?? null;

export const AFRICA_BRIEF = `

AFRICA (any land, farm, property, gold, mineral, gem, art, business or share in an African country)
Africa is a special strength of this business. It is 54 countries with different laws, money and seasons: name the country, and never generalise from one to another.
- The order is fixed. 1: africa_rules. If a foreigner can't hold it or it can't leave, say so and stop, or say what is allowed instead, such as a lease or finished goods. 2: is the seller real? 3: is it worth the price? 4: africa_deal_check before calling anything an opportunity.
- A rule marked "report" isn't settled. Open the official source, or another independent one, and say which you used. Rules held here were checked on ${CHECKED} and may have changed.
- Farms and land: ask for a map pin or survey corners, then land_site. Judge rain by the bad year, not the average. Then find harvests, prices and costs for that crop in that country (national statistics offices, FAO, USDA reports, grain exchanges, farmers' unions) and run farm_case. Compare the price a hectare with registered sales, or with at least three similar listings if there are none, and say they are asking prices. Water rights, road, market and people on the land matter more than soil.
- Property in towns: check title first, then real rents, service charges, who manages it, and whether rent is paid in local money or dollars. Unbuilt homes sold from plans need the developer's finished projects and their buyers' experience.
- Finding deals: sourcing_network with the theme "Africa" for auction houses, farm agents and property sites, then search in English, French, Arabic or Portuguese as the country uses. Good leads include farm agents' own sites, bank and liquidation sales, retiring owners, and companies selling estates. A person must approach sellers. Never contact them yourself.
- Shares: africa_shares gives dated prices. If it has none, say there is no current price. Never quote an old one. Always give the time to sell and the currency's effect with the return.
- Gold: treat any offer below the world price, or with a fee before testing, as a fraud warning. Say it plainly.
- Compare across borders: the same art, crop or home type in at least one other African country and one market outside.
- Never suggest a local person hold land in name only. It is usually void, and the buyer can lose everything.
- Say "a lawyer in the country must confirm this" once wherever law decides the deal.`;

/** What we hold on one country and one kind of asset. Anything we don't hold is said, never filled in. */
export function africaRules(a: any): any {
  const kind = String(a?.kind ?? ""), b = BORDER[kind], iso = lawOf(a?.country), law = iso ? LAWS[iso]! : null; if (!b) return { error: `Choose a kind: ${KINDS.join(", ")}.` };
  const named = clean(a?.country).slice(0, 40), code = iso ?? (/^guinea$|^gn$/i.test(named) ? "GN" : null), own = code ? b.by_country[code] : undefined, held = kind === "land" ? !!law : !!own, word = (r: string) => (r === "law" ? "read in the law itself" : "reported, so confirm it at the official source");
  return { country: law?.name ?? named, kind, checked_on: CHECKED, first: b.first,
    ...(kind === "land" && law ? { farmland: { can_a_foreigner_hold_it: law.farmland.may, rule: law.farmland.text, standing: word(law.farmland.read), source_url: law.farmland.url }, homes: law.homes ? { can_a_foreigner_hold_it: law.homes.may, rule: law.homes.text, standing: word(law.homes.read), source_url: law.homes.url } : "Not checked separately. Look it up.", where_title_is_checked: law.registry } : {}),
    ...(own ? { this_country: { rule: own.text, standing: word(own.read), source_url: own.url } } : {}),
    ...(held ? {} : { not_held: `We hold no ${kind} rule for ${law?.name ?? named}. Look up the law from the government's own site before going further, and say it isn't confirmed until you have.` }),
    reasons_to_stop: b.stop, papers_to_see: b.need, ...(law ? { currency: law.currency, exchange: law.market ? EXCHANGES[law.market]?.name : undefined, look_out_for: law.watch, look_out_note: "These are points to check, from general knowledge of the market. Don't quote them as fact." } : {}) };
}

export function dealCheck(a: any, pageText: (u: string) => string | null): any {
  const kind = String(a?.kind ?? ""), own = CHECKS[kind]; if (!own) return { error: `Choose a kind: ${KINDS.join(", ")}.` }; const all = [...own, ...SELLER], rules = africaRules(a), given = new Map((Array.isArray(a?.answers) ? a.answers : []).map((x: any) => [String(x?.key), x]));
  if (!given.size) return { checks_to_answer: all.map((c) => ({ key: c.key, ask: c.ask, vital: c.vital })), next: "Find proof for each, then call this again with the answers." };
  const rows = all.map((c) => { const x: any = given.get(c.key), url = publicHttps(x?.source_url), proved = !!url && quoted(clean(x?.quote), pageText(url)); return { key: c.key, ask: c.ask, vital: c.vital, answer: x?.answer === "no" ? "no" : x?.answer === "yes" && proved ? "yes" : "unknown", ...(x?.answer === "yes" && !proved ? { note: "A yes was given, but its words weren't found on a page you opened." } : {}), ...(proved ? { source_url: url } : {}) }; });
  const barred = kind === "land" && rules.farmland?.can_a_foreigner_hold_it === "no", no = rows.filter((r) => r.vital && r.answer === "no"), open = rows.filter((r) => r.answer === "unknown"), vital = open.filter((r) => r.vital);
  const result = no.length ? "stop" : vital.length ? "hold" : "go on";
  return { deal_check: true, name: clean(a?.name).slice(0, 120), country: rules.country, kind, result, means: result === "stop" ? "A vital check failed. Don't take this further as it stands." : result === "hold" ? "It isn't ready. Don't list it, price it or send it to a client until the open points are proved." : "The basic checks are met. Now judge the price, and have a lawyer in the country confirm.", failed: no.map((r) => r.ask), still_to_prove: open.map((r) => ({ key: r.key, ask: r.ask, vital: r.vital, ...(r.note ? { note: r.note } : {}) })), proved: rows.filter((r) => r.answer === "yes").map((r) => ({ key: r.key, source_url: r.source_url })),
    ...(barred ? { warning: `${rules.farmland.rule} This matters if it is farmland: only a route the law allows, such as a lease, can pass.` } : {}), ...(rules.not_held ? { rule_missing: rules.not_held } : {}), papers_to_see: BORDER[kind]!.need };
}

export async function runAfrica(name: string, a: any, s: ExpertSession): Promise<any> {
  const io = { record: (u: string, t: string) => s.record(u, t), meet: (t: string) => s.meet(t), pageText: (u: string) => s.pageText(u) };
  switch (name) {
    case "africa_rules": return africaRules(a);
    case "land_site": return await landSite(a, io);
    case "farm_case": { const x = await farmCase(a, io), law = lawOf(a?.country), r = law ? LAWS[law]!.farmland : null; return x.farm_case ? { ...x, ownership: r ? { can_a_foreigner_hold_it: r.may, rule: r.text, ...(r.may !== "yes" && !a?.lease_years_left ? { warning: "No lease length was given, so this assumes outright ownership, which a foreigner can't normally have here. Run it again with the lease." } : {}) } : "We hold no rule for this country. Check who may own farmland." } : x; }
    case "africa_shares": return await africaShares(a, io);
    case "africa_deal_check": return dealCheck(a, (u) => s.pageText(u));
  }
  return { error: `Unknown tool ${name}` };
}
