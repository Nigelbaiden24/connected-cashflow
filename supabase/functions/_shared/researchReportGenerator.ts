// Shared AI research report generator used by both
// `generate-research-report-ai` (manual) and `run-research-scraper-schedules` (autopilot).
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { meteredFetch } from "./metered.ts";
import { blocksOf, grounded, nextStep, type LiveSource } from "./cryptoReport.ts";
import { type AnalystReport, type ReportSource, composeReport, escapeHtml } from "./reportComposer.ts";
import { discoveryQueries, INTERESTS, isReportType, REPORT_TYPES, researchBrief, scoreReport, tierOf, TIER_NAME, type Quality, type ReportType } from "./researchStandard.ts";

const CURATED_STOCK = [
  // Mainstream / mega-cap coverage
  "https://finance.yahoo.com",
  "https://www.marketwatch.com/latest-news",
  "https://seekingalpha.com",
  "https://www.ft.com/markets",
  "https://www.bloomberg.com/markets",
  // Small-cap, micro-cap, penny-stock, and high-potential discovery sources
  "https://www.benzinga.com/small-cap",
  "https://www.smallcaps.com.au",
  "https://www.stockhouse.com/news/penny-stock-news",
  "https://www.proactiveinvestors.co.uk/companies/news",
  "https://www.investorshub.advfn.com",
  "https://www.streetinsider.com/Small+Cap+News.html",
  "https://www.fool.com/investing/small-cap-stocks/",
  "https://www.nasdaq.com/market-activity/stocks/screener",
];
const CURATED_CRYPTO = [
  // Major coverage
  "https://www.coindesk.com",
  "https://decrypt.co",
  "https://cointelegraph.com",
  "https://messari.io/research",
  "https://defillama.com",
  // Low-cap, micro-cap, memecoin and high-potential discovery sources
  "https://www.coingecko.com/en/categories/small-cap",
  "https://www.coingecko.com/en/new-cryptocurrencies",
  "https://dexscreener.com/new-pairs",
  "https://www.coinmarketcap.com/new/",
  "https://www.coinmarketcap.com/gainers-losers/",
  "https://cryptoslate.com/coins/",
  "https://birdeye.so/find-gems",
  "https://www.bankless.com",
];

interface ScrapedSource {
  url: string;
  title?: string;
  excerpt?: string;
  markdown?: string;
  date?: string;
}

async function firecrawlSearch(query: string, limit: number): Promise<ScrapedSource[]> {
  const key = Deno.env.get("FIRECRAWL_API_KEY");
  if (!key) return [];
  try {
    const r = await meteredFetch("research-report-generator", "https://api.firecrawl.dev/v2/search", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query, limit, scrapeOptions: { formats: ["markdown"] } }),
    });
    const d = await r.json();
    const list = d?.data ?? d?.web?.results ?? [];
    return (Array.isArray(list) ? list : []).slice(0, limit).map((x: any) => ({
      url: x.url, title: x.title, excerpt: x.description, markdown: x.markdown, date: x.date ?? x.metadata?.publishedTime ?? x.metadata?.["article:published_time"] ?? undefined,
    }));
  } catch (_) { return []; }
}

async function firecrawlScrape(url: string): Promise<ScrapedSource | null> {
  const key = Deno.env.get("FIRECRAWL_API_KEY");
  if (!key) return null;
  try {
    const r = await meteredFetch("research-report-generator", "https://api.firecrawl.dev/v2/scrape", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ url, formats: ["markdown"], onlyMainContent: true }),
    });
    const d = await r.json();
    const doc = d?.data ?? d;
    return { url, title: doc?.metadata?.title, markdown: (doc?.markdown ?? "").slice(0, 8000), date: doc?.metadata?.publishedTime ?? doc?.metadata?.["article:published_time"] ?? undefined };
  } catch (_) { return null; }
}

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80)
    + "-" + Math.random().toString(36).slice(2, 7);
}

function imageBytesFromDataUrl(dataUrl: string): { bytes: Uint8Array; contentType: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return { bytes, contentType: match[1] };
}

