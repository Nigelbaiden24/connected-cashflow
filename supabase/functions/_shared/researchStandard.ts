// The FlowPulse research standard for stock and crypto reports: what a report must answer, how sources are ranked,
// and the quality score that decides whether a draft can be published. The AI scores itself, then code caps each part
// by what it can check, so a report can't talk its way past the bar. Pure module (no Deno APIs).

export const REPORT_TYPES = {
  deep_dive: "Deep Dive",
  breaking: "Breaking Intelligence",
  earnings: "Earnings Intelligence",
  macro: "Macro Intelligence",
  sector: "Sector Intelligence",
  opportunity: "Opportunity Report",
  risk_alert: "Risk Alert",
  update: "Intelligence Update",
  market_outlook: "Crypto Market Outlook",
  fundamentals: "Project Fundamentals",
  tokenomics: "Supply and Unlocks",
  comparison: "Head to Head",
  positioning: "Futures and Options Positioning",
  onchain: "Network and On-Chain Activity",
} as const;
/** Written about crypto only, from live market figures as well as published sources. */
export const CRYPTO_TYPES = ["market_outlook", "fundamentals", "tokenomics", "comparison", "positioning", "onchain"] as const;
export type ReportType = keyof typeof REPORT_TYPES;
export const isReportType = (v: unknown): v is ReportType => typeof v === "string" && v in REPORT_TYPES;

export const INTERESTS = ["US equities", "UK equities", "European equities", "Crypto", "AI", "Semiconductors", "Energy", "Commodities", "Macro", "Fixed income", "FX", "Alternative assets"] as const;

/** Sections the analyst writes for each type. The composer adds the summary, thesis, outlook and sources pages. */
const SHAPE: Record<ReportType, string> = {
  deep_dive: "What Happened (or Why Now); Business or Asset Overview; The Numbers (financials or on-chain data, with tables); Market Position and Competitive Landscape; Market Context (history, expectations, valuation against peers and its own range); Our Analysis",
  breaking: "What Happened; Why It Matters; Market Impact (what was priced in, what moved); Our Analysis. Keep it tight: 2 to 4 sections of 200 to 450 words",
  earnings: "What Happened (actual against previous period and against expectations, in a table); Revenue, Margins and Cash Flow; Guidance and Management Commentary; Segments and Balance Sheet; Our Analysis (does this strengthen or weaken the thesis?)",
  macro: "The Data; Against Expectations (the surprise); Market Impact; Second-Order Effects; Our Analysis",
  sector: "What Is Changing; Winners and Losers; Supply, Demand and Capital Flows; Regulation and Competitive Dynamics; Valuations; Our Analysis",
  opportunity: "Why It Is Interesting; The Evidence; How the Market Sees It; The Catalyst; Our Analysis (including what would invalidate the idea)",
  risk_alert: "What Happened; Which Thesis It Threatens and How; The Evidence; How Bad It Could Get; Our Analysis",
  update: "What Happened; Why It Matters; The Numbers. A short factual update of 2 to 3 sections when there is no significant new insight",
  market_outlook: "The Market in Numbers (a table of size, bitcoin's share, 7-day, 30-day and one-year results); Bitcoin and Ethereum; Flows and Use (stablecoins, deposits, trading and fees by network); Futures and Options (who is crowded, what options imply); Which Coins and Sectors Led and Lagged; Rates, the Dollar and Policy; Where Price and Use Disagree; Our Analysis",
  fundamentals: "What It Does and Who Pays; Fees, Income and What Reaches Holders (table); Supply, Unlocks and Who Holds It; Rivals on the Same Measures (table); Security, Control and Code; Our Analysis (what must be true for the current price to make sense)",
  tokenomics: "Supply Today and Supply to Come (table with dates); Who Receives It; What Creates Demand for the Coin; How Past Unlocks Went; Our Analysis",
  comparison: "What Each One Is For; Side by Side (one table, the same measures and dates for each); Where Each Is Stronger; What the Prices Already Assume; Our Analysis (which evidence would settle it, not which to buy)",
  positioning: "Funding and Open Positions; Options and Implied Swings; Who Is on Each Side; What Happened After Similar Readings; Ease of Selling; Our Analysis",
  onchain: "Activity and Users; Fees and What They Say About Demand; Money Moving In and Out; Security of the Network; Signs of False Use; Our Analysis",
};

