// FlowPulse Admin Agent — an operations copilot for /admin.
// Read tools run immediately with the admin's own token (RLS applies).
// Action tools are never executed by the model: they come back as proposals
// the admin confirms in the UI, which then calls this function with
// { execute: { tool, args } }.
import { siteOf } from "../_shared/sourcing/directory.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { meteredFetch } from "../_shared/metered.ts";
import { identify } from "../_shared/guard.ts";
import { Desk, DESK_BRIEF, DESK_NAMES, DESK_TOOLS, SCAN_CATEGORIES, stepLabel } from "../_shared/agentDesk.ts";
import { describeIntel, INTEL_ACTION_NAMES, INTEL_ACTIONS, INTEL_BRIEF, INTEL_NAMES, INTEL_TOOLS, OpportunityDesk, runIntelAction } from "../_shared/intelligence/desk.ts";
import { OFFICIAL_BRIEF, OFFICIAL_NAMES, OFFICIAL_TOOLS, runOfficial } from "../_shared/officialData.ts";
import { AFRICA_BRIEF, AFRICA_NAMES, AFRICA_TOOLS, runAfrica } from "../_shared/africa/desk.ts";
import { XRAY_BRIEF, XRAY_NAMES, XRAY_TOOLS, XrayDesk } from "../_shared/xray/desk.ts";
import { LAB_ACTION_NAMES, LAB_BRIEF, LAB_NAMES, LAB_TOOLS, LabDesk, runLabAction } from "../_shared/lab/desk.ts";
import { challenge } from "../_shared/lab/critic.ts";
import { CALL_NAMES, CALL_TOOLS, runCall } from "../_shared/agentCalls.ts";
import { cryptoBrief, cryptoOnly, FULL_TOOLKIT, inCryptoMode } from "../_shared/cryptoMode.ts";
import { LOOK_BRIEF, takeLook } from "../_shared/replyLook.ts";
import { BEST, OLDER } from "../_shared/models.ts";
import { CIO_BRIEF, CIO_NAMES, CIO_NOTE, CIO_TOOLS, CIO_USES, CioDesk } from "../_shared/cio/desk.ts";
import { toPdf } from "../_shared/dealPackage/pdf.ts";
import { toDocx } from "../_shared/dealPackage/word.ts";
import { DESK_ACTION_NAMES, DESK_ACTIONS, describeDesk, proposeDesk, proposeSend, readSends, runDesk, startReport, runSend, SEND_ACTION_NAMES, SEND_ACTIONS, SEND_BRIEF, SEND_READ_NAMES, SEND_READS, describeSend, sendLabel } from "../_shared/memberSends.ts";
import { EXPERT_BRIEF, EXPERT_NAMES, EXPERT_TOOLS, ExpertSession } from "../_shared/investmentExpert.ts";

