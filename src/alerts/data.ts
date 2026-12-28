import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "./host";

export const BASE = "/investor/crypto-alerts";
const db = supabase as any;

export type Quality = "ok" | "single_source" | "stale" | "missing" | "conflict" | "unconfirmed";
export interface Coin { id: string; symbol: string; name: string; average_volume: number | null; latest: Latest | null }
export interface Latest { asset_id: string; usd: number | null; gbp: number | null; volume_24h: number | null; market_cap: number | null; change_1h: number | null; change_6h: number | null; change_24h: number | null; provider: string | null; source_at: string | null; quality: Quality; checked_at: string }
export type Kind = "move" | "high" | "low" | "volume";
export interface AlertRow { id: string; created_at: string; asset_id: string; kind: Kind; direction: "up" | "down"; severity: number; title: string; body: string; unknown: string; facts: { rule: string; text: string; calculation: string }[]; escalates: string | null; provider: string; checked_with: string | null; quality: Quality; source_at: string; retrieved_at: string; hidden: boolean; hidden_reason: string | null }
export interface Preferences { push: boolean; kinds: Kind[]; min_move_pct: number; min_severity: number; max_per_day: number; quiet_from: string | null; quiet_to: string | null; timezone: string }
export const DEFAULTS: Preferences = { push: false, kinds: ["move", "high", "low", "volume"], min_move_pct: 3, min_severity: 1, max_per_day: 10, quiet_from: null, quiet_to: null, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/London" };
export const KINDS: { id: Kind; label: string }[] = [{ id: "move", label: "Price moves" }, { id: "high", label: "New highs" }, { id: "low", label: "New lows" }, { id: "volume", label: "Trading volume" }];

export const take = async (q: PromiseLike<{ data: any; error: any }>) => { const { data, error } = await q; if (error) throw error; return data; };
const numbers = <T extends object>(r: T, keys: (keyof T)[]) => ({ ...r, ...Object.fromEntries(keys.map((k) => [k, r[k] === null || r[k] === undefined ? null : Number(r[k])])) }) as T;

export const useCoins = () => useQuery({ queryKey: ["crypto", "coins"], refetchInterval: 60_000, queryFn: async (): Promise<Coin[]> => {
  const [coins, latest] = await Promise.all([take(db.from("crypto_assets").select("id,symbol,name,average_volume").eq("enabled", true).order("position")), take(db.from("crypto_latest").select("*"))]);
  return coins.map((c: any) => { const l = latest.find((x: any) => x.asset_id === c.id); return { ...numbers(c, ["average_volume"]), latest: l ? numbers(l as Latest, ["usd", "gbp", "volume_24h", "market_cap", "change_1h", "change_6h", "change_24h"]) : null }; });
} });
export const useRunning = () => useQuery({ queryKey: ["crypto", "running"], refetchInterval: 60_000, queryFn: async () => !!(await take(db.rpc("crypto_alerts_running"))) });
export const useAlerts = (limit: number, assets?: string[], kind?: Kind | "all") => useQuery({ queryKey: ["crypto", "alerts", limit, assets, kind], refetchInterval: 60_000, enabled: !assets || assets.length > 0, placeholderData: (old: AlertRow[] | undefined) => old, queryFn: async (): Promise<AlertRow[]> => {
  let q = db.from("crypto_alerts").select("*").order("created_at", { ascending: false }).limit(limit);
  if (assets) q = q.in("asset_id", assets);
  if (kind && kind !== "all") q = q.contains("facts", JSON.stringify([{ kind }]));
  return take(q);
} });
export const useSeries = (asset: string, hours: number) => useQuery({ queryKey: ["crypto", "series", asset, hours], refetchInterval: 300_000, queryFn: async () => ((await take(db.rpc("crypto_series", { _asset: asset, _hours: hours }))) as any[]).map((p) => ({ at: Date.parse(p.at), usd: Number(p.usd) })) });
export const useRules = () => useQuery({ queryKey: ["crypto", "rules"], queryFn: async () => ((await take(db.from("crypto_alert_rules").select("*").order("position"))) as any[]).map((r) => ({ ...r, threshold: r.threshold === null ? null : Number(r.threshold) })) });

const me = async () => { const { data } = await supabase.auth.getUser(); if (!data.user) throw new Error("Please sign in again."); return data.user.id; };
export const useWatched = () => useQuery({ queryKey: ["crypto", "watched"], queryFn: async (): Promise<string[]> => (await take(db.from("crypto_watchlist").select("asset_id"))).map((r: any) => r.asset_id) });
export function useWatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ asset, on }: { asset: string; on: boolean }) => { const user_id = await me(); await take(on ? db.from("crypto_watchlist").upsert({ user_id, asset_id: asset }, { onConflict: "user_id,asset_id", ignoreDuplicates: true }) : db.from("crypto_watchlist").delete().eq("user_id", user_id).eq("asset_id", asset)); },
    onSettled: () => qc.invalidateQueries({ queryKey: ["crypto", "watched"] }), onError: () => toast.error("That couldn't be saved. Try again."),
  });
}
export const usePreferences = () => useQuery({ queryKey: ["crypto", "preferences"], queryFn: async (): Promise<Preferences> => { const r = await take(db.from("crypto_alert_preferences").select("*").maybeSingle()); return r ? { ...DEFAULTS, ...r, min_move_pct: Number(r.min_move_pct), quiet_from: r.quiet_from?.slice(0, 5) ?? null, quiet_to: r.quiet_to?.slice(0, 5) ?? null } : DEFAULTS; } });
export function useSavePreferences() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async (p: Preferences) => { const user_id = await me(); const { push, kinds, min_move_pct, min_severity, max_per_day, quiet_from, quiet_to, timezone } = p; await take(db.from("crypto_alert_preferences").upsert({ user_id, push, kinds, min_move_pct, min_severity, max_per_day, quiet_from, quiet_to, timezone, updated_at: new Date().toISOString() })); },
    onSuccess: () => { toast.success("Saved"); return qc.invalidateQueries({ queryKey: ["crypto", "preferences"] }); }, onError: () => toast.error("That couldn't be saved. Try again.") });
}

// ── Words and figures ────────────────────────────────────────────────────────
export const money = (n: number | null | undefined, sign = "£") => (n == null ? "–" : `${sign}${n.toLocaleString("en-GB", n >= 1000 ? { maximumFractionDigits: 0 } : n >= 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumSignificantDigits: 4 })}`);
export const big = (n: number | null | undefined, sign = "$") => (n == null ? "–" : `${sign}${n.toLocaleString("en-GB", { notation: "compact", maximumFractionDigits: 1 })}`);
export const change = (n: number | null | undefined) => (n == null ? "–" : `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}%`);
export const when = (s: string) => new Date(s).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const SEVERITY = ["", "Standard", "Notable", "Major"];

/** How far to trust the price on screen, in words. */
export function trust(l: Latest | null, now = Date.now()): { good: boolean; text: string } {
  if (!l || l.usd == null) return { good: false, text: "No price yet" };
  if (now - Date.parse(l.checked_at) > 10 * 60_000) return { good: false, text: `Not updating. Last price ${when(l.source_at!)}` };
  if (l.quality === "ok" || l.quality === "single_source") return { good: true, text: `${l.provider}, ${when(l.source_at!)}` };
  return { good: false, text: `${{ stale: "The latest price is old", missing: "The price feed isn't answering", conflict: "Two providers disagree", unconfirmed: "Waiting to confirm a sudden change" }[l.quality]}. Showing ${when(l.source_at!)}` };
}
