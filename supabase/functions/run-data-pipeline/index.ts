// run-data-pipeline
// Orchestrates: scheduler check → scraper invoke → AI enrichment → dedup → stage in pipeline_pending_items
// Runs once per invocation; pg_cron triggers it every 30 min. Picks any source whose next_run_at <= now().
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { meteredFetch } from "../_shared/metered.ts";
import { PricingPaused, priceSavedDeal, pricingFields, statedPrices } from "../_shared/opportunityPricing.ts";
import { identify, internalHeaders } from "../_shared/guard.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

// Data Pipeline = investor-platform investment opportunity discovery ONLY.
// Stocks, crypto, and "investor-research" report scraping are explicitly
// excluded — they live on their own dedicated admin tools. Everything staged
// here is an individual, priced alternative / private-market / real-asset
// opportunity routed to Opportunity Intelligence (investor frontend).
const SOURCE_MAP: Record<string, { fn: string; targetTable: string; platform: string }> = {
  "opportunity-research": { fn: "opportunity-research", targetTable: "opportunity_products", platform: "investor" },
};

// Every investment category exposed on Opportunity Intelligence — fully fanned
// out on every daily run so users see fresh opportunities across the board.
const OPPORTUNITY_RESEARCH_CATEGORIES = [
  "real_estate","overseas_property","land","rent_to_rent","rent_to_sa",
  "commodities","alternatives","esg","fractional_pe_vc",
  "private_market_platforms","capital_protected_notes","thematics_packaged",
  "copy_trading","royalties","businesses","mini_bonds","timepieces",
  "fine_wine","art","collectibles","luxury_assets",
  "entertainment_finance","insurance_investments","sports_investments",
];


function buildScraperBody(source: string, baseConfig: Record<string, unknown> = {}): Record<string, unknown> {
  switch (source) {
    case "opportunity-research":
      return { category: OPPORTUNITY_RESEARCH_CATEGORIES[0], stream: false, deep: true, ...baseConfig };
    default:
      return baseConfig;
  }
}

// Generate a bespoke 16:9 thumbnail for an opportunity (no generic stock images).
// Uploads to the public `reports` bucket and returns the public URL, or null on failure.
async function generateOpportunityThumbnail(opts: {
  title: string;
  summary?: string;
  category?: string;
  tags?: string[];
  itemKey: string;
  admin: any;
}): Promise<string | null> {
  if (!LOVABLE_API_KEY) return null;
  const clean = (s: unknown, n = 240) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  const tagText = (opts.tags ?? []).slice(0, 6).map((t) => clean(t, 40)).filter(Boolean).join(", ");
  const prompt = `Create a bespoke 16:9 editorial photograph for a FlowPulse institutional investment opportunity.

Opportunity title: ${clean(opts.title, 200)}
Category: ${clean(opts.category) || "Alternative investment"}
${tagText ? `Themes: ${tagText}\n` : ""}Summary: ${clean(opts.summary, 600) || "Institutional alternative investment opportunity"}

Strict requirements:
- 16:9 cinematic editorial photograph, sharp focus, premium magazine cover quality
- Subject MUST be visually specific to THIS exact opportunity (real subject matter: e.g. a UK terrace house for UK property, a vineyard for agriculture, a luxury watch for timepieces, a wind farm for renewables, a factory floor for industrials, a vault of gold bars for commodities, a luxury yacht for marine assets, etc.)
- ABSOLUTELY NO generic finance imagery: no glowing charts, no abstract graphs, no handshake stock photos, no ticker boards, no generic skyline-with-arrows
- No people's faces, no readable text, no captions, no brand logos, no watermarks
- Dramatic but tasteful lighting, refined colour grading`;
  try {
    const r = await meteredFetch("run-data-pipeline", "https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image",
        messages: [{ role: "user", content: prompt }],
        modalities: ["image", "text"],
      }),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const url: string | undefined = j?.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    const m = url?.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
    if (!m) return null;
    const mime = m[1].toLowerCase();
    const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
    const bin = atob(m[2]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const slug = (opts.title || "opportunity").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "opportunity";
    const path = `opportunity-thumbnails/${slug}-${opts.itemKey.slice(0, 10)}.${ext}`;
    const { error: upErr } = await opts.admin.storage.from("reports")
      .upload(path, bytes, { contentType: mime, upsert: true });
    if (upErr) { console.warn("[thumb upload]", upErr.message); return null; }
    const { data } = opts.admin.storage.from("reports").getPublicUrl(path);
    return data?.publicUrl ?? null;
  } catch (e) {
    console.warn("[thumb gen]", (e as Error).message);
    return null;
  }
}

