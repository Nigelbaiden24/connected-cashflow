import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface TickerCoin { id: string; name: string; symbol: string; gbp: number; change_24h: number; change_7d?: number | null; market_cap?: number | null; spark_usd?: number[] }
export interface Reading { coins: TickerCoin[]; fetched_at: string }

/** Old or broken readings aren't shown: no price is better than a wrong one. */
export const freshReading = (d: any, now = Date.now()): Reading | null =>
  Array.isArray(d?.coins) && d.coins.length >= 5 && d.fetched_at && now - Date.parse(d.fetched_at) < 3_600_000 &&
  d.coins.every((c: TickerCoin) => Number.isFinite(c.gbp) && Number.isFinite(c.change_24h)) ? d : null;

/** The largest cryptoassets by market value. No sign-in needed. The server renews its copy at most every five minutes. */
export const useTicker = () => useQuery({
  queryKey: ["ticker"], refetchInterval: 5 * 60_000, staleTime: 60_000,
  queryFn: async () => {
    const { data, error } = await supabase.functions.invoke("crypto-alerts", { body: { action: "ticker" } });
    if (error) throw error;
    return freshReading(data);
  },
});

/** What the whole list did in 24 hours, in plain counts. Under 0.05% either way counts as unchanged. */
export function marketMood(coins: TickerCoin[]) {
  const up = coins.filter((c) => c.change_24h >= 0.05).length, down = coins.filter((c) => c.change_24h <= -0.05).length;
  const size = coins.reduce((s, c) => s + Math.abs(c.change_24h), 0) / (coins.length || 1);
  return { up, down, flat: coins.length - up - down, size };
}

export interface WeekReading { low: number; high: number; last: number; place: number; swing: number; text: string }
/** Where the newest price sits between the week's lowest and highest. A description of what happened, never of what comes next. */
export function weekReading(c: Pick<TickerCoin, "spark_usd">): WeekReading | null {
  const p = c.spark_usd ?? [];
  if (p.length < 20) return null;
  const low = Math.min(...p), high = Math.max(...p), last = p[p.length - 1];
  if (!(high > low)) return null;
  const place = ((last - low) / (high - low)) * 100;
  return { low, high, last, place, swing: ((high - low) / low) * 100,
    text: place >= 95 ? "At or near its highest of the week" : place <= 5 ? "At or near its lowest of the week" : place >= 60 ? "In the upper part of its week's range" : place <= 40 ? "In the lower part of its week's range" : "Around the middle of its week's range" };
}