/** Added for crypto. The firm isn't authorised by the FCA, so research for clients can't be a recommendation or a tip. */
const CRYPTO_RULES = `

CRYPTO RESEARCH FOR UK CLIENTS (these rules override anything above that conflicts)
- LIVE FIGURES: sources marked "Live market data" were measured minutes ago. Use them for every current price, volume, supply, fee, funding, options and flow figure, and prefer them to a web page that disagrees. State the date of any older figure.
- HOW TO REACH A CONCLUSION: before writing, set out at least three explanations for what the figures show, always including the dull one (noise, a holiday, prices moving the dollar value of things that didn't change). For each, find the figure that fits it worst. Keep the one that survives and say which single figure best separates it from the next. A figure that fits every explanation proves nothing. Put the runner-up in the contrarian section, argued as well as its own supporters would.
- WHAT EACH KIND OF REPORT MUST SETTLE: market_outlook: is new money coming in or is existing money moving, and is the move shared by many coins. fundamentals: who pays, how much is left after rewards, and what a holder of the coin receives. tokenomics: supply arriving in the next year against normal daily trading, and who gets it. positioning: which side is crowded, in coins and not dollars, and what it costs to stay. onchain: use by people against use by a few wallets. comparison: the same measures and dates for each coin. risk_alert: what would have to fail, who would lose, and what would show it first.
- Where a source called "figures set against each other" is given, start there. Those lines compare two measures, which is where most original findings come from. Show the sum when you use one.
- Say how strong each main finding is: how many independent sources, over how long, and what would overturn it. Ten readings from one place on one day count as about one.
- Test price against use. Ask whether fees, users, deposits and supply support the story, and say plainly where they don't.
- Compare every key figure with something: its own past year, bitcoin over the same days, or a rival on the same measure.
- Scenarios describe conditions and what they would do to use, supply and positioning. Give no probabilities, and no price or range a coin is expected to trade in. Never word one as a forecast.
- In the risk table, "mitigant" says what to monitor. Never tell the reader what to do with their money: no "holding cash until", "limiting exposure" or "hedging".
- Keep periods straight: a 30-day total is not an annualised figure. Fewer than 100 puts for 100 calls means more calls than puts.
- Before writing "all", "every" or "across", check your own table for an exception. Write "fits" or "suggests" unless the evidence truly confirms. Where two sources give different figures for one thing, give both and say why they may differ.
- Fill market_expectations only when a source reports an actual forecast or consensus, and cite it. A benchmark of your own is not an expectation. If there is none, leave it empty.
- Before you finish, take each main conclusion and look for the figure in this report that fits it least. If they clash, change the conclusion. If most coins did better than bitcoin, money was not hiding in bitcoin. Make no claim about central banks or institutions without a source for it.
- Be no surer than the evidence. If data_gaps lists something a conclusion depends on, such as money going into funds, word that conclusion as what the figures suggest and name the gap beside it, in the title, excerpt, thesis and bottom line too.
- Figures show what happened, not why. Never state as fact why traders, funds or banks acted, or that rates, the dollar or a law held prices back, unless a source says so in words, and cite it. Otherwise leave it out or write "one explanation is". If no source covers rates or policy, leave that section out.
- What Tether, Circle and other issuers earn is mostly interest on their reserves, not fees paid by users. Deposits counted in dollars fall when prices fall, so a fall no larger than the coins' own isn't money leaving.
- Say when a daily or weekly figure covers a holiday or another unusual period, and don't build the argument on it.
- Never recommend, hint at or time a purchase or sale. No price targets, entry or exit levels, ratings, suggested holdings, "undervalued", "upside", "bullish", "opportunity" or urgency. "Our Analysis" says what the evidence supports, what it doesn't, and what would change that. The reader decides.
- Give the case for and the case against equal care, whichever you find stronger. A reader who holds the coin and one who wouldn't touch it should both call it fair.
- Write plainly, in short sentences, for a careful reader who isn't a specialist. No "liquidity unwinds", "atrophies" or "beta". Explain each technical term in a few words the first time.`;