async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

async function callScraper(fn: string, body: unknown): Promise<any> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${fn}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${SERVICE_KEY}`,
      apikey: SERVICE_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body ?? {}),
  });
  const text = await res.text();
  let data: any = null;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!res.ok) throw new Error(`scraper ${fn} returned ${res.status}: ${text.slice(0, 300)}`);
  return data;
}

async function aiEnrich(item: { title: string; summary?: string; url?: string; raw?: any }) {
  if (!LOVABLE_API_KEY) {
    return { summary: item.summary ?? item.title, tags: [], score: 3.0, category: "general", price_gbp: null as number | null };
  }
  try {
    const res = await meteredFetch("run-data-pipeline", "https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content:
              "You are an alternative-investment enrichment assistant. Reply ONLY with compact JSON: " +
              "{summary, tags:[<=5], score:0-5 number, category, price_gbp:number|null}. " +
              "price_gbp MUST be the realistic GBP entry price / minimum ticket / asking price / valuation " +
              "for THIS specific opportunity, as a plain number of pounds (no commas, no symbols, no abbreviations). " +
              "Convert USD/EUR to GBP using a reasonable recent FX rate. " +
              "If no defensible GBP figure exists in the source, return price_gbp: null — never guess.",
          },
          { role: "user", content: `Title: ${item.title}\nURL: ${item.url ?? ""}\nContext: ${(item.summary ?? "").slice(0, 1200)}\nRaw: ${JSON.stringify(item.raw ?? {}).slice(0, 1200)}` },
        ],
      }),
    });
    if (!res.ok) throw new Error(`ai ${res.status}`);
    const j = await res.json();
    const txt = j.choices?.[0]?.message?.content ?? "{}";
    const cleaned = txt.replace(/```json\s*|```/g, "").trim();
    const parsed = JSON.parse(cleaned);
    const rawPrice = parsed.price_gbp;
    // Defensible pricing: must be a positive finite number within a sane range
    // (£1k floor avoids junk, £50bn ceiling avoids hallucinated valuations).
    const price_gbp =
      typeof rawPrice === "number" && isFinite(rawPrice) && rawPrice >= 1_000 && rawPrice <= 50_000_000_000
        ? Math.round(rawPrice)
        : null;
    return {
      summary: String(parsed.summary ?? item.summary ?? item.title).slice(0, 1200),
      tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 5).map(String) : [],
      score: Math.max(0, Math.min(5, Number(parsed.score) || 3)),
      category: String(parsed.category ?? "general").slice(0, 64),
      price_gbp,
    };
  } catch (e) {
    console.warn("[aiEnrich] fallback:", e);
    return { summary: item.summary ?? item.title, tags: [], score: 3.0, category: "general", price_gbp: null as number | null };
  }
}

type Enriched = Awaited<ReturnType<typeof aiEnrich>>;

function enrichFallback(item: { title: string; summary?: string }): Enriched {
  return { summary: item.summary ?? item.title, tags: [], score: 3.0, category: "general", price_gbp: null as number | null };
}

function cleanPrice(raw: unknown): number | null {
  // Defensible pricing: positive, finite, between £1k and £50bn.
  return typeof raw === "number" && isFinite(raw) && raw >= 1_000 && raw <= 50_000_000_000 ? Math.round(raw) : null;
}

// Enrich up to ENRICH_BATCH items in one AI call (was one call per item).
const ENRICH_BATCH = 10;
async function aiEnrichBatch(items: Array<{ title: string; summary?: string; url?: string; raw?: any }>): Promise<Enriched[]> {
  if (!LOVABLE_API_KEY || items.length === 0) return items.map(enrichFallback);
  if (items.length === 1) return [await aiEnrich(items[0])];
  try {
    const res = await meteredFetch("run-data-pipeline", "https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content:
              "You are an alternative-investment enrichment assistant. You receive numbered ITEMs. Reply ONLY with a compact JSON array, " +
              "one object per item: {index, summary, tags:[<=5], score:0-5 number, category, price_gbp:number|null}. " +
              "price_gbp MUST be the realistic GBP entry price / minimum ticket / asking price / valuation " +
              "for THAT specific opportunity, as a plain number of pounds (no commas, no symbols, no abbreviations). " +
              "Convert USD/EUR to GBP using a reasonable recent FX rate. " +
              "If no defensible GBP figure exists in the source, return price_gbp: null — never guess.",
          },
          {
            role: "user",
            content: items.map((item, n) =>
              `### ITEM ${n}\nTitle: ${item.title}\nURL: ${item.url ?? ""}\nContext: ${(item.summary ?? "").slice(0, 900)}\nRaw: ${JSON.stringify(item.raw ?? {}).slice(0, 900)}`
            ).join("\n\n"),
          },
        ],
      }),
    });
    if (!res.ok) throw new Error(`ai ${res.status}`);
    const j = await res.json();
    const txt = String(j.choices?.[0]?.message?.content ?? "[]");
    const cleaned = txt.replace(/```json\s*|```/g, "").trim();
    const arr = JSON.parse(cleaned.slice(cleaned.indexOf("["), cleaned.lastIndexOf("]") + 1));
    const byIndex = new Map<number, any>();
    if (Array.isArray(arr)) for (const p of arr) byIndex.set(Number(p?.index), p);
    return items.map((item, n) => {
      const p = byIndex.get(n);
      if (!p) return enrichFallback(item);
      return {
        summary: String(p.summary ?? item.summary ?? item.title).slice(0, 1200),
        tags: Array.isArray(p.tags) ? p.tags.slice(0, 5).map(String) : [],
        score: Math.max(0, Math.min(5, Number(p.score) || 3)),
        category: String(p.category ?? "general").slice(0, 64),
        price_gbp: cleanPrice(p.price_gbp),
      };
    });
  } catch (e) {
    console.warn("[aiEnrichBatch] fallback:", e);
    return items.map(enrichFallback);
  }
}