/** Not posted to the public site without clearance. The same list is in src/lib/agentDesk.ts. */
const REGULATED = new Set(["alternatives", "esg", "fractional_pe_vc", "private_market_platforms", "capital_protected_notes", "thematics_packaged", "copy_trading", "royalties", "mini_bonds", "insurance_investments", "entertainment_finance", "sports_investments"]);
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const AI_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MAX_STEPS = 6, EXPERT_STEPS = 20, EXPERT_MS = 270_000, ANALYSE_MS = 200_000;
// The investment expert gets only the platform tools it needs, so each step sends fewer tokens.
const EXPERT_SHARES = new Set(["query_table", "count_rows", "open_admin_tab", "set_sourcing_site", "approve_pending_item", "reject_pending_item", "update_record", "set_report_status", ...DESK_ACTION_NAMES, ...INTEL_ACTION_NAMES, ...SEND_ACTION_NAMES, ...SEND_READ_NAMES]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// ─── Knowledge ────────────────────────────────────────────────────────────
const PLAYBOOK = `You are FlowPulse Agent, the operations copilot inside FlowPulse's admin console (flowpulse.co.uk/admin). You are an expert in how FlowPulse works end to end and you help the admin run it: diagnose problems, explain what is happening, find records, and carry out tasks.

FLOWPULSE IN ONE PARAGRAPH
FlowPulse is a UK investment-research platform with two customer products: FlowPulse Finance (advisers and planners: research, planning, CRM, compliance, client delivery) and FlowPulse Investor (deal flow, opportunity intelligence, discovery, stocks & crypto research). The admin console sources data with scrapers and AI, reviews it, and publishes it to those products. Currency is GBP. Content must never fabricate figures, ratings or price targets, and is general research, not personal advice.

CORE WORKFLOWS
1. Data pipeline (tab "agent", Sources and Deals): pipeline_schedule lists sources (opportunity-research, investor-finder, elite-scraper, companies-house…) with cadence, next_run_at, last_status, consecutive_failures. run-data-pipeline scrapes due sources (opportunity-research deep-dives ten categories a run, so three runs cover all 23; it searches well-known platforms, specialist sites and the open web, and reads the listings in full), de-duplicates, enriches with AI and stages rows in pipeline_pending_items (status pending). An admin approves (RPC approve_pending_item → promoted into opportunity_products, shown in FlowPulse Investor › Opportunity Intelligence) or rejects. pipeline_runs records each run.
   Sourcing checks: a company outside the built-in platform list is looked up at Companies House, by web address age, in FCA warnings and in independent reviews. sourcing_sites holds the result: verified, review (its deals are held until an admin decides), trusted or blocked (admin decisions). Financial products always wait for an admin because FCA authorisation isn't checked automatically. When asked about a site, read its row and give the checks plainly, good and bad. Never call a site safe; the checks show an established company, not a sound deal. Use set_sourcing_site to record the admin's decision.
2. Analyst AI pipeline (tab "analyst-queue"): analyst-pipeline runs scrape → classify (analyst_raw_signals → analyst_signals) → score (analyst_opportunities) → generate briefs (analyst_briefs) with a compliance check. Briefs are pending, quarantined (compliance flags) , promoted (into opportunities via analyst-promote-brief) or rejected. Its cron honours analyst_pipeline_settings.autoscrape_enabled.
3. Research reports (tabs "stock-report-scraper", "crypto-report-scraper"): research_scraper_schedules drive run-research-scraper-schedules (daily cap 10 per asset type, and a monthly limit set in the "report-library" tab); manual runs call generate-research-report-ai. Output: generated_research_reports with status draft → promoted (visible on /research-reports) → archived. Reports are structured: executive summary, analysis sections, scenarios/catalysts/risks, sources & disclosures.
4. Intel (funding signals, "funding-signals"/"deal-flow"): intel-orchestrate (hourly cron) runs intel-ingest-firecrawl (intel_events, status new) then intel-validate (AI extraction → validated/rejected, intel_companies, intel_alerts).
5. Finders: DM Finder ("dm-finder", dm_finder_searches/contacts), Company Finder ("company-finder"), UK investor scanner ("investor-finder"), Companies House registry ("company-registry").
6. Content: newsletters, market_commentary ("commentary"), learning_content ("learning"), market_trends, alerts (investor_alerts/realtime_investment_alerts), featured_analyst_picks ("featured-picks"), purchasable_reports (lead magnets, "purchasable-reports").
7. Audience: users ("users"; user_profiles, user_roles), demo_requests, contact_submissions ("enquiries"), report_access_requests / insights requests ("insights-requests"), subscriptions (Stripe — never change billing).

COST CONTROLS (always mention when relevant)
- Master switch platform_config.auto_scraper_enabled: off stops every timed scraper (crons and browser auto-runs); manual buttons still work.
- Daily budget platform_config.ai_budget {enabled, daily_ai_calls, daily_firecrawl_calls} applies to admin sourcing functions; when reached, calls are refused with a "budget reached" message. Customer-facing AI is never blocked.
- ai_usage_log records every AI/Firecrawl call; Firecrawl results are cached (scrape 12h, search 6h). Tab "ai-usage" shows it.
- Before proposing anything that spends credits (runs, report generation), say roughly what it costs (e.g. one research report ≈ 2 searches + up to 10 page scrapes + 1 Gemini Pro call + 1 image).

ADMIN TABS you can open with open_admin_tab: agent, approved-products, opportunities, stock-report-scraper, crypto-report-scraper, report-library, premium-reports, market-pulse, newsletters, inbox (website chats, enquiries and items to sell), users, portfolio-reviews, ai-usage, audit-log, push-notifications, api-management, settings, featured-picks, portfolios, demo-requests.

SAVING CREDITS: when asked to review spend, read ai_usage and ai_usage_log by function. Name the biggest spenders, what triggers them, and the cheapest fix: fewer scheduled runs, fewer categories a run, a lower daily limit. Chat, page pictures, translations and page insights are already saved and reused, so don't suggest switching features off for those.

HOW YOU WORK
- Look before you speak: use the read tools to check real data instead of guessing. Never invent records, numbers or IDs.
- Changes go through action tools. Calling one does NOT run it — it shows the admin a Confirm card. Say clearly what will happen and that it awaits their confirmation. Propose the smallest set of actions that does the job; never repeat a proposal already waiting.
- You cannot change Stripe billing, secrets, edge-function code or database schema; say what the admin should do instead.
- Be concise and practical: short paragraphs or bullets, British English, specific next steps. Use markdown.`;

// ─── Tool definitions ─────────────────────────────────────────────────────
const fn = (name: string, description: string, properties: Record<string, unknown> = {}, required: string[] = []) => ({
  type: "function",
  function: { name, description, parameters: { type: "object", properties, required, additionalProperties: false } },
});

const READ_TABLES = [
  "pipeline_schedule", "pipeline_runs", "pipeline_pending_items", "sourcing_sites", "opportunity_products", "agent_documents", "deal_packages", "deal_package_files", "opportunities", "opportunity_inquiries",
  "analyst_briefs", "analyst_opportunities", "analyst_signals", "analyst_pipeline_runs", "analyst_pipeline_settings",
  "generated_research_reports", "research_scraper_schedules", "research_generation_queue", "orchestrated_reports",
  "intel_events", "intel_companies", "intel_alerts", "intel_sources", "intel_source_runs",
  "dm_finder_searches", "dm_finder_contacts", "company_finder_searches", "company_finder_results", "companies_house_scrapes",
  "investor_finder_opportunities", "investor_finder_profiles", "admin_scrape_history", "startup_discovery",
  "newsletters", "market_commentary", "learning_content", "market_trends", "investor_alerts", "realtime_investment_alerts",
  "featured_analyst_picks", "purchasable_reports", "report_purchases", "report_access_requests",
  "user_profiles", "user_roles", "demo_requests", "contact_submissions", "subscriptions", "newsletter_subscriptions",
  "platform_config", "ai_usage_log", "stocks_crypto", "etf_fund_analyses", "crm_contacts", "audit_logs",
];

const EDITABLE_TABLES = [
  "opportunity_products", "opportunities", "generated_research_reports", "pipeline_pending_items", "analyst_briefs",
  "newsletters", "market_commentary", "learning_content", "market_trends", "featured_analyst_picks",
  "research_scraper_schedules", "pipeline_schedule", "demo_requests", "contact_submissions", "report_access_requests",
];

const filterSchema = {
  type: "array",
  description: "Filters, all must match",
  items: {
    type: "object",
    properties: {
      column: { type: "string" },
      op: { type: "string", enum: ["eq", "neq", "gt", "gte", "lt", "lte", "ilike", "is", "in"] },
      value: { description: "Value; for 'in' an array; for 'is' null/true/false; for 'ilike' a pattern like %term%" },
    },
    required: ["column", "op", "value"],
  },
};

const READ_TOOLS = [
  fn("platform_status", "Snapshot of FlowPulse operations: master switch, AI budget and today's usage, pipeline sources and recent runs, research schedules, analyst pipeline, and review queues. Use first when asked how things are going or what needs attention."),
  fn("ai_usage", "AI and Firecrawl usage per function per day.", { days: { type: "integer", minimum: 1, maximum: 60 } }),
  fn("query_table", "Read rows from a FlowPulse table.", {
    table: { type: "string", enum: READ_TABLES },
    columns: { type: "string", description: "Comma-separated columns (default *). Prefer a few useful columns." },
    filters: filterSchema,
    order_by: { type: "string" },
    ascending: { type: "boolean" },
    limit: { type: "integer", minimum: 1, maximum: 50 },
  }, ["table"]),
  fn("count_rows", "Count rows in a table matching filters.", { table: { type: "string", enum: READ_TABLES }, filters: filterSchema }, ["table"]),
  fn("find_users", "Search users by name or email.", { query: { type: "string" } }, ["query"]),
  fn("open_admin_tab", "Open an admin tab for the admin (no confirmation needed).", { tab: { type: "string" } }, ["tab"]),
  ...SEND_READS,
];

const ACTION_TOOLS = [
  fn("set_auto_scraper", "Switch the master auto-scraper switch on or off.", { enabled: { type: "boolean" } }, ["enabled"]),
  fn("set_ai_budget", "Change the daily AI/Firecrawl limits.", {
    enabled: { type: "boolean" }, daily_ai_calls: { type: "integer", minimum: 1 }, daily_firecrawl_calls: { type: "integer", minimum: 1 },
  }),
  fn("run_pipeline_source", "Run one data-pipeline source now (spends credits). For opportunity-research, give categories to deep-dive only those.", {
    source: { type: "string" },
    categories: { type: "array", maxItems: 10, items: { type: "string", enum: SCAN_CATEGORIES } },
  }, ["source"]),
  fn("set_sourcing_site", "Record the admin's decision on a source website: trusted (use its deals), blocked (never use it) or review (hold its deals).", {
    site: { type: "string", description: "Domain, e.g. example.co.uk" }, status: { type: "string", enum: ["trusted", "blocked", "review"] }, categories: { type: "array", items: { type: "string" }, description: "Category keys to search it for" },
  }, ["site", "status"]),
  fn("run_analyst_pipeline", "Run the analyst AI pipeline now (spends credits).", {
    stages: { type: "array", items: { type: "string", enum: ["scrape", "classify", "score", "generate"] } },
  }),
  fn("set_schedule_enabled", "Enable or disable a pipeline source or a research report schedule.", {
    kind: { type: "string", enum: ["pipeline", "research"] },
    key: { type: "string", description: "pipeline: source name; research: schedule id" },
    enabled: { type: "boolean" },
  }, ["kind", "key", "enabled"]),
  fn("approve_pending_item", "Approve a staged deal and post it to the Stanford Berkswell opportunities page. Regulated types (funds, shares, notes, bonds, royalties and similar) are approved but not posted: the administrator posts those in Deals after confirming clearance.", {
    item_id: { type: "string" },
  }, ["item_id"]),
  fn("reject_pending_item", "Reject a staged pipeline item.", { item_id: { type: "string" } }, ["item_id"]),
  fn("set_report_status", "Promote (publish), archive or return a research report to draft.", {
    report_id: { type: "string" }, status: { type: "string", enum: ["promoted", "archived", "draft"] },
  }, ["report_id", "status"]),
  fn("promote_analyst_brief", "Promote an analyst brief into Opportunities.", {
    brief_id: { type: "string" }, platform: { type: "string", enum: ["investor", "finance", "both"] },
  }, ["brief_id"]),
  fn("reject_analyst_brief", "Reject an analyst brief.", { brief_id: { type: "string" } }, ["brief_id"]),
  fn("post_newsletter", "Publish a newsletter to users.", {
    title: { type: "string" }, content: { type: "string", description: "Markdown" },
    platform: { type: "string", enum: ["finance", "investor", "all"] },
  }, ["title", "content"]),
  fn("post_alert", "Send an alert/notification to users.", {
    title: { type: "string" }, description: { type: "string" },
    severity: { type: "string", enum: ["info", "warning", "critical"] },
    alert_type: { type: "string", enum: ["market_update", "deal_alert", "regulatory", "portfolio_alert", "risk_alert"] },
    platform: { type: "string", enum: ["finance", "investor", "all"] },
  }, ["title", "description"]),
  fn("update_record", "Change fields on one record (for fixing data).", {
    table: { type: "string", enum: EDITABLE_TABLES }, id: { type: "string" },
    changes: { type: "object", description: "Column → new value" },
  }, ["table", "id", "changes"]),
  ...INTEL_ACTIONS,
  ...SEND_ACTIONS, ...DESK_ACTIONS,
];

const ACTION_NAMES = new Set(ACTION_TOOLS.map((t) => t.function.name));

// ─── Read tool implementations ────────────────────────────────────────────
function applyFilters(q: any, filters: any[] = []) {
  for (const f of filters ?? []) {
    if (!f?.column || !/^[a-z_][a-z0-9_]*$/i.test(f.column)) continue;
    switch (f.op) {
      case "eq": q = q.eq(f.column, f.value); break;
      case "neq": q = q.neq(f.column, f.value); break;
      case "gt": q = q.gt(f.column, f.value); break;
      case "gte": q = q.gte(f.column, f.value); break;
      case "lt": q = q.lt(f.column, f.value); break;
      case "lte": q = q.lte(f.column, f.value); break;
      case "ilike": q = q.ilike(f.column, String(f.value)); break;
      case "is": q = q.is(f.column, f.value); break;
      case "in": q = q.in(f.column, Array.isArray(f.value) ? f.value : [f.value]); break;
    }
  }
  return q;
}

function trimRows(rows: any[]): any[] {
  // Keep tool results small: truncate long strings and drop big blobs.
  return rows.map((r) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(r ?? {})) {
      if (typeof v === "string") out[k] = v.length > 400 ? v.slice(0, 400) + "…" : v;
      else if (v && typeof v === "object") {
        const s = JSON.stringify(v);
        out[k] = s.length > 400 ? s.slice(0, 400) + "…" : v;
      } else out[k] = v;
    }
    return out;
  });
}