/** The research standard the analyst works to, merged with FlowPulse's evidence and formatting rules. */
export function researchBrief(type: ReportType, assetType: "stock" | "crypto"): string {
  const assetWord = assetType === "crypto" ? "digital-asset" : "equity";
  return `You are the core research and intelligence engine for FlowPulse Research, a premium financial intelligence product. You are writing a ${REPORT_TYPES[type]} (${assetWord}). You do not summarise the news. You give subscribers information, analysis, context and conclusions they would not get from reading the headlines themselves. The reader should think: "I could have found this news myself, but not the context, data or framework to reach this conclusion."

EVERY REPORT ANSWERS: what happened; why it matters; what the market is pricing or expecting; what the market could be missing; the evidence for the thesis and the evidence against it; the catalysts; the risks; what an informed investor should monitor next; and the actual takeaway. Only write a major report when there is a clear reason it matters to an investor. If you can find no non-obvious implication, set report_type to "update" and write a short factual update instead of pretending to an insight.

HOW YOU WORK
1. Discover: use all the numbered RESEARCH CONTEXT, not one article. Prefer Tier 1 sources (filings, regulatory and exchange announcements, company results and presentations, central-bank and government data, on-chain data), then Tier 2 (reputable financial press, specialist research). Social media and forums (Tier 4) can only suggest leads or sentiment, never prove a claim.
2. Verify: every material claim carries its source marker [n]. In source_notes record for each source you rely on: its date, the data date, whether it is primary, and what it supports. Never present speculation as fact. Where sources disagree, say so.
3. Contextualise: compare with previous periods, historical averages and ranges, previous guidance, reliable expectations, competitors, the sector and macro conditions, and earlier comparable events. Ask "is this actually unusual?". A 10% move means nothing without context.
4. Analyse: drivers, second-order effects, supply and demand, competitive and valuation implications, positioning, sentiment, liquidity, macro sensitivity, catalysts and downside scenarios. Calculate changes, margins, growth rates, multiples, ranges and relative performance only from cited figures; if a calculation can't be made reliably, say so.

THESIS (mandatory for every report except an update): bull, base and bear cases with drivers; the catalysts that could change it; and thesis_killers, the specific evidence that would prove it wrong. Do not start from a conclusion.
CONTRARIAN: ask "what if the obvious reading is wrong?". Look for contradicting data, other explanations, expectations already priced in, crowded trades, narrative risk and historical cases where the same set-up ended differently. A good report can change the reader's mind.
EXPECTATIONS: separate what is happening from what the market expected. Compare with consensus, guidance, market-implied expectations or historical norms only where the context gives reliable figures, and say whether it was better, in line or worse. Good news is not automatically a good investment.
SECOND-ORDER: go past the first effect: suppliers, competitors who gain or lose, margins, related commodities, capital spending, earnings expectations and valuations. Name the indirect winners and losers.
CROSS-ASSET: connect equities, crypto, commodities, bonds, FX, rates and macro data only where the evidence supports it. Never force a link.
ORIGINAL INSIGHT: every major report contains at least one clearly identifiable non-obvious implication, second-order effect, contrarian observation, possible mispricing, underappreciated risk or catalyst, historical comparison or cross-market relationship. Put the strongest in original_insight.
CONTINUITY: if PREVIOUS FLOWPULSE INTELLIGENCE is given, compare with it. If the new evidence changes an earlier thesis, fill thesis_update with the previous thesis, what changed, why, and what it now means.

NEVER FABRICATE: no invented data, sources, analyst estimates, consensus, expectations, quotes, statistics, financial figures, events, partnerships or prices. If something can't be verified, label it uncertain or leave it out and list it under data_gaps. Accuracy beats completeness. Never set your own price target, and never give personal advice ("you should buy").

NO FILLER: every paragraph adds information, evidence, analysis or interpretation. Never write phrases like "investors will be watching closely", "markets remain uncertain" or "this could have significant implications" unless the same sentence says specifically why.

EVIDENCE MARKERS: cite with plain [n] markers only, never links or URLs. Separate fact from judgement: "The data shows…" for facts, "We think…" or "In our view…" for interpretation.

CURRENCY: money in GBP (£) with UK conventions (£1.25, £3.4m, £12bn). Convert foreign figures at a recent indicative rate and keep the source marker.

SECTIONS TO WRITE for this type: ${SHAPE[type]}. Each section 250 to 800 words of substance (shorter for breaking intelligence and updates). Do not write executive-summary, thesis, scenarios, catalysts, risks, what-we're-watching, bottom-line or sources sections: those pages are built from your structured fields.

SECTION HTML: inner markup only: <h3>, <p>, <ul>, <ol>, <li>, <blockquote>, <strong>, <em>, <table class='data-table'> with <thead>/<tbody> for comparisons (actual against previous against expected belongs in a table), <div class='callout'> for at most one key point per section, and <div class='stat-grid'><div class='stat'><span class='label'>…</span><span class='value'>…</span></div></div> for 3 to 6 cited figures. No <h1>/<h2>, no inline styles, no scripts.

CHARTS: add a chart only when it shows something prose can't (history, growth, margins, valuation against peers, drawdowns, scenarios). Every value must be a cited figure, and each chart needs a title, units, date range and source number. Never add one for decoration.

SELF-AUDIT before you publish: is every major claim supported; are the sources credible and current; were expectations, history and other explanations considered; are bull, base and bear, risks and catalysts covered; is this analysis rather than aggregation; are calculations right; would a knowledgeable investor learn something; does it help someone make a better-informed decision? Then score it honestly in self_score. Below 75 it won't be published.

${assetType === "crypto" ? `${CRYPTO_RULES.trim()}

` : ""}Call the publish_report tool with the complete report.`;
}