function cleanForPrompt(value: unknown, limit = 700): string {
  return String(value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

async function createReportThumbnail(opts: {
  assetType: "stock" | "crypto";
  topic: string;
  ticker?: string;
  title: string;
  excerpt?: string;
  tags?: string[];
  firstPageHtml?: string;
  slug: string;
  admin: SupabaseClient;
}): Promise<string | null> {
  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) return null;

  const visualBrief = [
    `Report title: ${cleanForPrompt(opts.title, 220)}`,
    `Original topic: ${cleanForPrompt(opts.topic, 180)}`,
    opts.ticker ? `Ticker / asset: ${cleanForPrompt(opts.ticker, 40)}` : "",
    opts.excerpt ? `Report summary: ${cleanForPrompt(opts.excerpt, 360)}` : "",
    opts.tags?.length ? `Themes: ${opts.tags.slice(0, 6).map((t) => cleanForPrompt(t, 40)).join(", ")}` : "",
    opts.firstPageHtml ? `Evidence from report: ${cleanForPrompt(opts.firstPageHtml, 650)}` : "",
  ].filter(Boolean).join("\n");

  const prompt = `Create a bespoke 16:9 editorial thumbnail image for a FlowPulse institutional ${opts.assetType === "stock" ? "stock equity" : "crypto asset"} research report.

${visualBrief}

Image direction:
- Make the subject matter visibly specific to this report, not a generic finance background.
- Translate the company, sector, asset, catalyst, or macro theme into concrete visual symbols.
- Premium institutional research aesthetic: dark slate/black base, deep blue accents for stocks, refined purple/blue accents for crypto, realistic cinematic lighting.
- No readable text, no captions, no UI mockups, no brand logos, no watermarks.
- Sharp, high-end thumbnail composition with clear focal point and enough contrast for a report card image.`;

  try {
    const response = await meteredFetch("research-report-generator", "https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image",
        messages: [{ role: "user", content: prompt }],
        modalities: ["image", "text"],
      }),
    });
    if (!response.ok) throw new Error(`image gateway ${response.status}: ${(await response.text()).slice(0, 180)}`);
    const data = await response.json();
    const imageUrl: string | undefined = data?.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    const decoded = imageUrl ? imageBytesFromDataUrl(imageUrl) : null;
    if (!decoded) throw new Error("image gateway returned no usable image");

    const extension = decoded.contentType.includes("jpeg") || decoded.contentType.includes("jpg") ? "jpg" : "png";
    const filePath = `research-thumbnails/${opts.assetType}/${opts.slug}.${extension}`;
    const { error: uploadError } = await opts.admin.storage
      .from("reports")
      .upload(filePath, decoded.bytes, { contentType: decoded.contentType, upsert: true });
    if (uploadError) throw uploadError;

    const { data: publicUrl } = opts.admin.storage.from("reports").getPublicUrl(filePath);
    return publicUrl?.publicUrl ?? null;
  } catch (error) {
    console.error("AI thumbnail generation failed:", (error as Error).message);
    return null;
  }
}