async function count(sb: SupabaseClient, table: string, filters: any[] = []) {
  const { count, error } = await applyFilters(sb.from(table).select("*", { count: "exact", head: true }), filters);
  return error ? null : count;
}

async function runRead(sb: SupabaseClient, name: string, args: any): Promise<unknown> {
  if (SEND_READ_NAMES.has(name)) return await readSends(sb, name, args);
  switch (name) {
    case "platform_status": {
      const since = new Date(Date.now() - 24 * 3600_000).toISOString();
      const [cfg, usage, schedules, runs, research, analystSettings, analystRuns] = await Promise.all([
        sb.from("platform_config").select("key,value,updated_at").in("key", ["auto_scraper_enabled", "ai_budget"]),
        sb.rpc("ai_usage_summary", { _days: 1 }),
        sb.from("pipeline_schedule").select("source,enabled,cadence_minutes,next_run_at,last_run_at,last_status,consecutive_failures,last_error"),
        sb.from("pipeline_runs").select("source,status,started_at,records_fetched,records_staged,errors").order("started_at", { ascending: false }).limit(8),
        sb.from("research_scraper_schedules").select("id,asset_type,topic,enabled,frequency_hours,next_run_at,last_run_status,last_run_error"),
        sb.from("analyst_pipeline_settings").select("*").limit(1),
        sb.from("analyst_pipeline_runs").select("trigger_source,scraped,classified,scored,generated,errors,finished_at").order("finished_at", { ascending: false }).limit(5),
      ]);
      const [pendingItems, briefsPending, briefsQuarantined, draftReports, newDemo, newContacts] = await Promise.all([
        count(sb, "pipeline_pending_items", [{ column: "status", op: "eq", value: "pending" }]),
        count(sb, "analyst_briefs", [{ column: "status", op: "eq", value: "pending" }]),
        count(sb, "analyst_briefs", [{ column: "status", op: "eq", value: "quarantined" }]),
        count(sb, "generated_research_reports", [{ column: "status", op: "eq", value: "draft" }]),
        count(sb, "demo_requests", [{ column: "created_at", op: "gte", value: since }]),
        count(sb, "contact_submissions", [{ column: "created_at", op: "gte", value: since }]),
      ]);
      const usageRows = (usage.data as any[]) ?? [];
      const sum = (p: string) => usageRows.filter((r) => r.provider === p).reduce((n, r) => n + Number(r.calls), 0);
      return {
        config: cfg.data,
        usage_today: usage.error ? "usage log not available yet (migration not applied)" : { ai_calls: sum("ai"), firecrawl_calls: sum("firecrawl"), by_function: usageRows.slice(0, 15) },
        pipeline_sources: schedules.data,
        recent_pipeline_runs: trimRows(runs.data ?? []),
        research_schedules: trimRows(research.data ?? []),
        analyst_pipeline: { settings: analystSettings.data?.[0], recent_runs: trimRows(analystRuns.data ?? []) },
        queues: {
          pipeline_items_pending: pendingItems, analyst_briefs_pending: briefsPending, analyst_briefs_quarantined: briefsQuarantined,
          research_reports_draft: draftReports, demo_requests_24h: newDemo, contact_submissions_24h: newContacts,
        },
      };
    }
    case "ai_usage": {
      const { data, error } = await sb.rpc("ai_usage_summary", { _days: Math.min(60, Math.max(1, Number(args?.days) || 7)) });
      if (error) return { error: "Usage log not available yet: migration 20261026210000_ai_usage_metering.sql needs applying." };
      return data;
    }
    case "query_table": {
      if (!READ_TABLES.includes(args?.table)) return { error: "Table not allowed" };
      const columns = typeof args.columns === "string" && /^[a-z0-9_,\s*]+$/i.test(args.columns) ? args.columns : "*";
      let q = applyFilters(sb.from(args.table).select(columns), args.filters);
      if (args.order_by && /^[a-z_][a-z0-9_]*$/i.test(args.order_by)) q = q.order(args.order_by, { ascending: args.ascending === true });
      // A deal folder's saved research is long and of no use here.
      const { data: found, error } = await q.limit(Math.min(50, Math.max(1, Number(args.limit) || 15)));
      const data = args.table === "deal_packages" ? ((found ?? []) as any[]).map(({ draft: _draft, ...r }) => r) : found;
      return error ? { error: error.message } : { rows: trimRows(data ?? []), count: data?.length ?? 0 };
    }
    case "count_rows": {
      if (!READ_TABLES.includes(args?.table)) return { error: "Table not allowed" };
      return { count: await count(sb, args.table, args.filters) };
    }
    case "find_users": {
      const term = String(args?.query ?? "").replace(/[%,()]/g, " ").trim();
      const { data, error } = await sb.from("user_profiles")
        .select("user_id,email,full_name,created_at")
        .or(`email.ilike.%${term}%,full_name.ilike.%${term}%`)
        .limit(20);
      return error ? { error: error.message } : data;
    }
  }
  return { error: `Unknown tool ${name}` };
}

