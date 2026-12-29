// Research reports for the public Reports page and the investor platform.
// Full report content is for subscribers only: admins, or users with an
// active Investor subscription, and for anyone an administrator sent that report to. Everyone else gets the front-page details
// (title, ticker, conviction, tags), a one-sentence teaser and the report's
// own picture, so the paywall can show enough to interest them.
// GET ?thumb=<report id> gives a small copy of that picture. The originals are about 1.2 MB each, too big for a list.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { Image } from "https://deno.land/x/imagescript@1.2.17/mod.ts";
import { parseRules, RULES_KEY, selectLibrary } from "../_shared/reportLibrary.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/** First sentence of the excerpt, capped, so it teases without giving the thesis away. */
function teaserOf(excerpt: string | null | undefined): string | null {
  const text = String(excerpt ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const first = text.match(/^.{40,220}?[.!?](\s|$)/)?.[0]?.trim() ?? text.slice(0, 160);
  const capped = first.length > 170 ? `${first.slice(0, 160).replace(/\s+\S*$/, "")}…` : first;
  return capped;
}

const BUCKET = "reports";
const publicFile = (path: string) => `${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/${BUCKET}/${path}`;
const goTo = (url: string, seconds: number) =>
  new Response(null, { status: 302, headers: { ...corsHeaders, Location: url, "Cache-Control": `public, max-age=${seconds}` } });

/** Sends the browser to a small copy of a published report's picture, making the copy the first time it is asked for. */
async function smallPicture(id: string): Promise<Response> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Unknown report" }, 404);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: report } = await admin.from("generated_research_reports").select("hero_image_url").eq("id", id).eq("status", "promoted").maybeSingle();
  const original = String(report?.hero_image_url ?? "");
  // Only pictures made for the report. When none was made the address is a random stock photo, which says nothing about it.
  if (!original.startsWith(publicFile(""))) return json({ error: "No picture" }, 404);

  const path = `research-thumbnails/small/${id}.jpg`;
  if ((await fetch(publicFile(path), { method: "HEAD" })).ok) return goTo(publicFile(path), 604_800);
  try {
    const source = await fetch(original);
    if (!source.ok) return json({ error: "No picture" }, 404);
    const picture = await Image.decode(new Uint8Array(await source.arrayBuffer()));
    if (picture.width > 640) picture.resize(640, Image.RESIZE_AUTO);
    const { error } = await admin.storage.from(BUCKET).upload(path, await picture.encodeJPEG(74), { contentType: "image/jpeg", cacheControl: "31536000", upsert: true });
    if (error) throw error;
    return goTo(publicFile(path), 604_800);
  } catch (error) {
    console.error("small picture failed:", (error as Error).message);
    return goTo(original, 3600);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const thumb = req.method === "GET" ? new URL(req.url).searchParams.get("thumb") : null;
  if (thumb) return await smallPicture(thumb).catch(() => json({ error: "No picture" }, 500));

  try {
    const body = await req.json().catch(() => ({}));
    const requestedTypes = Array.isArray(body.asset_types) ? body.asset_types : ["stock", "crypto"];
    const assetTypes = requestedTypes.filter((type: unknown) => type === "stock" || type === "crypto");
    const limit = Math.min(Math.max(Number(body.limit) || 60, 1), 500);
    const includeFullReports = body.include_full === true;

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    // Only a user session JWT carries a "sub"; anon/publishable keys don't.
    const looksLikeUser = (() => {
      try {
        const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        return typeof payload?.sub === "string" && payload.sub.length > 0;
      } catch {
        return false;
      }
    })();

    // Who is asking, and may they read full reports?
    const sent = new Map<string, { at: string; note: string }>();
    const viewerCheck: Promise<{ signed_in: boolean; can_read: boolean }> = (async () => {
      if (!looksLikeUser) return { signed_in: false, can_read: false };
      const { data } = await admin.auth.getUser(token).catch(() => ({ data: null as any }));
      const uid = data?.user?.id;
      if (!uid) return { signed_in: false, can_read: false };
      const [role, sub, given] = await Promise.all([
        admin.from("user_roles").select("role").eq("user_id", uid).eq("role", "admin").maybeSingle(),
        admin.from("subscriptions").select("id").eq("user_id", uid)
          .in("status", ["active", "trialing", "past_due"]).gt("current_period_end", new Date().toISOString())
          .in("platform", ["investor", "both", "all"]).limit(1).maybeSingle(),
        admin.from("member_send_recipients").select("member_sends!inner(report_id,body,created_at,kind,recalled_at)").eq("user_id", uid).eq("member_sends.kind", "report").is("member_sends.recalled_at", null).limit(1000),
      ]);
      for (const g of (given.data ?? []) as any[]) { const s = g.member_sends, had = sent.get(s.report_id); if (!had || had.at < s.created_at) sent.set(s.report_id, { at: s.created_at, note: s.body }); }
      return { signed_in: true, can_read: !!role.data || !!sub.data };
    })();

    const reportId = typeof body.report_id === "string" ? body.report_id.trim() : "";
    if (reportId) {
      const viewer = await viewerCheck;
      if (!viewer.can_read && !sent.has(reportId)) {
        return json({
          error: viewer.signed_in ? "An active FlowPulse Investor subscription is required to read this report." : "Sign in with a FlowPulse Investor subscription to read this report.",
          code: viewer.signed_in ? "subscription_required" : "sign_in_required",
          viewer,
        }, viewer.signed_in ? 403 : 401);
      }
      const { data: report, error } = await admin
        .from("generated_research_reports")
        .select("id, title, asset_type, ticker, pages, html_content, author_name, report_date, ai_score, sources, hero_image_url, excerpt")
        .eq("id", reportId).in("status", sent.has(reportId) ? ["promoted", "draft"] : ["promoted"]).maybeSingle();
      if (error) throw error;
      return json({ report, viewer });
    }

    // Choose what is on show first, from the light columns only. The rest stay published but off the list.
    const [{ data: config }, { data: everything, error: poolError }] = await Promise.all([
      admin.from("platform_config").select("value").eq("key", RULES_KEY).maybeSingle(),
      admin.from("generated_research_reports").select("id, asset_type, title, ticker, ai_score, ai_tags, report_date, promoted_at, created_at")
        .eq("status", "promoted").in("asset_type", assetTypes.length ? assetTypes : ["stock", "crypto"])
        .order("promoted_at", { ascending: false, nullsFirst: false }).limit(1000),
    ]);
    if (poolError) throw poolError;
    const onShow = selectLibrary((everything ?? []) as any[], parseRules(config?.value)).map((r) => r.id).slice(0, limit);
    const viewer = await viewerCheck;
    // Reports sent to this member are always in their list, even one that isn't on show to others.
    for (const id of sent.keys()) if (!onShow.includes(id)) onShow.push(id);

    // A list carries front-page details only. Reading every report's pages here made the list slow.
    const baseCols = "id, asset_type, title, slug, ticker, excerpt, ai_score, ai_tags, reading_time_minutes, author_name, page_count, report_date, promoted_at, created_at, hero_image_url";
    const query = (cols: string, ids: string[]) => admin
      .from("generated_research_reports")
      .select(cols)
      .in("status", ["promoted", "draft"]).in("asset_type", assetTypes.length ? assetTypes : ["stock", "crypto"])
      .in("id", ids);

    const includeFull = includeFullReports && viewer.can_read;
    // The ids travel in the address, so ask for a hundred at a time.
    const parts = await Promise.all(Array.from({ length: Math.ceil(onShow.length / 100) }, (_, i) =>
      query(includeFull ? `${baseCols}, html_content, sources, pages` : baseCols, onShow.slice(i * 100, i * 100 + 100))));
    const failed = parts.find((p) => p.error);
    if (failed?.error) throw failed.error;
    const data = parts.flatMap((p) => (p.data ?? []) as any[]);

    const place = new Map(onShow.map((id, i) => [id, i]));
    const reports = data.sort((a: any, b: any) => place.get(a.id)! - place.get(b.id)!).map((report: any) => {
      const given = sent.get(report.id), canRead = viewer.can_read || !!given;
      const pages = Array.isArray(report.pages) ? report.pages : [];
      const firstPage = pages[0] ?? {};
      return {
        id: report.id,
        asset_type: report.asset_type,
        title: report.title,
        slug: report.slug,
        ticker: report.ticker,
        excerpt: canRead ? report.excerpt : null,
        teaser: canRead ? null : teaserOf(report.excerpt),
        locked: !canRead,
        sent_at: given?.at ?? null, sent_note: given?.note || null,
        hero_image_url: report.hero_image_url,
        thumbnail_url: String(report.hero_image_url ?? "").startsWith(publicFile("")) ? `${Deno.env.get("SUPABASE_URL")}/functions/v1/public-research-previews?thumb=${report.id}` : null,
        html_content: includeFull ? report.html_content : "",
        ai_score: report.ai_score,
        ai_tags: report.ai_tags ?? [],
        sources: includeFull ? (report.sources ?? []) : [],
        reading_time_minutes: report.reading_time_minutes,
        author_name: report.author_name,
        page_count: report.page_count,
        report_date: report.report_date,
        promoted_at: report.promoted_at,
        created_at: report.created_at,
        pages: includeFull ? pages : [],
        first_page_title: firstPage.title ?? "Executive Summary & Key Takeaways",
        first_page_html: canRead ? (firstPage.html ?? report.excerpt ?? "") : "",
      };
    });

    return json({ reports, viewer, curated: true });
  } catch (error) {
    console.error("public-research-previews error:", error);
    return json({ error: (error as Error).message }, 500);
  }
});