const publishTool = {
    type: "function",
    function: {
      name: "publish_report",
      description: "Publish the finished FlowPulse Research report.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Institutional headline, max 90 characters" },
          subtitle: { type: "string", description: "One-line standfirst" },
          excerpt: { type: "string", description: "Two-sentence summary for the report card, max 240 characters" },
          stance: { type: "string", enum: ["Positive", "Neutral", "Cautious", "Negative"] },
          conviction: { type: "number", description: "0–5, one decimal: strength of evidence behind the stance" },
          horizon: { type: "string", description: "e.g. '6–12 months'" },
          key_takeaways: { type: "array", items: { type: "string" }, description: "3–6 crisp takeaways with [n] markers where factual" },
          key_metrics: {
            type: "array",
            description: "Up to 8 headline metrics taken from the sources",
            items: {
              type: "object",
              properties: {
                label: { type: "string" },
                value: { type: "string" },
                source: { type: "integer", description: "Source number the value comes from" },
                basis: { type: "string", enum: ["reported", "estimate", "calculated"] },
              },
              required: ["label", "value", "basis"],
            },
          },
          sections: {
            type: "array",
            items: {
              type: "object",
              properties: { title: { type: "string" }, html: { type: "string" } },
              required: ["title", "html"],
            },
          },
          scenarios: {
            type: "array",
            description: "Exactly three: bull, base, bear",
            items: {
              type: "object",
              properties: {
                case: { type: "string", enum: ["bull", "base", "bear"] },
                probability: { type: "number", description: "Subjective weighting in %, the three summing to 100" },
                summary: { type: "string" },
                drivers: { type: "array", items: { type: "string" } },
              },
              required: ["case", "summary"],
            },
          },
          catalysts: {
            type: "array",
            items: {
              type: "object",
              properties: {
                event: { type: "string" },
                timing: { type: "string" },
                direction: { type: "string", enum: ["positive", "negative", "uncertain"] },
              },
              required: ["event"],
            },
          },
          risks: {
            type: "array",
            items: {
              type: "object",
              properties: {
                risk: { type: "string" },
                likelihood: { type: "string", enum: ["low", "medium", "high"] },
                impact: { type: "string", enum: ["low", "medium", "high"] },
                mitigant: { type: "string" },
              },
              required: ["risk", "likelihood", "impact"],
            },
          },
          data_gaps: { type: "array", items: { type: "string" }, description: "What could not be verified from the sources" },
          report_type: { type: "string", enum: Object.keys(REPORT_TYPES), description: "The type written. 'update' if there is no significant new insight" },
          what_happened: { type: "string", description: "Two or three factual sentences with [n] markers" },
          why_it_matters: { type: "string", description: "The financial significance, specifically" },
          market_expectations: { type: "array", description: "Actual against expected, only where the sources give a reliable expectation", items: { type: "object", properties: { measure: { type: "string" }, expected: { type: "string" }, actual: { type: "string" }, verdict: { type: "string", enum: ["better", "in line", "worse", "unclear"] }, basis: { type: "string", description: "Consensus, guidance, previous period or historical norm, with [n]" } }, required: ["measure", "verdict"] } },
          thesis: { type: "object", properties: { statement: { type: "string", description: "The thesis in one or two sentences" }, killers: { type: "array", items: { type: "string" }, description: "Specific evidence that would prove the thesis wrong" } }, required: ["statement", "killers"] },
          contrarian: { type: "object", properties: { obvious_view: { type: "string" }, alternative: { type: "string" }, evidence: { type: "string" } } },
          second_order: { type: "array", items: { type: "object", properties: { effect: { type: "string" }, beneficiaries: { type: "string" }, losers: { type: "string" } }, required: ["effect"] } },
          cross_asset: { type: "array", items: { type: "string" }, description: "Only links the evidence supports" },
          original_insight: { type: "object", properties: { kind: { type: "string", enum: ["non-obvious implication", "second-order effect", "contrarian observation", "possible mispricing", "underappreciated risk", "underappreciated catalyst", "historical comparison", "cross-market relationship"] }, insight: { type: "string" } } },
          watch_list: { type: "array", items: { type: "object", properties: { indicator: { type: "string" }, why: { type: "string" }, trigger: { type: "string", description: "The level or event that would change the view" } }, required: ["indicator", "why"] } },
          bottom_line: { type: "string", description: "What the research means, in two or three sentences" },
          thesis_update: { type: "object", description: "Only if an earlier FlowPulse thesis is changed by the new evidence", properties: { previous: { type: "string" }, what_changed: { type: "string" }, why: { type: "string" }, now_means: { type: "string" } } },
          source_notes: { type: "array", description: "For each source relied on", items: { type: "object", properties: { source: { type: "integer" }, date: { type: "string" }, data_date: { type: "string" }, primary: { type: "boolean" }, confirmed: { type: "boolean" }, supports: { type: "string" } }, required: ["source", "supports"] } },
          charts: { type: "array", maxItems: 4, description: "Only where a chart shows what prose can't; every value cited", items: { type: "object", properties: { title: { type: "string" }, unit: { type: "string" }, date_range: { type: "string" }, source: { type: "integer" }, kind: { type: "string", enum: ["bar", "line"] }, points: { type: "array", minItems: 2, maxItems: 12, items: { type: "object", properties: { label: { type: "string" }, value: { type: "number" } }, required: ["label", "value"] } } }, required: ["title", "unit", "date_range", "source", "points"] } },
          interests: { type: "array", items: { type: "string", enum: [...INTERESTS] }, description: "Subscriber interests this report serves" },
          self_score: { type: "object", description: "Your honest score", properties: { evidence: { type: "number", minimum: 0, maximum: 20 }, depth: { type: "number", minimum: 0, maximum: 20 }, insight: { type: "number", minimum: 0, maximum: 20 }, actionability: { type: "number", minimum: 0, maximum: 20 }, clarity: { type: "number", minimum: 0, maximum: 10 }, risk: { type: "number", minimum: 0, maximum: 10 } }, required: ["evidence", "depth", "insight", "actionability", "clarity", "risk"] },
          tags: { type: "array", items: { type: "string" }, description: "3–6 short tags" },
        },
        required: ["title", "excerpt", "stance", "conviction", "key_takeaways", "key_metrics", "sections", "scenarios", "risks", "report_type", "what_happened", "why_it_matters", "watch_list", "bottom_line", "source_notes", "self_score"],
      },
    },
  };

  // Gemini 2.5 Pro writes the report (quality matters most here); if it fails
  // or returns nothing usable, one cheaper Flash attempt is made.