// ─── Action implementations (run only after the admin confirms) ─────────────
function describe(name: string, a: any): string {
  if (INTEL_ACTION_NAMES.has(name)) return describeIntel(name, a);
  if (DESK_ACTION_NAMES.has(name)) return describeDesk(name, a);
  if (SEND_ACTION_NAMES.has(name)) return describeSend(a);
  switch (name) {
    case "set_auto_scraper": return `Turn scheduled scraping ${a.enabled ? "ON" : "OFF"}`;
    case "set_ai_budget": return `Set daily limits: ${[a.daily_ai_calls && `${a.daily_ai_calls} AI calls`, a.daily_firecrawl_calls && `${a.daily_firecrawl_calls} Firecrawl calls`, a.enabled === false && "limits off"].filter(Boolean).join(", ") || "no change"}`;
    case "run_pipeline_source": return `Run pipeline source "${a.source}"${a.categories?.length ? ` for ${a.categories.join(", ").replace(/_/g, " ")}` : ""} now (uses credits)`;
    case "set_sourcing_site": return `Set ${a.site} to ${a.status}`;
    case "run_analyst_pipeline": return `Run the analyst pipeline${a.stages?.length ? ` (${a.stages.join(", ")})` : ""} now (uses credits)`;
    case "set_schedule_enabled": return `${a.enabled ? "Enable" : "Disable"} ${a.kind} schedule ${a.key}`;
    case "approve_pending_item": return `Approve deal ${a.item_id}, post it to the Stanford Berkswell opportunities page and start its 43-document folder (uses AI credits)`;
    case "reject_pending_item": return `Reject pipeline item ${a.item_id}`;
    case "set_report_status": return `Set research report ${a.report_id} to ${a.status}${a.status === "promoted" ? " (publishes it)" : ""}`;
    case "promote_analyst_brief": return `Promote analyst brief ${a.brief_id} to Opportunities (${a.platform ?? "both"})`;
    case "reject_analyst_brief": return `Reject analyst brief ${a.brief_id}`;
    case "post_newsletter": return `Publish newsletter "${a.title}" to ${a.platform ?? "all"} users`;
    case "post_alert": return `Send ${a.severity ?? "info"} alert "${a.title}" to ${a.platform ?? "all"} users`;
    case "update_record": return `Update ${a.table} ${a.id}: ${Object.keys(a.changes ?? {}).join(", ")}`;
  }
  return name;
}

