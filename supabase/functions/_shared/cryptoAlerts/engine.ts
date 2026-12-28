// The rules behind the crypto alerts. Pure calculation: no network, no database, no AI. Each alert states what was measured, from which
// prices, at what times, and how it was worked out. It never says why a price moved and never suggests what anyone should do.

export type Quality = "ok" | "single_source" | "stale" | "missing" | "conflict" | "unconfirmed";
export interface Quote { asset: string; usd: number; gbp: number | null; volume_24h: number | null; market_cap: number | null; source_at: string; retrieved_at: string; provider: string }
export interface Tick { usd: number; at: string }
export interface Range { window_minutes: number; high: number; low: number; fetched_at: string }
export interface Rule { id: string; name: string; kind: "move" | "high" | "low" | "volume"; window_minutes: number; threshold: number | null; severity: number; cooldown_minutes: number; enabled: boolean }
export interface Settings { max_age_seconds: number; conflict_pct: number; jump_pct: number }
export interface Family { family: string; severity: number; cooldown_minutes: number }
export interface PastAlert { id: string; at: string; families: Family[] }
export interface Fact { rule: string; family: string; severity: number; cooldown_minutes: number; kind: Rule["kind"]; direction: "up" | "down"; window_minutes: number; text: string; short: string; calculation: string; measured: Record<string, number | string> }
export interface Alert { asset: string; title: string; body: string; unknown: string; facts: Fact[]; families: Family[]; severity: number; escalates: string | null }

export const UNKNOWN = "The cause of this movement has not been established from the available data.";
const MIN = 60_000, ms = (s: string) => Date.parse(s);
export const pctChange = (now: number, then: number) => ((now - then) / then) * 100;
export const windowName = (m: number) => m < 1440 ? (m === 60 ? "1 hour" : `${m / 60} hours`) : m === 1440 ? "24 hours" : m === 364 * 1440 || m === 365 * 1440 ? "52 weeks" : `${m / 1440} days`;
export const usd = (n: number) => `$${n.toLocaleString("en-US", n >= 1000 ? { maximumFractionDigits: 0 } : n >= 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumSignificantDigits: 4 })}`;
const signed = (n: number) => `${n >= 0 ? "+" : "\u2212"}${Math.abs(n).toFixed(1)}%`;
const clock = (s: string) => `${new Date(s).toISOString().slice(0, 16).replace("T", " ")} UTC`;

/** Is this price fit to raise an alert from? `previous` is the last good price; `check` is a second provider's. */
export function judge(q: Quote | undefined, s: Settings, now: number, previous?: Tick, check?: Quote | null): Quality {
  if (!q || !(q.usd > 0) || !Number.isFinite(q.usd) || !Number.isFinite(ms(q.source_at))) return "missing";
  if (now - ms(q.source_at) > s.max_age_seconds * 1000 || ms(q.source_at) - now > 2 * MIN) return "stale";
  if (check && check.usd > 0 && now - ms(check.source_at) <= s.max_age_seconds * 1000) return Math.abs(pctChange(q.usd, check.usd)) > s.conflict_pct ? "conflict" : "ok";
  // A sudden leap with nothing to confirm it is as likely to be a bad reading as a real move. The next reading settles it.
  if (previous && ms(q.source_at) - ms(previous.at) <= 10 * MIN && Math.abs(pctChange(q.usd, previous.usd)) > s.jump_pct) return "unconfirmed";
  return "single_source";
}
export const usable = (q: Quality) => q === "ok" || q === "single_source";

/** The stored price nearest to a moment, if one is close enough: within 5% of the window, and never more than 30 minutes away. */
export function priceAt(ticks: Tick[], at: number, windowMinutes: number): Tick | null {
  const room = Math.min(30, Math.max(3, windowMinutes * 0.05)) * MIN;
  let best: Tick | null = null, gap = Infinity;
  for (const t of ticks) { const d = Math.abs(ms(t.at) - at); if (d < gap && t.usd > 0) { best = t; gap = d; } }
  return gap <= room ? best : null;
}

