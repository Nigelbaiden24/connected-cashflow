// A crypto question sends the agent only its crypto training and tools. Everything else it knows (shares, property, watches, farmland,
// deal sourcing) was being paid for again on every step of every answer. It can still call up the rest, or the owner can name it.
import { CALL_NAMES } from "./agentCalls.ts";
import { CRYPTO_NAMES } from "./cryptoExpert.ts";
import { PHYSICAL_BRIEF } from "./focus.ts";

const OTHER = /\b(watch(?:es)?|rolex|omega|cartier|handbags?|hermes|chanel|birkin|(?:trading|graded|pok[eé]mon|collectable|collectible) cards?|jewell?ery|gemstones?|diamonds?|gold bars?|wine|whisk(?:e)?y|casks?|art(?:work)?|paintings?|antiques?|classic cars?|propert(?:y|ies)|houses?|flats?|rental|landlords?|farm(?:s|land|ing)?|acres?|africa\w*|nigeria|kenya|ghana|shares|stocks?|equit(?:y|ies)|gilts?|bonds?|royalt(?:y|ies)|carbon|collectibles?|collectables?|auctions?|ebay|deals?|deal room|folders?|opportunit(?:y|ies)|sourcing|scrapers?|x-?ray|compan(?:y|ies) house|startups?|business(?:es)? for sale)\b/i;
/** Only the owner's own recent words decide, and anything in doubt gets the full training. */
export const cryptoOnly = (said: string[]): boolean => !said.slice(-3).some((x) => OTHER.test(x));

const KEEP = new Set(["web_research", "read_web_page", "market_ideas", "price_history", "crypto_facts", "crypto_outlook", "investment_case", "save_market_pick", "write_document", "research_record", "year_case", "rates_and_economy", "filing_search", "what_changed", "cio_review", "cio_board", "query_table", "count_rows", "open_admin_tab", "set_report_status"]);
export const inCryptoMode = (name: string, sends: (n: string) => boolean): boolean => KEEP.has(name) || CRYPTO_NAMES.has(name) || CALL_NAMES.has(name) || sends(name);

/** Parts of the full training that a crypto question never needs. A test fails if one is renamed, so nothing is dropped by accident. */
export const LEFT_OUT = ["NOTES ON OTHER THINGS", "STRATEGY (how a return is made", "SOURCING (where deals come from", "NEWS AND ANNOUNCEMENTS", "APIFY (paid extra", "LEGAL NATURE (check before", "FINDING A SUITABLE DEAL"];
export function cryptoBrief(full: string): string {
  let out = full.replace(PHYSICAL_BRIEF, "");
  for (const h of LEFT_OUT) { const from = out.indexOf(`\n${h}`); if (from < 0) continue; const next = /\n\n[A-Z][A-Z ,'&-]{2,}/g; next.lastIndex = from + h.length; const m = next.exec(out); out = m ? out.slice(0, from) + out.slice(m.index + 1) : out.slice(0, from); }
  return `${out}\n\nThis is a crypto conversation, so you have your crypto tools only. If the administrator asks about shares, property, physical items or deals, call full_toolkit first.`;
}
export const FULL_TOOLKIT = { type: "function", function: { name: "full_toolkit", description: "Bring in your training and tools for everything that isn't crypto: shares, property, physical items, deals, sourcing. Costs more, so call it only when the question needs it.", parameters: { type: "object", properties: {}, required: [], additionalProperties: false } } };