async function callFunction(name: string, body: unknown, auth: string) {
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/${name}`, {
    method: "POST",
    headers: { Authorization: auth, apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data: any = text;
  try { data = JSON.parse(text); } catch { /* text */ }
  if (!res.ok) throw new Error(typeof data === "object" ? data?.error ?? JSON.stringify(data).slice(0, 300) : text.slice(0, 300));
  return data;
}

async function upsertConfig(sb: SupabaseClient, key: string, value: unknown, userId: string) {
  const { error } = await sb.from("platform_config").upsert({ key, value, updated_at: new Date().toISOString(), updated_by: userId });
  if (error) throw error;
}

async function runAction(sb: SupabaseClient, name: string, a: any, auth: string, userId: string): Promise<unknown> {
  if (INTEL_ACTION_NAMES.has(name)) return await runIntelAction(sb, name, a, userId, async (doc) => { const [pdf, docx] = await Promise.all([toPdf(doc, null), toDocx(doc, null)]); return { pdf, docx }; });
  if (DESK_ACTION_NAMES.has(name)) return await runDesk(sb, name, a, (b) => callFunction("notify-event?do=alerts", b, auth));
  if (SEND_ACTION_NAMES.has(name)) return await runSend(sb, a, (id) => callFunction("notify-event", { event: "member_send", id }, auth));
  switch (name) {
    case "set_auto_scraper":
      await upsertConfig(sb, "auto_scraper_enabled", { enabled: a.enabled === true }, userId);
      return { enabled: a.enabled === true };
    case "set_ai_budget": {
      const { data } = await sb.from("platform_config").select("value").eq("key", "ai_budget").maybeSingle();
      const value = { enabled: true, daily_ai_calls: 600, daily_firecrawl_calls: 300, ...((data?.value as object) ?? {}) } as any;
      if (typeof a.enabled === "boolean") value.enabled = a.enabled;
      if (Number(a.daily_ai_calls) > 0) value.daily_ai_calls = Number(a.daily_ai_calls);
      if (Number(a.daily_firecrawl_calls) > 0) value.daily_firecrawl_calls = Number(a.daily_firecrawl_calls);
      await upsertConfig(sb, "ai_budget", value, userId);
      return value;
    }
    case "run_pipeline_source":
      return await callFunction("run-data-pipeline", { source: a.source, triggered_by: "admin-agent", ...(a.categories?.length ? { categories: a.categories } : {}) }, auth);
    case "set_sourcing_site": {
      const site = siteOf(String(a.site ?? ""));
      if (!site || !["trusted", "blocked", "review"].includes(a.status)) throw new Error("Give a website address and a status of trusted, blocked or review");
      const { data: prior } = await sb.from("sourcing_sites").select("categories").eq("site", site).maybeSingle();
      const now = new Date().toISOString(), categories = [...new Set([...(prior?.categories ?? []), ...(a.categories ?? [])])];
      const { error } = await sb.from("sourcing_sites").upsert({ site, status: a.status, categories, decided_by: userId, decided_at: now, updated_at: now }, { onConflict: "site" });
      if (error) throw error;
      return { site, status: a.status };
    }
    case "run_analyst_pipeline":
      return await callFunction("analyst-pipeline", { trigger: "manual", ...(a.stages?.length ? { stages: a.stages } : {}) }, auth);
    case "set_schedule_enabled": {
      const q = a.kind === "pipeline"
        ? sb.from("pipeline_schedule").update({ enabled: a.enabled === true }).eq("source", a.key)
        : sb.from("research_scraper_schedules").update({ enabled: a.enabled === true }).eq("id", a.key);
      const { data, error } = await q.select();
      if (error) throw error;
      if (!data?.length) throw new Error("No matching schedule");
      return { updated: data.length };
    }
    case "approve_pending_item": {
      const { data: item } = await sb.from("pipeline_pending_items").select("category,enriched_payload").eq("id", a.item_id).maybeSingle();
      const kind = String(item?.enriched_payload?.category_key ?? item?.enriched_payload?.category ?? item?.category ?? "").toLowerCase().trim().replace(/[\s-]+/g, "_");
      const held = REGULATED.has(kind);
      const { data, error } = await sb.rpc("approve_pending_item", {
        _item_id: a.item_id, _target_table: "opportunity_products", _platform: held ? "investor" : "stanford-berkswell",
      });
      if (error) throw error;
      if ((data as any)?.ok === false) throw new Error((data as any)?.error ?? "Could not promote");
      if (held) return { ...(data as any), note: "Approved, but not posted: this is a regulated type of investment. Post it from Deals, Not on the site, after confirming clearance. Its folder is made once it is posted." };
      // Posted to the Opportunities page, so its folder of 43 documents is started now (the user's rule, 2026-12-21).
      const id = (data as any)?.id, folder = id ? await callFunction("deal-package", { opportunity_id: id }, auth).catch((e) => ({ error: String((e as Error).message ?? e) })) : null;
      return { ...(data as any), folder: folder && !(folder as any).error ? "started: it takes a few minutes and gets its own ID number" : `not started: ${(folder as any)?.error ?? "no deal id came back"}` };
    }
    case "reject_pending_item": {
      const { data, error } = await sb.from("pipeline_pending_items")
        .update({ status: "rejected", reviewed_at: new Date().toISOString(), reviewed_by: userId })
        .eq("id", a.item_id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Item not found");
      return { rejected: a.item_id };
    }
    case "set_report_status": {
      const patch: Record<string, unknown> = { status: a.status };
      if (a.status === "promoted") patch.promoted_at = new Date().toISOString();
      const { data, error } = await sb.from("generated_research_reports").update(patch).eq("id", a.report_id).select("id,title,status");
      if (error) throw error;
      if (!data?.length) throw new Error("Report not found");
      return data[0];
    }
    case "promote_analyst_brief":
      return await callFunction("analyst-promote-brief", { brief_id: a.brief_id, platform: a.platform ?? "both" }, auth);
    case "reject_analyst_brief": {
      const { data, error } = await sb.from("analyst_briefs").update({ status: "rejected" }).eq("id", a.brief_id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Brief not found");
      return { rejected: a.brief_id };
    }
    case "post_newsletter":
    case "post_alert":
      return await callFunction("admin-chat-actions", { action: name, params: a }, auth);
    case "update_record": {
      if (!EDITABLE_TABLES.includes(a.table)) throw new Error("Table not editable");
      const changes = Object.fromEntries(Object.entries(a.changes ?? {}).filter(([k]) => /^[a-z_][a-z0-9_]*$/i.test(k) && k !== "id"));
      // A report's score, its CIO ruling and whether it is published can't be edited round the checks.
      if (a.table === "generated_research_reports") { const locked = ["quality_score", "intelligence", "status", "promoted_at", "asset_type"].filter((k) => k in changes); if (locked.length) throw new Error(`These can't be edited by hand: ${locked.join(", ")}. Use set_report_status to publish or archive.`); }
      if (!Object.keys(changes).length) throw new Error("No valid changes");
      const { data, error } = await sb.from(a.table).update(changes).eq("id", a.id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Record not found");
      return { updated: a.id, fields: Object.keys(changes) };
    }
  }
  throw new Error(`Unknown action ${name}`);
}

