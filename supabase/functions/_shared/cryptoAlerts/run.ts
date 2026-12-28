// One check: read prices, judge them, look for alerts, confirm them with a second provider, record them, tell the people who asked.
import { covers, decide, delivery, detect, judge, pctChange, priceAt, usable, type Alert, type PastAlert, type Preferences, type Quality, type Quote, type Range, type Rule, type Settings, type Tick } from "./engine.ts";
import { checkQuotes, geckoHistory, geckoQuotes, type AssetRef } from "./providers.ts";

type Env = (k: string) => string | undefined;
export interface Push { (title: string, body: string, route: string, userIds: string[]): Promise<{ ok: boolean; sent: boolean; error?: string }> }
export interface RunResult { checked: number; alerts: number; pushed: number; problems: string[] }
type Asset = AssetRef & { name: string; average_volume: number | null; history_at: string | null };
const HOUR = 3_600_000, first = <T>(x: { data: T | null; error: { message: string } | null }): T => { if (x.error) throw new Error(x.error.message); return x.data as T; };
const words = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);

export async function runCheck(sb: any, env: Env, push: Push, f: typeof fetch = fetch, clock: () => number = Date.now): Promise<RunResult> {
  const out: RunResult = { checked: 0, alerts: 0, pushed: 0, problems: [] };
  const problem = async (asset_id: string | null, provider: string, what: string, detail: string) => { out.problems.push(`${asset_id ?? "all"}: ${what}`); await sb.from("crypto_feed_problems").insert({ asset_id, provider, problem: what, detail: detail.slice(0, 500) }); };
  const engine = first<Settings & { push_enabled: boolean }>(await sb.from("crypto_engine").select("*").single());
  const assets = first<Asset[]>(await sb.from("crypto_assets").select("*").eq("enabled", true).order("position"));
  const rules = (first<any[]>(await sb.from("crypto_alert_rules").select("*").eq("enabled", true))).map((r) => ({ ...r, threshold: r.threshold === null ? null : Number(r.threshold) })) as Rule[];

  let quotes: Quote[] = [];
  try { quotes = await geckoQuotes(assets, env, f); } catch (e) { await problem(null, "CoinGecko", "no answer", words(e)); }

  let refreshed = false, second: Quote[] | null | undefined;
  for (const a of assets) {
    let ticks = first<Tick[]>(await sb.rpc("crypto_recent_ticks", { _asset: a.id })).map((t) => ({ at: t.at, usd: Number(t.usd) }));
    const q = quotes.find((x) => x.asset === a.id), now = clock(), previous = ticks.at(-1);
    let quality: Quality = judge(q, engine, now, previous);

    // Longer history is read again every six hours, or sooner after a gap. One coin per check, to spread the requests out.
    const age = a.history_at ? now - Date.parse(a.history_at) : Infinity, gap = !covers(ticks, now - 24 * HOUR, now);
    if (!refreshed && (age > 6 * HOUR || (gap && age > HOUR / 2))) {
      refreshed = true;
      try {
        const h = await geckoHistory(a, env, f);
        if (h.ranges.length) first(await sb.from("crypto_ranges").upsert(h.ranges.map((r) => ({ ...r, asset_id: a.id, provider: "CoinGecko" }))));
        if (h.day.length) first(await sb.from("crypto_ticks").upsert(h.day.map((p) => ({ asset_id: a.id, source_at: p.at, usd: p.usd, provider: "CoinGecko", quality: "history" })), { onConflict: "asset_id,source_at", ignoreDuplicates: true }));
        first(await sb.from("crypto_assets").update({ average_volume: h.average_volume, history_at: new Date(now).toISOString() }).eq("id", a.id));
        a.average_volume = h.average_volume;
        ticks = [...ticks, ...h.day].sort((x, y) => Date.parse(x.at) - Date.parse(y.at));
      } catch (e) { await problem(a.id, "CoinGecko", "history not read", words(e)); }
    }

    let alert: Alert | null = null, checkedWith: string | null = null;
    if (q && (usable(quality) || quality === "unconfirmed")) {
      const [ranges, past] = await Promise.all([sb.from("crypto_ranges").select("window_minutes,high,low,fetched_at").eq("asset_id", a.id), sb.from("crypto_alerts").select("id,created_at,families").eq("asset_id", a.id).gt("created_at", new Date(now - 48 * HOUR).toISOString()).order("created_at", { ascending: false }).limit(200)]);
      const facts = detect(q, rules, ticks, first<any[]>(ranges).map((r) => ({ ...r, high: Number(r.high), low: Number(r.low) })) as Range[], a.average_volume === null ? null : Number(a.average_volume));
      alert = decide(a, q, facts, first<any[]>(past).map((p) => ({ id: p.id, at: p.created_at, families: p.families })) as PastAlert[], now);
      if (alert || quality === "unconfirmed") {
        if (second === undefined) try { second = await checkQuotes(assets, env, f); } catch (e) { second = null; await problem(null, "CoinMarketCap", "no answer", words(e)); }
        const check = second?.find((x) => x.asset === a.id) ?? null;
        quality = judge(q, engine, now, previous, check);
        if (quality === "ok") checkedWith = check!.provider;
        if (!usable(quality)) alert = null;
        if (quality === "conflict") await problem(a.id, "CoinGecko and CoinMarketCap", "prices disagree", `CoinGecko ${q.usd}, CoinMarketCap ${check?.usd}. No alert was raised.`);
      }
    }
    if (quality === "unconfirmed") await problem(a.id, "CoinGecko", "sudden leap", `From ${previous?.usd} to ${q?.usd}. Waiting for another reading. No alert was raised.`);
    if (quality === "missing" && quotes.length) await problem(a.id, "CoinGecko", "no price", "The provider's reply had no usable price.");
    if (quality === "stale") await problem(a.id, "CoinGecko", "old price", `The latest price is from ${q!.source_at}. No alert was raised.`);

    if (q && quality !== "missing") {
      // A leap is kept in the record marked "unconfirmed". The same new level a second time is then accepted as real.
      const steady = quality === "unconfirmed" ? await sb.from("crypto_ticks").select("usd").eq("asset_id", a.id).eq("quality", "unconfirmed").gt("source_at", new Date(now - 10 * 60_000).toISOString()).lt("source_at", q.source_at).order("source_at", { ascending: false }).limit(1).maybeSingle() : null;
      const settled = !!steady?.data && Math.abs(pctChange(q.usd, Number(steady.data.usd))) < engine.jump_pct / 4;
      const keep = settled ? "single_source" : quality;
      const change = (m: number) => { const t = priceAt(ticks, Date.parse(q.source_at) - m * 60_000, m); return t && (usable(quality) || settled) ? pctChange(q.usd, t.usd) : null; };
      const row = { usd: q.usd, gbp: q.gbp, volume_24h: q.volume_24h, market_cap: q.market_cap, provider: q.provider, source_at: q.source_at, retrieved_at: q.retrieved_at, quality: keep };
      if (quality !== "stale") first(await sb.from("crypto_ticks").upsert({ asset_id: a.id, ...row }, { onConflict: "asset_id,source_at", ignoreDuplicates: true }));
      first(await sb.from("crypto_latest").upsert({ asset_id: a.id, ...(usable(keep) ? { ...row, change_1h: change(60), change_6h: change(360), change_24h: change(1440) } : { quality: keep }), checked_at: new Date(now).toISOString() }));
    } else first(await sb.from("crypto_latest").upsert({ asset_id: a.id, quality, checked_at: new Date(now).toISOString() }));
    out.checked++;

    if (alert && q) {
      const lead = alert.facts[0];
      const saved = first<{ id: string }>(await sb.from("crypto_alerts").insert({
        asset_id: a.id, rule_id: lead.rule, kind: lead.kind, direction: lead.direction, severity: alert.severity, title: alert.title, body: alert.body, unknown: alert.unknown, facts: alert.facts, families: alert.families,
        escalates: alert.escalates, usd: q.usd, gbp: q.gbp, provider: q.provider, checked_with: checkedWith, quality, source_at: q.source_at, retrieved_at: q.retrieved_at,
      }).select("id").single());
      out.alerts++;
      out.pushed += await tell(sb, push, engine.push_enabled, a.id, saved.id, alert, now);
    }
  }
  if (new Date(clock()).getUTCMinutes() === 7) await sb.from("crypto_ticks").delete().lt("source_at", new Date(clock() - 14 * 24 * HOUR).toISOString());
  return out;
}

async function tell(sb: any, push: Push, on: boolean, asset: string, id: string, alert: Alert, now: number): Promise<number> {
  const people = first<(Preferences & { sent_today: number })[]>(await sb.rpc("crypto_watchers", { _asset: asset }));
  if (!people.length) return 0;
  const plan = people.map((p) => ({ user_id: p.user_id, status: on ? delivery(alert, { ...p, min_move_pct: Number(p.min_move_pct) }, p.sent_today, now) as string : "pushes_off", error: null as string | null }));
  const send = plan.filter((p) => p.status === "send");
  if (send.length) {
    const r = await push(alert.title, alert.body, `/investor/crypto-alerts/${asset}?alert=${id}`, send.map((p) => p.user_id)).catch((e) => ({ ok: false, sent: false, error: words(e) }));
    for (const p of send) { p.status = r.ok && r.sent ? "sent" : "failed"; p.error = r.sent ? null : r.error ?? "No reachable device"; }
  }
  for (let i = 0; i < plan.length; i += 500) first(await sb.from("crypto_alert_deliveries").insert(plan.slice(i, i + 500).map((p) => ({ alert_id: id, ...p }))));
  return send.filter((p) => p.status === "sent").length;
}