// Normalise scraper outputs into a flat list of candidate items
function extractItems(source: string, payload: any): Array<{ title: string; summary?: string; url?: string; raw: any }> {
  if (!payload) return [];
  // Companies-House full_scrape shape: { results: [{ company: {...}, officers: [...] }] }
  if (Array.isArray(payload.results) && payload.results[0]?.company) {
    return payload.results.slice(0, 150).map((r: any) => ({
      title: String(r.company?.name ?? r.company?.companyName ?? r.company?.company_number ?? "Untitled").slice(0, 240),
      summary: [r.company?.status, r.company?.companyType, r.company?.address].filter(Boolean).join(" · "),
      url: r.company?.url ?? (r.company?.company_number ? `https://find-and-update.company-information.service.gov.uk/company/${r.company.company_number}` : null),
      raw: r,
    })).filter((x: any) => x.title && x.title !== "Untitled");
  }
  const candidates: any[] =
    payload.opportunities ?? payload.results ?? payload.items ?? payload.profiles ??
    payload.data?.opportunities ?? payload.data?.results ?? payload.data?.items ?? payload.data ?? [];
  if (Array.isArray(candidates) && candidates.length) {
    return candidates.slice(0, 150).map((c) => ({
      title: String(c.title ?? c.name ?? c.firm_name ?? c.company_name ?? c.company ?? c.headline ?? "Untitled").slice(0, 240),
      summary: c.summary ?? c.description ?? c.thesis ?? c.snippet ?? null,
      url: c.url ?? c.source_url ?? c.link ?? c.website ?? null,
      raw: c,
    })).filter(x => x.title && x.title !== "Untitled");
  }
  return [];
}

