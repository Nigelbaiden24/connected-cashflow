// Builds FlowPulse Research report pages from the analyst's structured output.
// The AI writes the analysis; everything that must be exact — the summary
// page, scenario/risk/catalyst tables, the numbered sources and the
// disclosures — is assembled here from data, so it is consistent on every
// report and citations can only point at sources that were really read.
// Pure module (no Deno APIs) so it can be unit-tested with Node.
import { chartSvg, REPORT_TYPES, TIER_NAME, tierOf, type Chart, type Quality, type SelfScore } from "./researchStandard.ts";

export interface ReportSource {
  url: string;
  title?: string | null;
}

export interface KeyMetric {
  label: string;
  value: string;
  source?: number | null;
  basis?: "reported" | "estimate" | "calculated";
}

export interface Scenario {
  case: "bull" | "base" | "bear";
  probability?: number | null;
  summary: string;
  drivers?: string[];
}

export interface Risk {
  risk: string;
  likelihood?: "low" | "medium" | "high";
  impact?: "low" | "medium" | "high";
  mitigant?: string;
}

export interface Catalyst {
  event: string;
  timing?: string;
  direction?: "positive" | "negative" | "uncertain";
}

export interface AnalystReport {
  title: string;
  subtitle?: string;
  excerpt: string;
  stance: "Positive" | "Neutral" | "Cautious" | "Negative";
  conviction: number;
  horizon?: string;
  key_takeaways: string[];
  key_metrics: KeyMetric[];
  sections: Array<{ title: string; html: string }>;
  scenarios?: Scenario[];
  risks?: Risk[];
  catalysts?: Catalyst[];
  data_gaps?: string[];
  tags?: string[];
  // The research standard's fields. All optional, so older reports still compose.
  report_type?: string;
  what_happened?: string;
  why_it_matters?: string;
  market_expectations?: { measure: string; expected?: string; actual?: string; verdict?: "better" | "in line" | "worse" | "unclear"; basis?: string }[];
  thesis?: { statement?: string; killers?: string[] };
  contrarian?: { obvious_view?: string; alternative?: string; evidence?: string };
  second_order?: { effect: string; beneficiaries?: string; losers?: string }[];
  cross_asset?: string[];
  original_insight?: { kind?: string; insight?: string } | null;
  watch_list?: { indicator: string; why?: string; trigger?: string }[];
  bottom_line?: string;
  thesis_update?: { previous?: string; what_changed?: string; why?: string; now_means?: string } | null;
  source_notes?: { source: number; date?: string; data_date?: string; primary?: boolean; supports?: string; confirmed?: boolean }[];
  charts?: Chart[];
  interests?: string[];
  self_score?: SelfScore;
}

export interface ReportMeta {
  assetType: "stock" | "crypto";
  topic: string;
  ticker?: string;
  reportDate: string; // YYYY-MM-DD
}

export interface ReportPage {
  title: string;
  html: string;
}