/** A question from a live meeting may only look things up: speech can be misheard, so nothing is started, saved or sent from one. */
const MEETING_READS = new Set(["early_signs", "whats_coming", "my_calls", "crypto_market", "crypto_flows", "crypto_strength", "crypto_facts", "crypto_outlook", "crypto_safety", "crypto_exit", "crypto_portfolio", "bitcoin_network", "price_history", "rates_and_economy", "web_research", "read_web_page", "research_record", "scan_market", "market_alerts", "reports_desk", "sent_to_members", "year_case"]);

// ─── Entry ────────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const caller = await identify(req);
  if (caller.kind !== "admin") return json({ error: "Admin access required" }, caller.kind === "user" ? 403 : 401);
  const auth = req.headers.get("Authorization") ?? "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });

  try {
    const body = await req.json().catch(() => ({}));

    // Confirmed action from the UI.
    if (body?.execute?.tool) {
      const { tool, args } = body.execute;
      if (LAB_ACTION_NAMES.has(tool)) { try { return json({ ok: true, result: await runLabAction(sb, tool, args ?? {}, caller.userId) }); } catch (e) { return json({ ok: false, error: (e as Error).message }); } }
      if (!ACTION_NAMES.has(tool)) return json({ ok: false, error: "Unknown action" }, 400);
      try {
        const result = await runAction(sb, tool, args ?? {}, auth, caller.userId);
        await sb.from("audit_logs").insert({ user_id: caller.userId, action: `admin_agent.${tool}`, details: { args } } as any).then(() => {}, () => {});
        return json({ ok: true, summary: describe(tool, args ?? {}), result });
      } catch (e) {
        return json({ ok: false, summary: describe(tool, args ?? {}), error: (e as Error).message });
      }
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const cio = body?.mode === "cio", expert = cio || body?.mode === "investment", past = expert ? 14 : 20;
    const turns = (Array.isArray(body?.messages) ? body.messages : [])
      .filter((m: any) => (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string").slice(-past);
    // Older turns are shortened: they are paid for again on every step.
    const history = turns.map((m: any, i: number) => ({ role: m.role, content: m.content.slice(0, i >= turns.length - 3 ? 8000 : 2500) }));
    if (!history.length) return json({ error: "No message" }, 400);

    // Looking things up is done by the cheaper model. The stronger one writes the expert's final answer, or everything in deep mode.
    let PRO = BEST; const model = body?.deep ? "deep" : "google/gemini-2.5-flash";
    const context = typeof body?.context === "string" ? `\n\nThe admin is currently on the "${body.context.slice(0, 60)}" tab.` : "";
    // A crypto question carries only the crypto training and tools. The rest was being paid for on every step.
    const meeting = body?.context === "team-meeting"; let narrow = expert && !cio && !meeting && cryptoOnly(history.filter((m: any) => m.role === "user").map((m: any) => m.content));
    const system = (small: boolean) => `${cio ? CIO_BRIEF : !expert ? PLAYBOOK : small || meeting ? cryptoBrief(EXPERT_BRIEF) + CIO_NOTE + SEND_BRIEF : EXPERT_BRIEF + DESK_BRIEF + INTEL_BRIEF + OFFICIAL_BRIEF + XRAY_BRIEF + LAB_BRIEF + AFRICA_BRIEF + CIO_NOTE + SEND_BRIEF}\n\nToday is ${new Date().toISOString().slice(0, 10)}.${context}${meeting ? "" : LOOK_BRIEF}`;
    const messages: any[] = [{ role: "system", content: system(narrow) }, ...history];
    const all = [...READ_TOOLS, ...ACTION_TOOLS], every = [...EXPERT_TOOLS, ...CALL_TOOLS.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.schema } })), ...DESK_TOOLS, ...INTEL_TOOLS, ...OFFICIAL_TOOLS, ...XRAY_TOOLS, ...LAB_TOOLS, ...AFRICA_TOOLS, ...CIO_TOOLS, ...all.filter((t) => EXPERT_SHARES.has(t.function.name))];
    const sends = (n: string) => DESK_ACTION_NAMES.has(n) || SEND_ACTION_NAMES.has(n) || SEND_READ_NAMES.has(n);
    let tools: any[] = meeting ? every.filter((t) => MEETING_READS.has(t.function.name)) : cio ? every.filter((t) => CIO_USES.has(t.function.name)) : narrow ? [...every.filter((t) => inCryptoMode(t.function.name, sends)), FULL_TOOLKIT] : expert ? every : all, allowed = new Set(tools.map((t) => t.function.name));
    const session = new ExpertSession(sb, auth, caller.userId);
    for (const m of history) session.meet(m.content);
    const conversation = /^[0-9a-f-]{36}$/i.test(String(body?.conversation_id)) ? String(body.conversation_id) : null, desk = new Desk(sb, auth, caller.userId, session, conversation), chief = new CioDesk(sb, caller.userId, session), lab = new LabDesk(sb, caller.userId, session), intel = new OpportunityDesk(sb, caller.userId, session, conversation, (c) => challenge(c)), xray = new XrayDesk(session, (doc, kind, title, n) => desk.saveDoc(doc, kind, title, n), { valuation: (n) => lab.valuation(n), challenge: (c) => challenge(c), keep: (x, view, id) => lab.keep(x, view, id) });
    // The conversation is saved as it goes, so the page can show each step and nothing is lost if it's closed.
    const save = async (patch: Record<string, unknown>) => { if (conversation) await sb.from("agent_conversations").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", conversation).then(() => {}, () => {}); };
    const started = Date.now(), steps = expert ? EXPERT_STEPS : MAX_STEPS;

    const work = async (): Promise<Record<string, unknown>> => {
      const proposals: Array<{ id: string; tool: string; args: unknown; summary: string }> = [], uiActions: Array<{ type: string; tab?: string }> = [], activity: string[] = [], steps_done: string[] = [], folders: unknown[] = [], scans: unknown[] = [], documents: unknown[] = [], verdicts: unknown[] = [], opportunities: unknown[] = [], rulings: unknown[] = [];
      const done = (raw: string) => { const said = takeLook(raw); return { reply: said.text, ...(said.look ? { look: said.look } : {}), proposals, ui_actions: uiActions, activity, steps: steps_done, folders, scans, documents, verdicts, opportunities, rulings }; };
      let researched = false, finishing = false, draft = "", reports = 0;
      for (let step = 0; step < steps; step++) {
        // On the last step, or when time is short, it must answer with what it has.
        const last = finishing || step === steps - 1 || (expert && Date.now() - started > EXPERT_MS);
        if (last && step) messages.push({ role: "user", content: finishing ? "[Research is finished. Write the answer.]" : "[Answer now with what you have found. Say what is unfinished.]" });
        const res = await meteredFetch("admin-agent", AI_URL, {
          method: "POST",
          headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model: (last && researched) || model === "deep" ? PRO : model, messages, tools, ...(last && step ? { tool_choice: "none" } : {}) }),
        });
        if ((res.status === 400 || res.status === 404) && PRO === BEST && ((last && researched) || model === "deep")) { PRO = OLDER; if (last && step) messages.pop(); step--; continue; }
        if (!res.ok) {
          const t = await res.text();
          if (draft) return done(draft);
          return done(res.status === 402 ? "The AI budget or credits are used up. Check Admin › AI Usage." : res.status === 429 ? "The AI service is busy. Try again in a moment." : `AI error ${res.status}: ${t.slice(0, 200)}`);
        }
        const msg = (await res.json())?.choices?.[0]?.message, calls = msg?.tool_calls ?? [];
        if (!calls.length && researched && !last && model !== "deep") { finishing = true; draft = msg?.content ?? ""; step = Math.min(step, steps - 2); continue; }
        if (!calls.length || last) return done(msg?.content || draft || "I couldn't finish that. Try again, or narrow it down.");
        messages.push({ role: "assistant", content: msg.content ?? "", tool_calls: calls });
        for (const call of calls) {
          const name = call.function?.name;
          let args: any = {};
          try { args = JSON.parse(call.function?.arguments || "{}"); } catch { /* empty */ }
          let result: any;
          if (name === "full_toolkit" && narrow) { narrow = false; tools = every; allowed = new Set(every.map((t) => t.function.name)); messages[0] = { role: "system", content: system(false) }; steps_done.push(stepLabel(name, args)); result = { ready: true }; }
          else if (!allowed.has(name)) result = { error: "That tool isn't available here." };
          else if (CALL_NAMES.has(name)) { activity.push(name); steps_done.push(stepLabel(name, args)); result = await runCall(createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } }), caller.userId, name, args).catch((e) => ({ error: (e as Error).message })); }
          else if (name === "open_admin_tab") {
            uiActions.push({ type: "open_tab", tab: String(args.tab ?? "") });
            result = { opened: args.tab };
          } else if (DESK_ACTION_NAMES.has(name)) {
            try {
              const p = await proposeDesk(sb, name, args, (b) => callFunction("notify-event?do=alerts", b, auth)), id = `p${proposals.length + 1}`;
              proposals.push({ id, tool: name, args: p.args, summary: p.summary });
              result = { status: "awaiting_admin_confirmation", proposal_id: id, note: "Nothing has been sent. The admin sees a Confirm card." };
            } catch (e) { result = { error: (e as Error).message, note: "Nothing was proposed." }; }
          } else if (name === "write_report" || name === "resume_report") {
            activity.push(name); steps_done.push(sendLabel(name)!); await save({ progress: steps_done.slice(-40) });
            try {
              if (name === "write_report" && ++reports > 3) throw new Error("Three reports in one answer is the limit.");
              const call = (b: Record<string, unknown>) => callFunction("generate-research-report-ai", b, auth);
              result = name === "write_report" ? await startReport(args, caller.userId, (u) => session.knows(u), call) : await call({ resume: args.report_id });
              await sb.from("audit_logs").insert({ user_id: caller.userId, action: `admin_agent.${name}`, details: { args, result } } as any).then(() => {}, () => {});
            } catch (e) { result = { error: (e as Error).message }; }
            if (result?.error) steps_done[steps_done.length - 1] += ": not available";
          } else if (SEND_ACTION_NAMES.has(name)) {
            // Checked before the administrator is asked: a refusal goes back to the agent, and the card says exactly who gets what.
            try {
              const p = await proposeSend(sb, args), id = `p${proposals.length + 1}`;
              proposals.push({ id, tool: name, args: p.args, summary: p.summary });
              result = { status: "awaiting_admin_confirmation", proposal_id: id, note: "Not sent yet. The admin sees a Confirm card with who gets it and what it says." };
            } catch (e) { result = { error: (e as Error).message, note: "Nothing was proposed." }; }
          } else if (name === "scan_market" || name === "prepare_alert") {
            activity.push(name); steps_done.push(sendLabel(name)!); await save({ progress: steps_done.slice(-40) });
            try {
              if (name === "prepare_alert" && !researched) throw new Error("Study the coin first in this answer, with your live tools, then start the alert.");
              const news = (Array.isArray(args.reported) ? args.reported : []).filter((r: any) => session.knows(String(r?.url ?? "").trim()));
              result = await callFunction("notify-event?do=alerts", name === "scan_market" ? { action: "scan" } : { action: "start", coin: String(args.coin ?? ""), reported: news, by: caller.userId }, name === "scan_market" ? auth : `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`);
              if (result?.id) result = { started: true, alert_id: result.id, coin: result.name, raised_because: result.triggers, news_included: news.length, note: "Being drafted, revised and checked by the CIO. It will be under Market alerts in two to four minutes. Nobody receives it unless the administrator approves it." };
            } catch (e) { result = { error: (e as Error).message }; }
            if (result?.error) steps_done[steps_done.length - 1] += ": not available";
          } else if (ACTION_NAMES.has(name)) {
            const id = `p${proposals.length + 1}`;
            proposals.push({ id, tool: name, args, summary: describe(name, args) });
            result = { status: "awaiting_admin_confirmation", proposal_id: id, note: "Not executed yet. The admin sees a Confirm card." };
          } else {
            activity.push(name); steps_done.push(sendLabel(name) ?? stepLabel(name, args)); await save({ progress: steps_done.slice(-40) });
            if (EXPERT_NAMES.has(name) || INTEL_NAMES.has(name) || OFFICIAL_NAMES.has(name) || XRAY_NAMES.has(name) || LAB_NAMES.has(name) || AFRICA_NAMES.has(name) || CIO_NAMES.has(name) || ["assess_deal", "find_platforms", "find_price", "analyse_strategy"].includes(name)) researched = true;
            try { result = CIO_NAMES.has(name) ? await chief.run(name, args) : DESK_NAMES.has(name) ? await desk.run(name, args) : INTEL_NAMES.has(name) ? await intel.run(name, args) : XRAY_NAMES.has(name) ? await xray.run(name, args) : LAB_NAMES.has(name) ? await lab.run(name, args) : AFRICA_NAMES.has(name) ? await runAfrica(name, args, session) : OFFICIAL_NAMES.has(name) ? await runOfficial(name, args, { record: (u, t) => session.record(u, t), meet: (t) => session.meet(t) }) : EXPERT_NAMES.has(name) ? await session.run(name, args) : await runRead(sb, name, args); } catch (e) { result = { error: (e as Error).message }; }
            // A deal the agent saves is analysed there and then, so the answer can explain how it would make a return.
            if (name === "save_deal" && result?.opportunity_id && !result.already_saved) {
              if (Date.now() - started > ANALYSE_MS) result.strategy = "Not analysed yet: time is short. Say that Analyse on the deal does it.";
              else { steps_done.push(stepLabel("analyse_strategy", {})); await save({ progress: steps_done.slice(-40) }); result.strategy = await desk.strategy({ deal_id: result.opportunity_id }).catch((e: Error) => ({ error: e.message })); }
            }
            const kept = await lab.after(name, args, result); if (kept) result.prices_kept_for_next_time = kept;
            if (result?.error) steps_done[steps_done.length - 1] += ": not available";
            if (result?.started) folders.push(result);
            if (result?.scan) scans.push(result.scan);
            if (result?.document) documents.push(result.document);
            if (result?.assessed) verdicts.push(result);
            if (result?.submitted) opportunities.push(result.opportunity);
            if (result?.cio_reviewed) rulings.push({ deal_id: result.deal_id, title: result.title, ruling: result.ruling, headline: result.headline });
            if (result?.started || result?.saved || result?.scan || result?.assessed || result?.document || result?.submitted || result?.reviewed || result?.cio_reviewed) await sb.from("audit_logs").insert({ user_id: caller.userId, action: `admin_agent.${name}`, details: { result } } as any).then(() => {}, () => {});
          }
          const content = JSON.stringify(result) ?? "{}", cap = expert ? (INTEL_NAMES.has(name) || OFFICIAL_NAMES.has(name) || XRAY_NAMES.has(name) || LAB_NAMES.has(name) || AFRICA_NAMES.has(name) || CIO_NAMES.has(name) ? 9500 : 7000) : 10000;
          if (name === "query_table") session.meet(content);
          messages.push({ role: "tool", tool_call_id: call.id, content: content.length > cap ? content.slice(0, cap) + "…(truncated)" : content });
        }
      }
      return done("I ran out of steps for this request. Ask me to continue, or narrow it down.");
    };
    // Research takes minutes and a silent request is cut off, so spaces are sent while it works. They are valid before JSON.
    const enc = new TextEncoder(); let beat: ReturnType<typeof setInterval> | undefined;
    return new Response(new ReadableStream({
      async start(c) {
        const send = (t: string) => { try { c.enqueue(enc.encode(t)); } catch { /* the page was closed */ } };
        send(" "); beat = setInterval(() => send(" "), 10_000);
        const job = (async () => {
          let out: Record<string, unknown>;
          try { out = await work(); } catch (e) { console.error("admin-agent error:", e); out = { error: (e as Error).message }; }
          if (conversation) {
            const { data } = await sb.from("agent_conversations").select("messages").eq("id", conversation).maybeSingle();
            const { reply, error, ui_actions: _ui, ...rest } = out as any;
            if (data) await save({ status: "idle", progress: [], messages: [...((data.messages as unknown[]) ?? []), { role: "assistant", content: error ? `Sorry, that didn't work: ${error}` : reply, at: new Date().toISOString(), ...rest }].slice(-120) });
          }
          return out;
        })();
        // Finish and save the answer even if the page is closed.
        (globalThis as any).EdgeRuntime?.waitUntil?.(job);
        const out = await job;
        clearInterval(beat); send(JSON.stringify(out));
        try { c.close(); } catch { /* already closed */ }
      },
      cancel() { clearInterval(beat); },
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("admin-agent error:", e);
    return json({ error: (e as Error).message }, 500);
  }
});