// AI fallback: extract opportunities from a blob of scraped markdown/content
async function aiExtractOpportunities(source: string, payload: any): Promise<Array<{ title: string; summary?: string; url?: string; raw: any }>> {
  if (!LOVABLE_API_KEY) return [];
  const blob: string =
    payload?.content ??
    payload?.markdown ??
    payload?.combinedContent ??
    payload?.data?.content ??
    "";
  if (!blob || blob.length < 200) return [];
  const label = payload?.categoryLabel ?? payload?.category ?? source;
  try {
    const res = await meteredFetch("run-data-pipeline", "https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: "Extract distinct investment opportunities from scraped content. Reply ONLY with JSON: {opportunities:[{title, summary, url, industry, location}]}. Max 30 items. Title <= 140 chars. Skip generic/news-only items." },
          { role: "user", content: `Category: ${label}\n\nContent:\n${blob.slice(0, 60000)}` },
        ],
      }),
    });
    if (!res.ok) return [];
    const j = await res.json();
    const txt = j.choices?.[0]?.message?.content ?? "{}";
    const cleaned = txt.replace(/```json\s*|```/g, "").trim();
    const parsed = JSON.parse(cleaned);
    const arr = Array.isArray(parsed?.opportunities) ? parsed.opportunities : [];
    return arr.slice(0, 30).map((o: any) => ({
      title: String(o.title ?? "Untitled").slice(0, 240),
      summary: o.summary ?? null,
      url: o.url ?? null,
      raw: { ...o, _extracted_from: source, category: label },
    })).filter((x: any) => x.title && x.title !== "Untitled");
  } catch (e) {
    console.warn("[aiExtractOpportunities]", e);
    return [];
  }
}

async function notifyAdmins(supabase: any, source: string, message: string) {
  try {
    // Find admin user(s) and drop a notification
    const { data: admins } = await supabase
      .from("user_roles").select("user_id").eq("role", "admin").limit(20);
    if (!admins?.length) return;
    const rows = admins.map((a: any) => ({
      user_id: a.user_id,
      title: `Pipeline failure: ${source}`,
      message,
      type: "pipeline_failure",
      read: false,
    }));
    await supabase.from("automation_notifications").insert(rows);
  } catch (e) { console.warn("[notifyAdmins]", e); }
}