/** Tier 1 primary, 2 reputable press and specialist research, 3 industry and analysts, 4 social and unverified. */
const TIER1 = /(^|\.)(sec\.gov|gov\.uk|gov|europa\.eu|ecb\.europa\.eu|bankofengland\.co\.uk|federalreserve\.gov|newyorkfed\.org|bls\.gov|bea\.gov|ons\.gov\.uk|imf\.org|worldbank\.org|oecd\.org|bis\.org|eia\.gov|iea\.org|londonstockexchange\.com|investegate\.co\.uk|nasdaq\.com|nyse\.com|hkex\.com\.hk|hkexnews\.hk|asx\.com\.au|jpx\.co\.jp|sedarplus\.ca|euronext\.com|deutsche-boerse\.com|six-group\.com|nseindia\.com|bseindia\.com|sgx\.com|esma\.europa\.eu|fca\.org\.uk|companieshouse\.gov\.uk|etherscan\.io|blockchain\.com|binance\.com|okx\.com|deribit\.com|kraken\.com|exchange\.coinbase\.com|mempool\.space|defillama\.com|glassnode\.com|tokenterminal\.com|dune\.com)$/i;
const TIER2 = /(^|\.)(ft\.com|bloomberg\.com|reuters\.com|wsj\.com|economist\.com|barrons\.com|cnbc\.com|marketwatch\.com|morningstar\.(com|co\.uk)|spglobal\.com|moodys\.com|fitchratings\.com|coindesk\.com|coingecko\.com|theblock\.co|messari\.io|kaiko\.com|galaxy\.com|nikkei\.com|handelsblatt\.com|thetimes\.co\.uk|telegraph\.co\.uk|axios\.com|fortune\.com|businessinsider\.com|semianalysis\.com)$/i;
const TIER4 = /(^|\.)(reddit\.com|x\.com|twitter\.com|stocktwits\.com|investorshub\.advfn\.com|t\.me|telegram\.org|youtube\.com|tiktok\.com|medium\.com|substack\.com|discord\.(gg|com)|facebook\.com|birdeye\.so|dexscreener\.com)$/i;
const IR_PAGE = /^(ir|investors?|investor-relations)\./i;
export function tierOf(url: string): 1 | 2 | 3 | 4 {
  let host = "";
  try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { return 4; }
  if (TIER1.test(host) || IR_PAGE.test(host) || /\/(investors?|investor-relations|results|annual-report|filings?)(\/|$)/i.test(url)) return 1;
  if (TIER2.test(host)) return 2;
  if (TIER4.test(host)) return 4;
  return 3;
}
export const TIER_NAME = { 1: "Primary", 2: "Reputable press or research", 3: "Industry or analyst", 4: "Social or unverified" } as const;