export function escapeHtml(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const ALLOWED_TAGS = new Set([
  "h2", "h3", "h4", "p", "ul", "ol", "li", "blockquote", "table", "thead", "tbody", "tr", "th", "td",
  "figure", "figcaption", "div", "span", "sup", "a", "strong", "em", "b", "i", "br", "hr", "small",
]);
const ALLOWED_CLASSES = new Set(["lede", "callout", "stat-grid", "stat", "label", "value", "data-table", "note", "fact", "estimate", "inference"]);

// Allow-list sanitiser for model-written HTML. Readers sanitise again with
// DOMPurify; this keeps stored reports clean for PDF export and email.
export function sanitizeHtml(html: string): string {
  let out = String(html ?? "");
  out = out.replace(/<(script|style|iframe|object|embed|link|meta|form|input|button|svg|math|noscript|template)\b[\s\S]*?(<\/\1\s*>|$)/gi, "");
  out = out.replace(/<!--[\s\S]*?-->/g, "");
  out = out.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (full, tagRaw: string, attrs: string) => {
    const tag = tagRaw.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return "";
    if (full.startsWith("</")) return `</${tag}>`;
    const kept: string[] = [];
    const attrRe = /([a-zA-Z-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g;
    let m: RegExpExecArray | null;
    while ((m = attrRe.exec(attrs))) {
      const name = m[1].toLowerCase();
      const value = m[3] ?? m[4] ?? m[5] ?? "";
      if (name === "class") {
        const cls = value.split(/\s+/).filter((c) => ALLOWED_CLASSES.has(c));
        if (cls.length) kept.push(`class="${cls.join(" ")}"`);
      } else if (name === "href" && tag === "a" && /^https?:\/\//i.test(value.trim())) {
        kept.push(`href="${escapeHtml(value.trim())}"`, `target="_blank"`, `rel="noopener noreferrer"`);
      } else if ((name === "colspan" || name === "rowspan") && /^\d{1,2}$/.test(value)) {
        kept.push(`${name}="${value}"`);
      }
    }
    const selfClosing = tag === "br" || tag === "hr";
    return `<${tag}${kept.length ? " " + kept.join(" ") : ""}${selfClosing ? " /" : ""}>`;
  });
  return out.trim();
}

// Turns [n] / [n, m] markers into links to the real source list. Markers that
// point at a source that does not exist are removed, so a report can never
// cite something that was not read. Returns the html and the cited numbers.
export function linkCitations(html: string, sources: ReportSource[]): { html: string; cited: Set<number> } {
  const cited = new Set<number>();
  // Drop any links the model wrapped around markers itself; we rebuild them.
  let out = html.replace(/<sup>\s*<a[^>]*>\s*(\[[\d,\s]+\])\s*<\/a>\s*<\/sup>/g, "$1");
  out = out.replace(/\[(\d{1,3}(?:\s*,\s*\d{1,3})*)\]/g, (_m, list: string) => {
    const nums = list.split(",").map((n) => Number(n.trim())).filter((n) => n >= 1 && n <= sources.length);
    if (!nums.length) return "";
    return nums.map((n) => {
      cited.add(n);
      return `<sup class="cite"><a href="${escapeHtml(sources[n - 1].url)}" target="_blank" rel="noopener noreferrer">[${n}]</a></sup>`;
    }).join("");
  });
  return { html: out, cited };
}

const STANCE_NOTE: Record<AnalystReport["stance"], string> = {
  Positive: "The evidence reviewed supports a constructive view over the stated horizon.",
  Neutral: "The evidence reviewed is balanced; no strong directional view is taken.",
  Cautious: "The evidence reviewed points to elevated risk relative to the potential upside.",
  Negative: "The evidence reviewed points to a weak risk/reward over the stated horizon.",
};

function clampConviction(n: unknown): number {
  const v = Number(n);
  return Number.isFinite(v) ? Math.max(0, Math.min(5, Math.round(v * 10) / 10)) : 3;
}

function basisLabel(m: KeyMetric): string {
  if (m.basis === "estimate") return "Estimate";
  if (m.basis === "calculated") return "Calculated";
  return "Reported";
}

function metricSourceMarker(m: KeyMetric, sources: ReportSource[]): string {
  const n = Number(m.source);
  return Number.isInteger(n) && n >= 1 && n <= sources.length ? ` [${n}]` : "";
}

function summaryPage(r: AnalystReport, meta: ReportMeta, sources: ReportSource[]): ReportPage {
  const conviction = clampConviction(r.conviction);
  const metrics = (r.key_metrics ?? []).filter((m) => m?.label && m?.value).slice(0, 8);
  const takeaways = (r.key_takeaways ?? []).filter(Boolean).slice(0, 6);
  const asset = meta.ticker ? `${escapeHtml(meta.topic)} (${escapeHtml(meta.ticker)})` : escapeHtml(meta.topic);
  const html = [
    `<div class="stat-grid">`,
    // A stance on a coin could read as a recommendation, so crypto reports show how strong the evidence is and leave the view out.
    meta.assetType === "crypto" ? "" : `<div class="stat"><span class="label">Stance</span><span class="value">${escapeHtml(r.stance)}</span></div>`,
    `<div class="stat"><span class="label">${meta.assetType === "crypto" ? "Strength of evidence" : "Conviction"}</span><span class="value">${conviction.toFixed(1)} / 5</span></div>`,
    `<div class="stat"><span class="label">Horizon</span><span class="value">${escapeHtml(r.horizon || "12 months")}</span></div>`,
    // Without a ticker the subject is a whole sentence, which is the title already.
    meta.assetType === "crypto" && !meta.ticker ? "" : `<div class="stat"><span class="label">Coverage</span><span class="value">${asset}</span></div>`,
    r.report_type && r.report_type in REPORT_TYPES ? `<div class="stat"><span class="label">Report type</span><span class="value">${escapeHtml(REPORT_TYPES[r.report_type as keyof typeof REPORT_TYPES])}</span></div>` : "",
    `</div>`,
    r.thesis_update?.what_changed ? `<div class="callout"><h3>THESIS UPDATE</h3>${r.thesis_update.previous ? `<p><strong>Previous thesis:</strong> ${escapeHtml(r.thesis_update.previous)}</p>` : ""}<p><strong>What changed:</strong> ${escapeHtml(r.thesis_update.what_changed)}</p>${r.thesis_update.why ? `<p><strong>Why:</strong> ${escapeHtml(r.thesis_update.why)}</p>` : ""}${r.thesis_update.now_means ? `<p><strong>What it means now:</strong> ${escapeHtml(r.thesis_update.now_means)}</p>` : ""}</div>` : "",
    `<p class="lede">${escapeHtml(r.excerpt)}</p>`,
    r.what_happened ? `<h3>What happened</h3><p>${escapeHtml(r.what_happened)}</p>` : "",
    r.why_it_matters ? `<h3>Why it matters</h3><p>${escapeHtml(r.why_it_matters)}</p>` : "",
    meta.assetType === "crypto" ? "" : `<p>${escapeHtml(STANCE_NOTE[r.stance] ?? STANCE_NOTE.Neutral)}</p>`,
    takeaways.length
      ? `<div class="callout"><h3>Executive summary</h3><ul>${takeaways.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul></div>`
      : "",
    metrics.length
      ? `<h3>Key metrics</h3><table class="data-table"><thead><tr><th>Metric</th><th>Value</th><th>Basis</th></tr></thead><tbody>${
          metrics.map((m) => `<tr><td>${escapeHtml(m.label)}</td><td>${escapeHtml(m.value)}${metricSourceMarker(m, sources)}</td><td>${basisLabel(m)}</td></tr>`).join("")
        }</tbody></table>`
      : "",
  ].join("");
  return { title: "Executive Summary", html };
}

const CASE_LABEL = { bull: "Bull case", base: "Base case", bear: "Bear case" } as const;
// For a coin, odds or a direction would read as a forecast, so conditions are described and nothing more.
const CONDITION_LABEL = { bull: "If conditions improve", base: "If little changes", bear: "If conditions worsen" } as const;
const VERDICT_LABEL = { better: "Better than expected", "in line": "In line", worse: "Worse than expected", unclear: "No reliable expectation" } as const;

/** Thesis, bull/base/bear, what would prove it wrong, the contrarian view and expectations. */
function thesisPage(r: AnalystReport, crypto: boolean): ReportPage | null {
  const label = crypto ? CONDITION_LABEL : CASE_LABEL;
  const scenarios = (r.scenarios ?? []).filter((x) => x?.summary), killers = (r.thesis?.killers ?? []).filter(Boolean).slice(0, 6), exp = (r.market_expectations ?? []).filter((m) => m?.measure).slice(0, 8);
  if (!r.thesis?.statement && !scenarios.length && !killers.length && !r.contrarian?.alternative && !exp.length) return null;
  const order = { bull: 0, base: 1, bear: 2 } as const, parts: string[] = [];
  if (r.thesis?.statement) parts.push(`<h3>Our thesis</h3><p class="lede">${escapeHtml(r.thesis.statement)}</p>`);
  if (exp.length) parts.push(`<h3>What happened against what was expected</h3><table class="data-table"><thead><tr><th>Measure</th><th>Expected</th><th>Actual</th><th>Verdict</th></tr></thead><tbody>${exp.map((m) => `<tr><td>${escapeHtml(m.measure)}</td><td>${escapeHtml(m.expected || "—")}</td><td>${escapeHtml(m.actual || "—")}</td><td>${escapeHtml(VERDICT_LABEL[m.verdict ?? "unclear"] ?? m.verdict)}${m.basis ? `<br/><small>${escapeHtml(m.basis)}</small>` : ""}</td></tr>`).join("")}</tbody></table><p class="note">Expectations are shown only where the sources give a reliable figure.</p>`);
  for (const sc of [...scenarios].sort((a, b) => (order[a.case] ?? 1) - (order[b.case] ?? 1))) {
    const p = Number(sc.probability), prob = !crypto && Number.isFinite(p) && p > 0 ? ` (${Math.round(p <= 1 ? p * 100 : p)}% weighting)` : "";
    parts.push(`<h3>${label[sc.case] ?? escapeHtml(sc.case)}${prob}</h3><p>${escapeHtml(sc.summary)}</p>${(sc.drivers ?? []).length ? `<ul>${(sc.drivers ?? []).slice(0, 5).map((d) => `<li>${escapeHtml(d)}</li>`).join("")}</ul>` : ""}`);
  }
  if (killers.length) parts.push(`<div class="callout"><h3>${crypto ? "What would prove this wrong" : "Thesis killers"}</h3><p>Evidence that would make this thesis wrong:</p><ul>${killers.map((k) => `<li>${escapeHtml(k)}</li>`).join("")}</ul></div>`);
  if (r.contrarian?.alternative) parts.push(`<h3>What if the obvious reading is wrong?</h3>${r.contrarian.obvious_view ? `<p><strong>The obvious reading:</strong> ${escapeHtml(r.contrarian.obvious_view)}</p>` : ""}<p><strong>The alternative:</strong> ${escapeHtml(r.contrarian.alternative)}</p>${r.contrarian.evidence ? `<p><strong>The evidence for it:</strong> ${escapeHtml(r.contrarian.evidence)}</p>` : ""}`);
  if (scenarios.length) parts.push(`<p class="note">${crypto ? "These describe conditions. They aren't forecasts, and no odds are given because none can be measured." : "Weightings are the analyst's subjective judgement, not forecasts."}</p>`);
  return { title: "Thesis and Scenarios", html: parts.join("") };
}

/** The non-obvious part: original insight, second-order effects and cross-asset links. */
function beyondPage(r: AnalystReport): ReportPage | null {
  const second = (r.second_order ?? []).filter((x) => x?.effect).slice(0, 8), cross = (r.cross_asset ?? []).filter(Boolean).slice(0, 6);
  if (!r.original_insight?.insight && !second.length && !cross.length) return null;
  const parts: string[] = [];
  if (r.original_insight?.insight) parts.push(`<div class="callout"><h3>${escapeHtml(r.original_insight.kind ? r.original_insight.kind[0]!.toUpperCase() + r.original_insight.kind.slice(1) : "What isn't obvious")}</h3><p>${escapeHtml(r.original_insight.insight)}</p></div>`);
  if (second.length) parts.push(`<h3>Second-order effects</h3><table class="data-table"><thead><tr><th>Effect</th><th>Who could benefit</th><th>Who could lose</th></tr></thead><tbody>${second.map((x) => `<tr><td>${escapeHtml(x.effect)}</td><td>${escapeHtml(x.beneficiaries || "—")}</td><td>${escapeHtml(x.losers || "—")}</td></tr>`).join("")}</tbody></table>`);
  if (cross.length) parts.push(`<h3>Across markets</h3><ul>${cross.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>`);
  return { title: "Beyond the Headline", html: parts.join("") };
}
const LEVEL = (v?: string) => (v ? v[0].toUpperCase() + v.slice(1) : "—");

function outlookPage(r: AnalystReport, scenariosShown: boolean, crypto: boolean): ReportPage | null {
  const scenarios = scenariosShown ? [] : (r.scenarios ?? []).filter((s) => s?.summary);
  const watch = (r.watch_list ?? []).filter((w) => w?.indicator).slice(0, 8);
  const risks = (r.risks ?? []).filter((x) => x?.risk).slice(0, 8);
  const catalysts = (r.catalysts ?? []).filter((c) => c?.event).slice(0, 8);
  if (!scenarios.length && !risks.length && !catalysts.length && !watch.length && !r.bottom_line) return null;
  const order = { bull: 0, base: 1, bear: 2 } as const;
  const parts: string[] = [];
  if (scenarios.length) {
    parts.push(
      `<h3>Scenario analysis</h3><table class="data-table"><thead><tr><th>Scenario</th>${crypto ? "" : "<th>Probability</th>"}<th>Outline</th><th>Key drivers</th></tr></thead><tbody>`,
      ...[...scenarios].sort((a, b) => (order[a.case] ?? 1) - (order[b.case] ?? 1)).map((s) => {
        const p = Number(s.probability);
        const prob = Number.isFinite(p) && p > 0 ? `${Math.round(p <= 1 ? p * 100 : p)}%` : "—";
        return `<tr><td><strong>${(crypto ? CONDITION_LABEL : CASE_LABEL)[s.case] ?? escapeHtml(s.case)}</strong></td>${crypto ? "" : `<td>${prob}</td>`}<td>${escapeHtml(s.summary)}</td><td>${
          (s.drivers ?? []).slice(0, 4).map(escapeHtml).join("; ") || "—"
        }</td></tr>`;
      }),
      `</tbody></table>${crypto ? "" : `<p class="note">Probabilities are the analyst's subjective weighting, not forecasts.</p>`}`,
    );
  }
  if (catalysts.length) {
    parts.push(
      `<h3>${crypto ? "Dates and events" : "Catalyst calendar"}</h3><table class="data-table"><thead><tr><th>Event</th><th>Expected timing</th>${crypto ? "" : "<th>Likely direction</th>"}</tr></thead><tbody>`,
      ...catalysts.map((c) => `<tr><td>${escapeHtml(c.event)}</td><td>${escapeHtml(c.timing || "Unconfirmed")}</td>${crypto ? "" : `<td>${LEVEL(c.direction ?? "uncertain")}</td>`}</tr>`),
      `</tbody></table>`,
    );
  }
  if (risks.length) {
    parts.push(
      `<h3>Risk matrix</h3><table class="data-table"><thead><tr><th>Risk</th><th>Likelihood</th><th>Impact</th><th>${crypto ? "What to monitor" : "Mitigant / what to monitor"}</th></tr></thead><tbody>`,
      ...risks.map((x) => `<tr><td>${escapeHtml(x.risk)}</td><td>${LEVEL(x.likelihood)}</td><td>${LEVEL(x.impact)}</td><td>${escapeHtml(x.mitigant || "—")}</td></tr>`),
      `</tbody></table>`,
    );
  }
  if (watch.length) {
    parts.push(
      `<h3>What we're watching</h3><table class="data-table"><thead><tr><th>Indicator or event</th><th>Why it matters</th><th>What would change our view</th></tr></thead><tbody>`,
      ...watch.map((w) => `<tr><td>${escapeHtml(w.indicator)}</td><td>${escapeHtml(w.why || "—")}</td><td>${escapeHtml(w.trigger || "—")}</td></tr>`),
      `</tbody></table>`,
    );
  }
  if (r.bottom_line) parts.push(`<div class="callout"><h3>Bottom line</h3><p>${escapeHtml(r.bottom_line)}</p></div>`);
  return { title: scenariosShown ? "Catalysts, Risks and What We're Watching" : "Scenarios, Catalysts & Risks", html: parts.join("") };
}

function hostOf(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

function sourcesPage(r: AnalystReport, meta: ReportMeta, sources: ReportSource[], cited: Set<number>, quality?: Quality): ReportPage {
  const notes = new Map((r.source_notes ?? []).filter((x) => Number.isInteger(Number(x?.source))).map((x) => [Number(x.source), x]));
  const list = sources.map((s, i) => {
    const n = i + 1, note = notes.get(n), tier = tierOf(s.url);
    const label = escapeHtml(s.title || hostOf(s.url));
    const detail = [`Tier ${tier}, ${TIER_NAME[tier].toLowerCase()}`, note?.date ? `published ${escapeHtml(note.date)}` : "", note?.data_date ? `data to ${escapeHtml(note.data_date)}` : "", note?.confirmed === false ? "unconfirmed" : "", note?.supports ? `supports: ${escapeHtml(note.supports)}` : ""].filter(Boolean).join("; ");
    return `<li${cited.has(n) ? "" : ' class="note"'}><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${label}</a> — ${escapeHtml(hostOf(s.url))}${cited.has(n) ? "" : " (consulted, not cited)"}<br/><small>${detail}</small></li>`;
  }).join("");
  const gaps = (r.data_gaps ?? []).filter(Boolean).slice(0, 8);
  const html = [
    `<h3>Sources</h3>`,
    sources.length ? `<ol>${list}</ol>` : `<p>No external sources could be retrieved for this report; it relies on general market knowledge and should be read as indicative only.</p>`,
    gaps.length ? `<h3>Data limitations</h3><ul>${gaps.map((g) => `<li>${escapeHtml(g)}</li>`).join("")}</ul>` : "",
    `<h3>Methodology</h3>`,
    quality ? `<p>Intelligence score ${quality.score} / 100 (evidence ${quality.parts.evidence}/20, depth ${quality.parts.depth}/20, original insight ${quality.parts.insight}/20, actionability ${quality.parts.actionability}/20, clarity ${quality.parts.clarity}/10, risk and alternatives ${quality.parts.risk}/10). FlowPulse publishes only reports scoring 75 or more; 85 or more is premium. Sources are ranked from Tier 1 (filings, official data, announcements) to Tier 4 (social media, never used as proof).</p>` : "",
    `<p>FlowPulse Research gathered ${sources.length} public source${sources.length === 1 ? "" : "s"} on ${escapeHtml(meta.reportDate)} and produced this report with AI-assisted analysis under FlowPulse's research rules: figures must come from the cited sources or be labelled as estimates; facts, estimates and interpretation are kept separate; both bull and bear cases are presented. Monetary values are shown in GBP; foreign-currency figures are converted at a recent indicative rate.</p>`,
    `<h3>Important information</h3>`,
    `<p class="note">This report is general market research for information purposes only. It is not personal investment advice or a recommendation to buy or sell any ${meta.assetType === "crypto" ? "digital asset" : "security"}, and it does not take account of any individual's objectives or circumstances. The value of investments can fall as well as rise and you may get back less than you invest.${meta.assetType === "crypto" ? " Cryptoassets are high-risk and largely unregulated in the UK; you are unlikely to be protected if something goes wrong." : ""} Past performance is not a reliable indicator of future results. Information is believed accurate at the date shown but is not guaranteed.</p>`,
  ].join("");
  return { title: "Sources, Methodology & Disclosures", html };
}

export function composeReport(r: AnalystReport, meta: ReportMeta, sources: ReportSource[], quality?: Quality): ReportPage[] {
  const allCited = new Set<number>();
  const cite = (html: string) => {
    const linked = linkCitations(sanitizeHtml(html), sources);
    linked.cited.forEach((n) => allCited.add(n));
    return linked.html;
  };

  const pages: ReportPage[] = [];
  const summary = summaryPage(r, meta, sources);
  pages.push({ title: summary.title, html: cite(summary.html) });

  for (const s of (r.sections ?? []).slice(0, 10)) {
    const html = cite(s?.html ?? "");
    if (html.replace(/<[^>]+>/g, "").trim().length < 40) continue;
    pages.push({ title: String(s.title ?? "Analysis").slice(0, 120), html });
  }

  // Charts are drawn here from cited figures, after the model's HTML is cleaned, and sit on the numbers page if there is one.
  const charts = (r.charts ?? []).slice(0, 4).map((c) => chartSvg(c, sources.length)).filter(Boolean).map((svg) => { const l = linkCitations(svg, sources); l.cited.forEach((n) => allCited.add(n)); return l.html; });
  if (charts.length) {
    const at = pages.findIndex((p) => /number|financial|data|on-chain/i.test(p.title));
    if (at > 0) pages[at] = { ...pages[at]!, html: pages[at]!.html + charts.join("") };
    else pages.push({ title: "The Numbers in Charts", html: charts.join("") });
  }

  const thesis = thesisPage(r, meta.assetType === "crypto");
  if (thesis) pages.push({ title: thesis.title, html: cite(thesis.html) });
  const beyond = beyondPage(r);
  if (beyond) pages.push({ title: beyond.title, html: cite(beyond.html) });
  const outlook = outlookPage(r, !!thesis && (r.scenarios ?? []).length > 0, meta.assetType === "crypto");
  if (outlook) pages.push({ title: outlook.title, html: cite(outlook.html) });

  pages.push(sourcesPage(r, meta, sources, allCited, quality));
  return pages;
}