export async function writeReport(model: string, systemPrompt: string, userPrompt: string, feedback?: string): Promise<AnalystReport | null> {
    const aiRes = await meteredFetch("research-report-generator", "https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
          ...(feedback ? [{ role: "user", content: feedback }] : []),
        ],
        tools: [publishTool],
        tool_choice: { type: "function", function: { name: "publish_report" } },
      }),
    });
    if (aiRes.status === 402 || aiRes.status === 429) {
      const t = await aiRes.text();
      throw new Error(`AI gateway ${aiRes.status}: ${t.slice(0, 200)}`);
    }
    if (!aiRes.ok) {
      console.warn(`[report] ${model} returned ${aiRes.status}`);
      return null;
    }
    const aiJson = await aiRes.json();
    const args = aiJson?.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
    const parsed = args ? (() => { try { return JSON.parse(args); } catch { return null; } })() : null;
    if (!parsed?.title || !Array.isArray(parsed?.sections) || parsed.sections.length === 0) return null;
    return parsed as AnalystReport;
  }

  // The citations a report actually makes, counted from everything it wrote.
export function citations(r: AnalystReport, count: number): Set<number> {
    const text = JSON.stringify([r.sections, r.key_takeaways, r.what_happened, r.why_it_matters, r.thesis, r.contrarian, r.market_expectations, r.bottom_line, r.second_order]);
    const out = new Set<number>();
    for (const m of text.matchAll(/\[(\d{1,3}(?:\s*,\s*\d{1,3})*)\]/g)) for (const n of m[1]!.split(",")) { const v = Number(n.trim()); if (v >= 1 && v <= count) out.add(v); }
    for (const k of r.key_metrics ?? []) if (Number(k.source) >= 1 && Number(k.source) <= count) out.add(Number(k.source));
    return out;
  }

/** The parts of a saved report that come from its pages. */
export const bodyOf = (pages: { title: string; html: string }[]) => pages.map((p, i) =>
  `<section class="report-page" data-page="${i + 1}">
       <header class="report-page-header"><span class="page-number">Page ${i + 1} of ${pages.length}</span><h2 class="page-title">${escapeHtml(p.title)}</h2></header>
       <div class="report-page-body">${p.html}</div>
     </section>`).join("\n");
export const minutesOf = (pages: { html: string }[]) => Math.max(5, Math.round(pages.reduce((n, p) => n + p.html.replace(/<[^>]+>/g, " ").split(/\s+/).length, 0) / 220));
export const factsOf = (parsed: AnalystReport, quality: Quality, type: ReportType, sources: ReportSource[]) => ({
  report_type: type, score: quality.score, parts: quality.parts, claimed: quality.claimed, verdict: quality.verdict, failures: quality.failures, stance: parsed.stance, horizon: parsed.horizon ?? null,
  thesis: parsed.thesis ?? null, thesis_update: parsed.thesis_update ?? null, catalysts: parsed.catalysts ?? [], watch_list: parsed.watch_list ?? [], interests: (parsed.interests ?? []).filter((x) => (INTERESTS as readonly string[]).includes(x)), bottom_line: parsed.bottom_line ?? null,
  source_tiers: sources.map((x) => tierOf(x.url)),
});