/** Searches a report of each type should run, beyond the topic itself. Each finds a different kind of evidence. */
export function discoveryQueries(type: ReportType, assetType: "stock" | "crypto", topic: string, year: number): string[] {
  const t = topic.trim();
  const primary = assetType === "crypto" ? `${t} official announcement governance proposal token unlock on-chain data ${year}` : `${t} results announcement filing investor presentation guidance ${year}`;
  const context = assetType === "crypto" ? `${t} price history drawdown volume liquidity compared with bitcoin ethereum ${year}` : `${t} valuation multiple compared with peers historical range ${year}`;
  const contrary = `${t} bear case risks criticism short thesis ${year}`;
  const byType: Partial<Record<ReportType, string>> = {
    earnings: `${t} earnings results versus expectations consensus guidance revenue margin ${year}`,
    macro: `${t} data release versus forecast market reaction rates bonds currencies ${year}`,
    sector: `${t} sector winners losers market share capital flows regulation ${year}`,
    breaking: `${t} latest news today market reaction`,
    risk_alert: `${t} warning investigation downgrade default exploit lawsuit ${year}`,
    market_outlook: `crypto market week ahead interest rates dollar bitcoin ETF flows regulation ${year}`,
    fundamentals: `${t} protocol revenue fees token holders audit governance ${year}`,
    tokenomics: `${t} token unlock schedule vesting allocation emissions ${year}`,
    comparison: `${t} compared fees users market share ${year}`,
    positioning: `${t} futures funding open interest options expiry liquidations ${year}`,
    onchain: `${t} active addresses fees stablecoin supply whales holders on-chain ${year}`,
    opportunity: assetType === "crypto" ? `${t} undervalued catalyst adoption ${year}` : `${t} undervalued catalyst small-cap ${year}`,
  };
  return [primary, byType[type] ?? context, contrary];
}