async function runOneSource(supabase: any, schedule: any): Promise<any> {
  const source: string = schedule.source;
  const def = SOURCE_MAP[source];
  if (!def) return { source, skipped: true, reason: "unknown_source" };

  const startedAt = new Date();
  const cadenceMin = schedule.cadence_minutes ?? 1440;

  // ── CRITICAL: advance the schedule BEFORE any heavy work. ─────────────
  // Previously, if the edge function timed out mid-run the schedule's
  // next_run_at never advanced and cron would never re-trigger it. We now
  // mark the schedule as "running" and push next_run_at forward immediately
  // so subsequent cron ticks (and the next day's run) always fire.
  await supabase.from("pipeline_schedule").update({
    last_run_at: startedAt.toISOString(),
    next_run_at: new Date(startedAt.getTime() + cadenceMin * 60_000).toISOString(),
    last_status: "running",
  }).eq("source", source);

  const { data: runRow } = await supabase.from("pipeline_runs").insert({
    source, status: "running", attempt: 1, triggered_by: schedule.triggered_by ?? "scheduler",
    metadata: { ...(schedule.config ?? {}), ...(schedule.categories ? { categories: schedule.categories } : {}) },
  }).select("id").single();
  const runId = runRow?.id;

  // Scraper calls run in parallel (see runOne below) and per-item enrichment is
  // capped further down, so the run fits inside the edge-function budget.
  const baseCfg = (schedule.config as Record<string, unknown>) ?? {};
  // Rotate regions across categories so every run covers a global spread,
  // and Africa is ALWAYS represented in every pipeline run.
  const REGIONS = [
    "Africa (Nigeria Kenya South Africa Egypt Morocco Ghana Tanzania Rwanda)",
    "United Kingdom & Ireland",
    "North America (USA Canada)",
    "Western Europe (Germany France Netherlands Switzerland)",
    "Middle East (UAE Saudi Arabia Qatar Israel)",
    "Asia Pacific (Japan Singapore Hong Kong Australia)",
    "Latin America (Brazil Mexico Colombia Chile Argentina)",
    "Southeast Asia (Indonesia Vietnam Thailand Philippines Malaysia)",
    "Africa (Nigeria Kenya South Africa Egypt Morocco Ghana)", // ensure ~2x Africa weighting
    "Southern Europe (Spain Portugal Italy Greece)",
    "South Asia (India Pakistan Bangladesh)",
    "Eastern Europe (Poland Romania Hungary Czech)",
    "Nordics (Sweden Norway Denmark Finland)",
  ];
  const bodies: Record<string, unknown>[] = [];
  let nextRotation = Number(baseCfg.__rotation) || 0, nextTurn = Number(baseCfg.__turn) || 0;
  if (source === "opportunity-research") {
    // A deep dive reads far more per category, so each run takes the next ten and three runs cover all 23.
    // An admin can name categories for a one-off run, which leaves the rotation where it was.
    const asked = ((schedule.categories ?? []) as string[]).filter((c) => OPPORTUNITY_RESEARCH_CATEGORIES.includes(c));
    const per = Math.min(Math.max(Number(baseCfg.categories_per_run) || 10, 1), 12), total = OPPORTUNITY_RESEARCH_CATEGORIES.length;
    const at = Math.max(0, Number(baseCfg.__rotation) || 0), turn = Math.max(0, Number(baseCfg.__turn) || 0);
    const chosen = asked.length ? asked.slice(0, per) : Array.from({ length: per }, (_, i) => OPPORTUNITY_RESEARCH_CATEGORIES[(at + i) % total]);
    nextRotation = asked.length ? at : (at + per) % total;
    nextTurn = turn + 1;
    chosen.forEach((cat, idx) => {
      bodies.push({
        category: cat,
        region: REGIONS[(turn + idx) % REGIONS.length],
        turn,
        stream: false,
        deep: false,
        detail: "standard",
        ...baseCfg,
      });
    });
  } else {
    bodies.push(buildScraperBody(source, baseCfg));
  }

  const errors: any[] = [];
  let fetched = 0, staged = 0, enriched = 0, isNew = 0;

  // Scraper passes in parallel with one retry per pass
  const runOne = async (body: Record<string, unknown>) => {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try { return await callScraper(def.fn, body); }
      catch (e: any) {
        errors.push({ body, attempt, error: String(e.message ?? e) });
        if (attempt === 2) return null;
        await new Promise(r => setTimeout(r, 800));
      }
    }
    return null;
  };
  const payloads: any[] = [];
  const results = await Promise.all(bodies.map(runOne));
  for (const r of results) if (r) payloads.push(r);
  // When no search or page came back at all, the web reader is blocked. That is a failure, not an empty market.
  const tried = payloads.flatMap((p) => (Array.isArray(p?.sourceLog) ? p.sourceLog : []));
  const blocked = tried.length > 0 && tried.every((t: any) => t?.status === "error");
  if (blocked) errors.unshift({ error: `None of ${tried.length} web searches completed, so nothing was read. The Firecrawl credits or today's web reading limit have probably run out.` });

  if (payloads.length === 0 || blocked) {
    const finishedAt = new Date();
    await supabase.from("pipeline_runs").update({
      status: "failed", finished_at: finishedAt.toISOString(),
      duration_ms: finishedAt.getTime() - startedAt.getTime(), errors, attempt: 2,
    }).eq("id", runId);
    await supabase.from("pipeline_schedule").update({
      last_status: "failed",
      consecutive_failures: (schedule.consecutive_failures ?? 0) + 1,
      last_error: String(errors[0]?.error ?? "scraper failed").slice(0, 500),
      config: { ...baseCfg, __rotation: nextRotation, __turn: nextTurn },
    }).eq("source", source);
    await notifyAdmins(supabase, source, `Scraper failed: ${JSON.stringify(errors).slice(0, 200)}`);
    return { source, status: "failed", errors };
  }

  // Mirror raw payload into admin_scrape_history (best effort)
  try {
    await supabase.from("admin_scrape_history").insert({
      source: `pipeline:${source}`,
      platform: def.platform === "both" ? null : def.platform,
      title: `Auto-pipeline run: ${source}`,
      category: source,
      payload: payloads[0] as never,
      opportunities: payloads[0]?.opportunities ?? null,
      sources: payloads[0]?.sources ?? null,
      status: "auto",
      research_date: new Date().toISOString(),
    });
  } catch (e) { console.warn("[history]", e); }

  const allItems: Array<{ title: string; summary?: string; url?: string; raw: any }> = [];
  // Fair spread: take up to N items per category-payload first, then top-up.
  const PER_CATEGORY_CAP = 4;
  const overflow: typeof allItems = [];
  for (const pl of payloads) {
    let it = extractItems(source, pl);
    if (it.length === 0) it = await aiExtractOpportunities(source, pl);
    allItems.push(...it.slice(0, PER_CATEGORY_CAP));
    overflow.push(...it.slice(PER_CATEGORY_CAP));
  }
  allItems.push(...overflow);
  // Cap per-run to keep the enrichment pass inside the budget; room for
  // 4 per category across all 23 Live Deal Alert categories.
  const items = allItems.slice(0, 120);
  fetched = items.length;

  // Pass 1: filter and dedup, so only genuinely new items are paid for.
  const fresh: Array<{ it: typeof items[number]; dedup_hash: string }> = [];
  for (const it of items) {
    try {
      const titleLower = it.title.toLowerCase();
      const rawText = JSON.stringify(it.raw ?? {}).toLowerCase();
      if (/\b(stock|equity|equities|ticker|nasdaq|nyse|lse:|share price)\b/.test(titleLower) ||
          /\b(crypto|cryptocurrency|token|altcoin|memecoin|defi|on-chain|blockchain coin)\b/.test(titleLower) ||
          /\bcategory["']?\s*:\s*["']?(stocks?|equities|crypto|cryptocurrency)/.test(rawText)) {
        continue;
      }

      const dedupBasis = `${source}::${it.url ?? it.title.toLowerCase()}`;
      const dedup_hash = await sha256(dedupBasis);

      const { data: existing } = await supabase
        .from("pipeline_pending_items").select("id").eq("dedup_hash", dedup_hash).limit(1).maybeSingle();
      if (existing) continue;
      isNew++;
      fresh.push({ it, dedup_hash });
    } catch (e: any) {
      errors.push({ item: it.title, error: String(e.message ?? e) });
    }
  }

  // Pass 2: enrich in batches.
  const enrichedList: Enriched[] = [];
  for (let i = 0; i < fresh.length; i += ENRICH_BATCH) {
    enrichedList.push(...await aiEnrichBatch(fresh.slice(i, i + ENRICH_BATCH).map((f) => f.it)));
  }
  enriched = enrichedList.length;

  // Pass 3: price. Only prices the scraper confirmed on the pages it read; the best of the rest are researched in Pass 5.
  const categoryOf = (it: typeof items[number]) => {
    const catKey = (it.raw?.category ?? it.raw?.categoryKey ?? "").toString();
    return OPPORTUNITY_RESEARCH_CATEGORIES.includes(catKey)
      ? catKey
      : OPPORTUNITY_RESEARCH_CATEGORIES.find((c) => catKey.includes(c)) ?? "alternatives";
  };
  const prices = await statedPrices(fresh.map(({ it }) => {
    const r = it.raw ?? {};
    return { title: it.title, category: categoryOf(it), source_price_text: r.source_check && typeof r.estimated_value === "string" ? r.estimated_value : null };
  }));
  const unpriced: { id: string; score: number }[] = [];

  // Pass 4: stage.
  for (let n = 0; n < fresh.length; n++) {
    const { it, dedup_hash } = fresh[n];
    const ai = enrichedList[n];
    try {
      const enrichedPayload: Record<string, unknown> = {
        ...it.raw,
        ai_summary: ai.summary,
        ai_tags: ai.tags,
        ai_score: ai.score,
        ...pricingFields(prices[n]),
        category_key: categoryOf(it),
      };

      const { data: saved, error } = await supabase.from("pipeline_pending_items").insert({
        run_id: runId,
        source,
        target_table: def.targetTable,
        target_platform: def.platform,
        dedup_hash,
        title: it.title,
        summary: ai.summary,
        category: ai.category,
        source_url: it.url,
        raw_payload: it.raw as never,
        enriched_payload: enrichedPayload as never,
        ai_tags: ai.tags,
        ai_score: ai.score,
      }).select("id").single();
      if (error) errors.push({ item: it.title, error: error.message });
      else { staged++; if (prices[n].price === null && def.targetTable === "opportunity_products") unpriced.push({ id: saved.id, score: Number(ai.score) || 0 }); }
    } catch (e: any) {
      errors.push({ item: it.title, error: String(e.message ?? e) });
    }
  }

  const finishedAt = new Date();
  const status = staged > 0 ? (errors.length === 0 ? "success" : "partial") : (fetched === 0 ? "success" : "failed");
  await supabase.from("pipeline_runs").update({
    status, finished_at: finishedAt.toISOString(),
    duration_ms: finishedAt.getTime() - startedAt.getTime(),
    records_fetched: fetched, records_new: isNew, records_enriched: enriched, records_staged: staged,
    errors,
  }).eq("id", runId);

  await supabase.from("pipeline_schedule").update({
    last_status: status,
    consecutive_failures: status === "failed" ? (schedule.consecutive_failures ?? 0) + 1 : 0,
    last_error: status === "failed" ? errors[0]?.error?.toString().slice(0, 500) : null,
    config: { ...baseCfg, __rotation: nextRotation, __turn: nextTurn },
  }).eq("source", source);

  if (status === "failed") {
    await notifyAdmins(supabase, source, `Pipeline run failed. Errors: ${JSON.stringify(errors).slice(0, 200)}`);
  }

  // Pass 5: research prices for the most promising finds that state none. The finds are already saved, so running out of
  // time or budget here loses nothing: "Find price" and the agent do the rest on request.
  const best = unpriced.sort((a, b) => b.score - a.score).slice(0, 9), stop = startedAt.getTime() + 240_000;
  try {
    for (let i = 0; i < best.length && Date.now() < stop; i += 3) await Promise.all(best.slice(i, i + 3).map(({ id }) => priceSavedDeal(supabase, "run-data-pipeline", id)));
  } catch (e) { console.warn("[pricing]", e instanceof PricingPaused ? e.message : e); }

  // Pass 6: strategy analysis of the best priced finds, done by deal-strategy in the background. The number per scan is
  // set by the administrator (platform_config "deal_strategy", 8 unless changed, 0 for none). The rest have a button.
  try {
    const { data: cfg } = await supabase.from("platform_config").select("value").eq("key", "deal_strategy").maybeSingle();
    const set = Number(cfg?.value?.per_scan ?? 8), per = Number.isFinite(set) ? Math.min(20, Math.max(0, Math.round(set))) : 8;
    const { data: ready } = per && runId ? await supabase.from("pipeline_pending_items").select("id,ai_score,enriched_payload").eq("run_id", runId).eq("status", "pending").limit(200) : { data: [] };
    const ids = ((ready ?? []) as any[]).filter((d) => Number(d.enriched_payload?.price) > 0 && !["sold", "gone"].includes(d.enriched_payload?.price_listing)).sort((a, b) => Number(b.ai_score) - Number(a.ai_score)).slice(0, per).map((d) => d.id);
    if (ids.length) { const r = await fetch(`${SUPABASE_URL}/functions/v1/deal-strategy`, { method: "POST", headers: internalHeaders(), body: JSON.stringify({ ids }) }); await r.body?.cancel(); if (!r.ok) console.warn("[strategy] deal-strategy answered", r.status); }
  } catch (e) { console.warn("[strategy]", e); }
  return { source, status, fetched, isNew, enriched, staged, errors };
}


Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
    const body = await req.json().catch(() => ({}));
    // pg_cron calls with only the anon key: those runs are always treated as
    // scheduled. Manual runs need an admin (or another edge function).
    const caller = await identify(req);
    if (caller.kind === "user") {
      return new Response(JSON.stringify({ error: "Admin access required" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const trusted = caller.kind === "admin" || caller.kind === "internal";
    const triggeredBy: string = trusted ? (body.triggered_by ?? "scheduler") : "scheduler";
    const isManual = trusted && !["scheduler", "cron"].includes(triggeredBy);
    const forceSource: string | undefined = trusted ? body.source : undefined;
    const forceAll: boolean = trusted && body.force_all === true;

    // Master kill-switch only applies to automatic (scheduler) runs.
    // Manual triggers from the admin UI always bypass it.
    if (!isManual) {
      const { data: cfg } = await supabase
        .from("platform_config")
        .select("value")
        .eq("key", "auto_scraper_enabled")
        .maybeSingle();
      const enabled = cfg?.value?.enabled === true;
      if (!enabled) {
        return new Response(
          JSON.stringify({ ok: true, ran: 0, queued: 0, sources: [], skipped: true, reason: "auto_scraper_disabled" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    let due: any[] = [];
    if (forceSource) {
      const { data } = await supabase.from("pipeline_schedule").select("*").eq("source", forceSource);
      due = data ?? [];
    } else if (forceAll && isManual) {
      // Manual "Run all" — run every enabled source regardless of next_run_at
      const { data } = await supabase
        .from("pipeline_schedule").select("*")
        .eq("enabled", true)
        .order("next_run_at", { ascending: true });
      due = data ?? [];
    } else {
      const { data } = await supabase
        .from("pipeline_schedule").select("*")
        .eq("enabled", true)
        .lte("next_run_at", new Date().toISOString())
        .order("next_run_at", { ascending: true })
        .limit(4); // cap per tick to avoid edge fn timeout
      due = data ?? [];
    }

    // Kick off each due source in the background so the HTTP request returns
    // immediately. This prevents the edge function timeout from leaving runs
    // stuck in "running" and the schedule pinned at a stale next_run_at.
    const task = (async () => {
      for (const sched of due) {
        sched.triggered_by = triggeredBy;
        if (trusted && Array.isArray(body.categories)) sched.categories = body.categories.map(String);
        try { await runOneSource(supabase, sched); }
        catch (e) { console.error("[runOneSource] uncaught", sched.source, e); }
      }
    })();
    // @ts-ignore Deno Deploy EdgeRuntime
    if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(task);

    return new Response(JSON.stringify({ ok: true, queued: due.length, sources: due.map((d: any) => d.source) }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (err: any) {
    console.error("run-data-pipeline error:", err);
    return new Response(JSON.stringify({ ok: false, error: String(err?.message ?? err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
