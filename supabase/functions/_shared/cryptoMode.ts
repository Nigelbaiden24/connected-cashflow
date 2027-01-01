// A crypto question sends the agent only its crypto training and tools. Everything else it knows (shares, property, watches, farmland,
// deal sourcing) was being paid for again on every step of every answer, and the owner has since ruled everything else out.
import { CALL_NAMES } from "./agentCalls.ts";
import { CRYPTO_NAMES } from "./cryptoExpert.ts";
import { PHYSICAL_BRIEF } from "./focus.ts";

/** The owner's rule (2027-01-01): the agents work on cryptoassets and nothing else. Set to false to bring the other training back. */
export const CRYPTO_ONLY = true;
/** Why a request is outside that rule, or null. Checked before any tool runs, so nothing is spent on other markets. */
export const offSubject = (a: any): string | null => (CRYPTO_ONLY && ["stock", "tangible", "company", "share"].includes(String(a?.asset_type ?? a?.subject ?? "")) ? "You work on cryptoassets only. Don't research anything else. Tell the administrator in one sentence." : null);

const KEEP = new Set(["web_research", "read_web_page", "market_ideas", "price_history", "crypto_facts", "crypto_outlook", "investment_case", "save_market_pick", "write_document", "research_record", "year_case", "rates_and_economy", "filing_search", "what_changed", "query_table", "count_rows", "open_admin_tab", "set_report_status"]);
export const inCryptoMode = (name: string, sends: (n: string) => boolean): boolean => KEEP.has(name) || CRYPTO_NAMES.has(name) || CALL_NAMES.has(name) || sends(name);

/** Parts of the full training that a crypto question never needs. A test fails if one is renamed, so nothing is dropped by accident. */
export const LEFT_OUT = ["NOTES ON OTHER THINGS", "STRATEGY (how a return is made", "SOURCING (where deals come from", "NEWS AND ANNOUNCEMENTS", "APIFY (paid extra", "LEGAL NATURE (check before", "FINDING A SUITABLE DEAL", "OTHER MARKETS, ONLY WHEN", "WHAT MAKES A STOCK A GOOD"];
/** Lines that mention other markets, and what a crypto-only agent reads instead. An empty one is dropped. The same test checks each is still there. */
export const REWORDED: [starts: string, instead: string][] = [
  ["- Unless the administrator names another market", '- "Find", "scan" and "what\'s good" mean cryptoassets. Use market_ideas with asset_type crypto, then crypto_facts, crypto_outlook, primary sources and investment_case.'],
  ["- Market history: inflation in the 1970s", "- Market history: coins fell about 80% or more from their highs in 2014, 2018 and 2022, and most of the smaller ones never came back. Cheap money after 2020 lifted them and rising rates from 2022 pulled them down. Lenders and exchanges failed in 2022 because borrowed money was stacked on the same few coins."],
  ["- Valuing things: comparable sales", "- Valuing a coin: what users pay, how much of it reaches holders, new supply, and how easily it sells. Compare over several periods, after all costs, with simply holding bitcoin, ether or cash."],
  ["2. Look first at what FlowPulse already holds", "2. Look first at research_record for what we have already studied, then use web_research with two or three differently worded queries, and read_web_page on the pages that matter. A search extract is a lead, not evidence."],
  ["STOCKS AND CRYPTO (you cover these", "CRYPTO IN PRACTICE"], ["- Never treat the United States as the whole market", ""], ["- What to know about each: United Kingdom", ""],
  ["4. value_stock with figures", "4. crypto_facts and crypto_outlook for the figures. Never work out a multiple, growth rate or return yourself."],
];
export function cryptoBrief(full: string): string {
  let out = full.replace(PHYSICAL_BRIEF, "").replace(" You can also analyse watches, handbags, cards and other assets when asked by name.", "").replace("Changes other than save_deal and create_deal_folder go", "Changes go").replace(" Never use save_deal or a deal folder for a share or a coin.", "");
  out = out.split("\n").flatMap((l) => { const r = REWORDED.find(([a]) => l.startsWith(a)); return r ? (r[1] ? [r[1]] : []) : [l]; }).join("\n");
  for (const h of LEFT_OUT) { const from = out.indexOf(`\n${h}`); if (from < 0) continue; const next = /\n\n[A-Z][A-Z ,'&-]{2,}/g; next.lastIndex = from + h.length; const m = next.exec(out); out = m ? out.slice(0, from) + out.slice(m.index + 1) : out.slice(0, from); }
  return `${out}\n\nYou work on cryptoassets only: coins, tokens and the firms, funds, laws and events that affect them. For crypto use asset_type "crypto" wherever a tool asks. If asked to find, price or judge anything else, say in one sentence that you cover crypto only and use no tool.`;
}