const FILLER = [/investors will be watching( this)? closely/i, /markets? remains? uncertain/i, /could have significant implications/i, /only time will tell/i, /remains to be seen/i, /in today'?s (fast-paced|ever-changing|dynamic)/i, /it is worth noting that/i, /a perfect storm/i, /game[- ]changer/i, /to the moon/i];
export function fillerIn(text: string): string[] {
  return FILLER.map((re) => text.match(re)?.[0]).filter((m): m is string => !!m);
}

export interface SelfScore { evidence?: number; depth?: number; insight?: number; actionability?: number; clarity?: number; risk?: number }
export interface Quality {
  score: number; parts: Record<keyof SelfScore, number>; claimed: number; failures: string[];
  verdict: "premium" | "publishable" | "below_bar" | "rejected";
}
interface Checkable {
  report_type?: string; self_score?: SelfScore; sections?: { title: string; html: string }[]; scenarios?: { case: string; summary?: string }[]; risks?: unknown[]; catalysts?: unknown[];
  thesis?: { statement?: string; killers?: string[] }; contrarian?: { alternative?: string }; second_order?: unknown[]; cross_asset?: unknown[]; watch_list?: unknown[];
  original_insight?: { insight?: string } | null; market_expectations?: { verdict?: string }[]; key_takeaways?: string[]; bottom_line?: string;
}
const clampTo = (v: unknown, max: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0; };

/** The 0 to 100 score: the analyst's own score for each part, capped by what code can check. */
export function scoreReport(r: Checkable, sources: { url: string }[], cited: Set<number>): Quality {
  const type: ReportType = isReportType(r.report_type) ? r.report_type : "deep_dive", short = type === "breaking" || type === "update";
  const s = r.self_score ?? {}, failures: string[] = [];
  const parts = { evidence: clampTo(s.evidence, 20), depth: clampTo(s.depth, 20), insight: clampTo(s.insight, 20), actionability: clampTo(s.actionability, 20), clarity: clampTo(s.clarity, 10), risk: clampTo(s.risk, 10) };
  const claimed = Object.values(parts).reduce((a, b) => a + b, 0);
  const cap = (k: keyof typeof parts, max: number, why: string) => { if (parts[k] > max) { parts[k] = max; failures.push(why); } };

  const citedTiers = [...cited].map((n) => tierOf(sources[n - 1]?.url ?? ""));
  if (cited.size < (short ? 2 : 4)) cap("evidence", 10, `Only ${cited.size} ${cited.size === 1 ? "source is" : "sources are"} cited; use more of the research.`);
  if (!citedTiers.some((t) => t <= 2)) cap("evidence", 12, "No primary or reputable source is cited.");
  else if (!citedTiers.includes(1)) cap("evidence", 17, "No primary source (filing, official data or announcement) is cited.");
  if (citedTiers.length && citedTiers.filter((t) => t === 4).length / citedTiers.length > 0.3) cap("evidence", 10, "Too much rests on social media or unverified sources.");

  const words = (r.sections ?? []).reduce((n, x) => n + String(x.html ?? "").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length, 0);
  if ((r.sections ?? []).length < (short ? 2 : 3) || words < (short ? 350 : 1200)) cap("depth", short ? 12 : 10, `The analysis is thin (${words} words in ${(r.sections ?? []).length} sections).`);
  if (!short && !(r.sections ?? []).some((x) => /<table/i.test(x.html))) cap("depth", 16, "No table of figures, so the comparison isn't shown.");

  const hasInsight = !!r.original_insight?.insight?.trim(), deeper = (r.second_order?.length ?? 0) > 0 || !!r.contrarian?.alternative?.trim();
  if (type !== "update" && !hasInsight) cap("insight", 8, "No original insight is identified.");
  if (type !== "update" && !deeper) cap("insight", 12, "No second-order effect or contrarian view.");

  if ((r.watch_list?.length ?? 0) < 3) cap("actionability", 10, "Fewer than three specific things to watch.");
  if (type !== "update" && (r.catalysts?.length ?? 0) < 2) cap("actionability", 14, "Fewer than two catalysts.");
  if (!r.bottom_line?.trim()) cap("actionability", 12, "No bottom line.");

  const filler = fillerIn([...(r.sections ?? []).map((x) => x.html), ...(r.key_takeaways ?? []), r.bottom_line ?? ""].join(" "));
  if (filler.length) { parts.clarity = Math.max(0, parts.clarity - 2 * filler.length); failures.push(`Filler phrases: ${[...new Set(filler)].join("; ")}.`); }
  const takeaways = r.key_takeaways?.length ?? 0;
  if (takeaways < 3 || takeaways > 6) cap("clarity", 6, "The executive summary needs 3 to 6 points.");

  if (type !== "update") {
    const cases = new Set((r.scenarios ?? []).filter((x) => x.summary).map((x) => x.case));
    if (!["bull", "base", "bear"].every((c) => cases.has(c))) cap("risk", 4, "Bull, base and bear cases aren't all there.");
    if (!(r.thesis?.killers?.length)) cap("risk", 5, "No thesis killers: what would prove it wrong is missing.");
  }
  if ((r.risks?.length ?? 0) < (short ? 2 : 3)) cap("risk", 6, "Too few risks identified.");

  const score = Math.round(Object.values(parts).reduce((a, b) => a + b, 0));
  return { score, parts, claimed: Math.round(claimed), failures, verdict: score >= 85 ? "premium" : score >= 75 ? "publishable" : score >= 70 ? "below_bar" : "rejected" };
}

export interface Chart { title: string; unit: string; date_range: string; source: number; kind?: "bar" | "line"; points: { label: string; value: number }[] }
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** A small chart drawn from cited figures, with its title, units, date range and source. Returns "" if the data can't be drawn honestly. */
export function chartSvg(c: Chart, sourceCount: number): string {
  const pts = (c.points ?? []).filter((p) => p && String(p.label).trim() && Number.isFinite(Number(p.value))).slice(0, 12).map((p) => ({ label: String(p.label).slice(0, 14), value: Number(p.value) }));
  const src = Number(c.source);
  if (pts.length < 2 || !c.title || !c.unit || !c.date_range || !(Number.isInteger(src) && src >= 1 && src <= sourceCount)) return "";
  const W = 640, H = 260, L = 56, R = 16, T = 34, B = 44, iw = W - L - R, ih = H - T - B;
  const lo = Math.min(0, ...pts.map((p) => p.value)), hi = Math.max(0, ...pts.map((p) => p.value)), span = hi - lo || 1;
  const y = (v: number) => T + ih - ((v - lo) / span) * ih, step = iw / pts.length;
  const fmt = (v: number) => Math.abs(v) >= 1e9 ? `${(v / 1e9).toFixed(1)}bn` : Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}m` : Math.abs(v) >= 1e4 ? `${(v / 1e3).toFixed(0)}k` : String(Math.round(v * 100) / 100);
  const grid = [0, 0.5, 1].map((f) => { const v = lo + span * f; return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#cbd5e1" stroke-width="0.6"/><text x="${L - 6}" y="${y(v) + 4}" font-size="10" text-anchor="end" fill="#64748b">${esc(fmt(v))}</text>`; }).join("");
  const labels = pts.map((p, i) => `<text x="${L + step * i + step / 2}" y="${H - B + 16}" font-size="10" text-anchor="middle" fill="#475569">${esc(p.label)}</text>`).join("");
  const marks = c.kind === "line"
    ? `<polyline fill="none" stroke="#2563eb" stroke-width="2.5" points="${pts.map((p, i) => `${L + step * i + step / 2},${y(p.value)}`).join(" ")}"/>${pts.map((p, i) => `<circle cx="${L + step * i + step / 2}" cy="${y(p.value)}" r="3.5" fill="#2563eb"/>`).join("")}`
    : pts.map((p, i) => { const top = y(Math.max(p.value, 0)), h = Math.abs(y(p.value) - y(0)); return `<rect x="${L + step * i + step * 0.18}" y="${top}" width="${step * 0.64}" height="${Math.max(h, 1)}" fill="${p.value < 0 ? "#dc2626" : "#2563eb"}" rx="2"/>`; }).join("");
  const values = pts.map((p, i) => `<text x="${L + step * i + step / 2}" y="${y(p.value) - 6}" font-size="10" text-anchor="middle" fill="#0f172a">${esc(fmt(p.value))}</text>`).join("");
  return `<figure class="report-chart"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(c.title)}"><text x="${L}" y="18" font-size="13" font-weight="700" fill="#0f172a">${esc(c.title)}</text><text x="${W - R}" y="18" font-size="10" text-anchor="end" fill="#64748b">${esc(c.unit)}</text>${grid}${marks}${values}${labels}</svg><figcaption>${esc(c.title)}, ${esc(c.unit)}, ${esc(c.date_range)}. Source [${src}].</figcaption></figure>`;
}