/** What a report needs to be put together again after the CIO sends it back. Kept only while it is being checked. */
export interface Work { earlier?: boolean; context: string; sources: ReportSource[]; parsed: AnalystReport; type: ReportType; topic: string; ticker: string; date: string; score: Quality }

export async function runGeneration(opts: {
  assetType: "stock" | "crypto";
  topic: string;
  ticker?: string;
  extraUrls?: string[];
  createdBy: string;
  admin: SupabaseClient;
  /** Which kind of research to write. Defaults to a deep dive. */
  reportType?: ReportType | string;
  /** Crypto only: figures measured just before writing, and the question to answer. */
  live?: LiveSource[];
  question?: string;
  /** Crypto only: why recent reports were sent back, so this one doesn't repeat it. */
  lessons?: string[];
  /** A draft row already shown as being written, to fill in. */
  rowId?: string;
}) {
  const { assetType, topic, ticker = "", extraUrls = [], createdBy, admin } = opts;
  const reportType: ReportType = isReportType(opts.reportType) ? opts.reportType : "deep_dive";
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

  const year = new Date().getFullYear();
  const baseQuery = `${topic} ${assetType === "crypto" ? "cryptocurrency on-chain fundamentals analyst report" : "stock equity research earnings outlook"} ${year}`;
  const discoveryQuery = assetType === "crypto"
    ? `${topic} low cap altcoin micro-cap memecoin high potential ${year}`
    : `${topic} small-cap micro-cap penny stock catalyst breakout ${year}`;
  const curated = assetType === "crypto" ? CURATED_CRYPTO : CURATED_STOCK;
  // Search broadly: the topic itself, then primary sources, context or expectations, and the case against.
  // Low-cap discovery sources are only worth reading when the brief is to find an opportunity.
  const shuffled = [...curated].filter((u) => reportType === "opportunity" || tierOf(u) <= 3).sort(() => Math.random() - 0.5);
  const tasks: Promise<any>[] = [
    firecrawlSearch(baseQuery, 6),
    ...discoveryQueries(reportType, assetType, `${topic}${ticker ? ` ${ticker}` : ""}`, year).map((q) => firecrawlSearch(q, 5)),
    ...(reportType === "opportunity" ? [firecrawlSearch(discoveryQuery, 5)] : []),
    ...shuffled.slice(0, 3).map((u) => firecrawlScrape(u)),
    ...extraUrls.slice(0, 5).map((u) => firecrawlScrape(u)),
  ];
  // Crypto reports are written from figures measured now, not only from pages that quote old ones.
  const results = await Promise.all(tasks), live = opts.live ?? [];
  const seenUrl = new Set<string>();
  // Primary and reputable sources first, so they get the most room in the context and the lowest numbers.
  const sources: ScrapedSource[] = [...live, ...results.flat().filter((s): s is ScrapedSource => !!s && !!(s.markdown || s.excerpt) && !!s.url && !seenUrl.has(s.url) && !!seenUrl.add(s.url))
    .sort((a, b) => tierOf(a.url) - tierOf(b.url)).slice(0, 18)];

  // Continuity: what FlowPulse said before on this, so the new report can confirm or update it.
  // For a coin, only a published report of the same kind on the same subject counts as an earlier view.
  const prior = await (async () => {
    const pick = (cols: string) => { let q = admin.from("generated_research_reports").select(cols).eq("asset_type", assetType).order("created_at", { ascending: false }).limit(3); if (assetType === "crypto") q = q.eq("status", "promoted").eq("report_type", reportType); return ticker ? q.eq("ticker", ticker) : q.ilike("title", `%${topic.slice(0, 60).replace(/[%_]/g, "")}%`); };
    let r: any = await pick("title, excerpt, report_date, status, intelligence");
    if (r.error) r = await pick("title, excerpt, report_date, status");
    return ((r.data ?? []) as any[]).map((p) => {
      const t = p.intelligence?.thesis?.statement, k = p.intelligence?.thesis?.killers;
      return `- ${p.report_date} (${p.status}): ${p.title}. ${p.excerpt ?? ""}${p.intelligence?.stance ? ` Stance: ${p.intelligence.stance}.` : ""}${t ? ` Thesis: ${t}` : ""}${Array.isArray(k) && k.length ? ` Thesis killers: ${k.join("; ")}` : ""}`;
    }).join("\n");
  })().catch(() => "");

  const context = sources.map((s, i) =>
    `### Source ${i + 1}: ${s.title ?? s.url}\nURL: ${s.url}\nTier ${tierOf(s.url)} (${TIER_NAME[tierOf(s.url)]})${s.date ? ` · dated ${String(s.date).slice(0, 10)}` : ""}\n${(s.markdown || s.excerpt || "").slice(0, i < live.length ? 6000 : tierOf(s.url) <= 2 ? 3200 : 2200)}`
  ).join("\n\n---\n\n");

  const reportDate = new Date().toISOString().slice(0, 10);
  const systemPrompt = researchBrief(reportType, assetType);

  const userPrompt = `ASSET TYPE: ${assetType}
TOPIC / COMPANY / THEME: ${topic}${ticker ? ` (${ticker})` : ""}
REPORT DATE: ${reportDate}
REPORT TYPE: ${REPORT_TYPES[reportType]}${opts.question ? `\nTHE QUESTION TO ANSWER: ${cleanForPrompt(opts.question, 600)}` : ""}${opts.lessons?.length ? `
SENT BACK LATELY ON OTHER REPORTS. Don't repeat these faults:
- ${opts.lessons.map((l) => cleanForPrompt(l, 260)).join("\n- ")}` : ""}

PREVIOUS FLOWPULSE INTELLIGENCE ON THIS:
${prior || "(none)"}

RESEARCH CONTEXT (${sources.length} numbered sources):
${context || "(no external sources could be retrieved — keep the report short, qualitative and say so in data_gaps)"}`;

  const callAnalyst = (model: string, feedback?: string) => writeReport(model, systemPrompt, userPrompt, feedback);

  const reportSources: ReportSource[] = sources.map((s) => ({ url: s.url, title: s.title ?? null }));
  const citedIn = (r: AnalystReport) => citations(r, sources.length);
  // Score the draft. Below 70 it is researched again once with the reasons; still below 70, nothing is saved.
  let parsed = (await callAnalyst("google/gemini-2.5-pro")) ?? (await callAnalyst("google/gemini-2.5-flash"));
  if (!parsed) throw new Error("AI did not return a usable report");
  if (assetType === "crypto") parsed = grounded(parsed, blocksOf(context), !!prior);
  let quality: Quality = scoreReport(parsed, reportSources, citedIn(parsed));
  // A weak crypto draft goes on to the CIO and is corrected in a run of its own, so no single run takes too long.
  if (quality.verdict === "rejected" && assetType !== "crypto") {
    const again = await callAnalyst("google/gemini-2.5-pro", `Your draft scored ${quality.score}/100 against the FlowPulse research standard, below the 70 needed even to be reviewed. Fix these, using only the research context, then publish again:\n- ${quality.failures.join("\n- ")}\nIf the evidence can't support a major report, write report_type "update": a short, honest factual update.`).catch(() => null);
    if (again) { const q2 = scoreReport(again, reportSources, citedIn(again)); if (q2.score > quality.score) { parsed = again; quality = q2; } }
  }
  if (quality.verdict === "rejected" && assetType !== "crypto") throw new Error(`Not saved: the report scored ${quality.score}/100 against the research standard (70 needed). ${quality.failures.slice(0, 4).join(" ")}`);

  const pages = composeReport(parsed, { assetType, topic, ticker, reportDate }, reportSources, quality);
  if (pages.length < 3) throw new Error("AI returned no usable analysis sections");

  const title = String(parsed.title).slice(0, 200);
  const slug = slugify(title);
  const excerpt = String(parsed.excerpt ?? "").slice(0, 500);
  const interests = (parsed.interests ?? []).filter((x) => (INTERESTS as readonly string[]).includes(x));
  const aiTags = [...new Set([...(Array.isArray(parsed.tags) ? parsed.tags.slice(0, 8).map(String) : []), ...interests, ...(quality.verdict === "premium" ? ["Premium"] : [])])].slice(0, 12);
  const finalType: ReportType = isReportType(parsed.report_type) ? parsed.report_type : reportType;
  const crypto = assetType === "crypto";
  const work: Work = { context: context.slice(0, 60_000), sources: reportSources, parsed, type: finalType, topic, ticker, date: reportDate, score: quality, earlier: !!prior };
  // A crypto draft can't be published until the CIO has passed it: the database refuses anything under 75, so it is held at 74.
  const intelligence = { ...factsOf(parsed, quality, finalType, reportSources), ...(crypto ? { cio: { state: "revising", round: 0, plain: true, at: new Date().toISOString() }, work } : {}) }, barred = crypto ? Math.min(quality.score, 74) : quality.score;

  const generatedHero = await createReportThumbnail({
    assetType,
    topic,
    ticker,
    title,
    excerpt,
    tags: aiTags,
    firstPageHtml: pages[0]?.html,
    slug,
    admin,
  });

  // Curated, verified Unsplash photo IDs (no ixid/ix params — those expire and 404).
  // Safety fallback only. Primary thumbnails are AI-generated from the actual report.
  const STOCK_HEROES = [
    "photo-1611974789855-9c2a0a7236a3", // bull statue
    "photo-1590283603385-17ffb3a7f29f", // trading floor
    "photo-1554260570-9140fd3b7614",   // financial district
    "photo-1590283603385-17ffb3a7f29f",
    "photo-1559526324-4b87b5e36e44",   // charts
    "photo-1604594849809-dfedbc827105", // skyscrapers
    "photo-1611324586060-04bcc4eee1b9", // ticker
    "photo-1642784353700-3aef5f8b9396", // candlesticks
    "photo-1591696205602-2f950c417cb9", // wall street
    "photo-1607968565043-36af90dde238", // boardroom
  ];
  const CRYPTO_HEROES = [
    "photo-1518546305927-5a555bb7020d", // bitcoin
    "photo-1639762681485-074b7f938ba0", // crypto chart
    "photo-1640340434855-6084b1f4901c", // eth coin
    "photo-1621932953986-15fcfb2d6669", // crypto neon
    "photo-1620321023374-d1a68fbc720d", // chart blue
    "photo-1641932969982-21a13d4a8b14", // crypto data
    "photo-1622630998477-20aa696ecb05", // bitcoin city
    "photo-1518544866330-95a2bec01dc3", // chains
    "photo-1639825988283-39e5408b75e8", // server
    "photo-1640161339155-3d76a3b3a1c8", // tokens
  ];
  const pool = assetType === "crypto" ? CRYPTO_HEROES : STOCK_HEROES;
  let hashSeed = 0;
  for (const ch of title) hashSeed = (hashSeed * 31 + ch.charCodeAt(0)) >>> 0;
  const heroId = pool[hashSeed % pool.length];
  const heroFallback = `https://images.unsplash.com/${heroId}?w=1600&q=80&auto=format&fit=crop`;

  const combinedHtml = bodyOf(pages);

  const row = {
      asset_type: assetType,
      title,
      slug,
      ticker: ticker || null,
      excerpt,
      hero_image_url: generatedHero ?? heroFallback,
      html_content: combinedHtml,
      pages,
      page_count: pages.length,
      report_date: reportDate,
      ai_score: Math.max(0, Math.min(5, Number(parsed.conviction ?? 3))),
      ai_tags: aiTags,
      sources: sources.map((s) => ({ url: s.url, title: s.title ?? null })),
      reading_time_minutes: minutesOf(pages),
      status: "draft",
      created_by: createdBy,
  };
  // The score, type and thesis are kept for the publishing bar and for the next report on the same subject.
  const full = { ...row, intelligence, quality_score: barred, report_type: finalType }, back = "id, slug, page_count", table = () => admin.from("generated_research_reports");
  let saved: any = await (opts.rowId ? table().update(full).eq("id", opts.rowId).select(back).single() : table().insert(full).select(back).single());
  // Without the columns for the CIO's ruling a crypto draft couldn't be held back, so only company reports may be saved without them.
  if (!crypto && saved.error && /intelligence|quality_score|report_type|column/i.test(saved.error.message)) saved = await table().insert(row).select(back).single();
  if (saved.error) throw saved.error;
  if (crypto) await nextStep({ revise: saved.data.id });

  return { report: saved.data, sourceCount: sources.length, pageCount: pages.length, quality: { score: quality.score, verdict: quality.verdict, failures: quality.failures, type: finalType } };
}