/** Every rule this price meets, before duplicates are dealt with. */
export function detect(q: Quote, rules: Rule[], ticks: Tick[], ranges: Range[], averageVolume: number | null): Fact[] {
  const at = ms(q.source_at), out: Fact[] = [];
  for (const r of rules) {
    if (!r.enabled) continue;
    const base = { rule: r.id, severity: r.severity, cooldown_minutes: r.cooldown_minutes, kind: r.kind, window_minutes: r.window_minutes }, w = windowName(r.window_minutes);
    if (r.kind === "move" && r.threshold) {
      const then = priceAt(ticks, at - r.window_minutes * MIN, r.window_minutes); if (!then) continue;
      const p = pctChange(q.usd, then.usd); if (Math.abs(p) < r.threshold) continue;
      const direction = p > 0 ? "up" : "down";
      out.push({ ...base, direction, family: `move:${direction}`, short: `${signed(p)} in ${w}`, text: `The price ${p > 0 ? "rose" : "fell"} ${Math.abs(p).toFixed(1)}% in ${w}, from ${usd(then.usd)} to ${usd(q.usd)}.`,
        calculation: `(${q.usd} \u2212 ${then.usd}) \u00f7 ${then.usd} \u00d7 100 = ${p.toFixed(2)}%`, measured: { price_now: q.usd, price_then: then.usd, then_at: then.at, change_pct: Number(p.toFixed(4)), threshold_pct: r.threshold } });
    } else if (r.kind === "high" || r.kind === "low") {
      const range = ranges.find((x) => x.window_minutes === r.window_minutes); if (!range) continue;
      // A range read more than 12 hours ago, or one with prices missing since, can't support the claim.
      if (at - ms(range.fetched_at) > 720 * MIN) continue;
      const since = ticks.filter((t) => ms(t.at) >= ms(range.fetched_at) && ms(t.at) < at);
      if (at - ms(range.fetched_at) > 30 * MIN && !covers(since, ms(range.fetched_at), at)) continue;
      const hi = r.kind === "high", old = hi ? Math.max(range.high, ...since.map((t) => t.usd)) : Math.min(range.low, ...since.map((t) => t.usd));
      if (!(old > 0) || (hi ? q.usd <= old : q.usd >= old)) continue;
      out.push({ ...base, direction: hi ? "up" : "down", family: r.kind, short: `new ${w.replace(/^(\d+) (\w+?)s?$/, "$1-$2")} ${r.kind}`, text: `The price of ${usd(q.usd)} is the ${hi ? "highest" : "lowest"} in ${w} in our provider's data. The previous ${r.kind} was ${usd(old)}.`,
        calculation: `${q.usd} ${hi ? ">" : "<"} previous ${w} ${r.kind} of ${old}`, measured: { price_now: q.usd, previous: old, range_read_at: range.fetched_at } });
    } else if (r.kind === "volume" && r.threshold && averageVolume && averageVolume > 0 && q.volume_24h) {
      const x = q.volume_24h / averageVolume; if (x < r.threshold) continue;
      out.push({ ...base, direction: "up", family: "volume", short: `volume ${x.toFixed(1)} times average`, text: `Reported 24-hour trading volume is ${x.toFixed(1)} times its 30-day average.`,
        calculation: `${Math.round(q.volume_24h)} \u00f7 ${Math.round(averageVolume)} = ${x.toFixed(2)}`, measured: { volume_24h_usd: q.volume_24h, average_30d_usd: averageVolume, ratio: Number(x.toFixed(4)), threshold: r.threshold } });
    }
  }
  return out;
}

/** True when stored prices run from start to end without a gap of more than 30 minutes. */
export function covers(ticks: Tick[], start: number, end: number): boolean {
  const times = [start, ...ticks.map((t) => ms(t.at)).sort((a, b) => a - b), end];
  return times.every((t, i) => !i || t - times[i - 1] <= 30 * MIN);
}

/** One fact per family: the strongest, and for highs and lows the longest window. */
const strongest = (facts: Fact[]) => [...new Set(facts.map((f) => f.family))].map((k) => facts.filter((f) => f.family === k).sort((a, b) => b.severity - a.severity || b.window_minutes - a.window_minutes)[0]);

/** Turns what was measured into at most one alert per coin. Repeats inside the cooldown are dropped unless the move has grown more serious. */
export function decide(asset: { id: string; name: string; symbol: string }, q: Quote, facts: Fact[], past: PastAlert[], now: number): Alert | null {
  let escalates: string | null = null;
  const fresh = strongest(facts).filter((f) => {
    const recent = past.flatMap((p) => p.families.filter((x) => x.family === f.family && now - ms(p.at) < x.cooldown_minutes * MIN).map((x) => ({ id: p.id, at: p.at, severity: x.severity })));
    if (!recent.length) return true;
    if (f.severity <= Math.max(...recent.map((r) => r.severity))) return false;
    escalates ??= recent.sort((a, b) => ms(b.at) - ms(a.at))[0].id;
    return true;
  }).sort((a, b) => b.severity - a.severity || order[a.kind] - order[b.kind]);
  if (!fresh.length) return null;
  const price = `${usd(q.usd)}${q.gbp ? ` (\u00a3${usd(q.gbp).slice(1)})` : ""}`;
  return {
    asset: asset.id, facts: fresh, families: fresh.map(({ family, severity, cooldown_minutes }) => ({ family, severity, cooldown_minutes })), severity: fresh[0].severity, escalates,
    title: `${asset.name} (${asset.symbol}): ${fresh[0].short}`,
    body: `${fresh.map((f) => f.text).join(" ")} Price ${price} at ${clock(q.source_at)}.`, unknown: UNKNOWN,
  };
}
const order = { move: 0, high: 1, low: 1, volume: 2 } as const;

// ── Who is told ──────────────────────────────────────────────────────────────
export interface Preferences { user_id: string; push: boolean; kinds: string[]; min_move_pct: number; min_severity: number; max_per_day: number; quiet_from: string | null; quiet_to: string | null; timezone: string }

export function inQuietHours(p: Pick<Preferences, "quiet_from" | "quiet_to" | "timezone">, now: number): boolean {
  if (!p.quiet_from || !p.quiet_to || p.quiet_from.slice(0, 5) === p.quiet_to.slice(0, 5)) return false;
  let t: string;
  try { t = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: p.timezone }).format(now); }
  catch { t = new Date(now).toISOString().slice(11, 16); }
  const a = p.quiet_from.slice(0, 5), b = p.quiet_to.slice(0, 5);
  return a < b ? t >= a && t < b : t >= a || t < b;
}

/** Why someone watching the coin does or doesn't get a push. Everyone can still read the alert in the app. */
export function delivery(a: Pick<Alert, "facts" | "severity">, p: Preferences, sentToday: number, now: number): "send" | "push_off" | "not_wanted" | "quiet_hours" | "daily_limit" {
  if (!p.push) return "push_off";
  const wanted = a.facts.some((f) => p.kinds.includes(f.kind) && (f.kind !== "move" || Math.abs(Number(f.measured.change_pct)) >= p.min_move_pct));
  if (!wanted || a.severity < p.min_severity) return "not_wanted";
  if (inQuietHours(p, now)) return "quiet_hours";
  return sentToday >= p.max_per_day ? "daily_limit" : "send";
}
