// Market alerts and reports an administrator sent to this member's account. The database returns only their own, and none that were taken back.
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { take } from "@/alerts/data";
import { supabase } from "@/alerts/host";

export interface SentItem {
  id: string; created_at: string; kind: "signal" | "report"; title: string; body: string; report_id: string | null; opened: boolean;
  asset: { id: string; symbol: string; name: string; gbp?: number | null; at?: string } | null;
  evidence: { text: string; url: string }[]; alert: MarketAlert | null; holding: string | null;
}
export interface AlertLine { text: string; facts: string[] }
/** Written by the research desk, checked by a second reviewer and approved by a person. */
export interface MarketAlert { title: string; push: string; happened: AlertLine; unusual: AlertLine; together: AlertLine; demand: AlertLine[]; pressure: AlertLine[]; unknown: string; levels: { label: string; usd: number }[]; history: string | null; risk: string[]; why: string[]; reported: { text: string; url: string }[]; sources: { topic: string; text: string; url: string; at: string }[]; price: { usd: number; gbp: number }; read_at: string }
const db = supabase as any;

export const useSent = () => useQuery({ queryKey: ["sent"], staleTime: 60_000, refetchInterval: 120_000, queryFn: async (): Promise<SentItem[]> => {
  const { data: u } = await supabase.auth.getUser(); if (!u.user) return [];
  const rows = await take(db.from("member_send_recipients").select("opened_at,member_sends!inner(id,created_at,kind,title,body,asset,report_id,evidence,alert,holding,recalled_at)").eq("user_id", u.user.id).is("member_sends.recalled_at", null).limit(300));
  return rows.map((r: any) => ({ ...r.member_sends, opened: !!r.opened_at })).sort((a: SentItem, b: SentItem) => b.created_at.localeCompare(a.created_at));
} });

/** Tells the server these have been seen, once they have been on screen for a moment. */
export function useOpened(items: SentItem[]) {
  const qc = useQueryClient(), ids = items.filter((s) => !s.opened).map((s) => s.id).slice(0, 100).join(",");
  useEffect(() => {
    if (!ids) return;
    const t = window.setTimeout(() => { void db.rpc("open_member_sends", { _ids: ids.split(",") }).then(({ error }: any) => { if (!error) void qc.invalidateQueries({ queryKey: ["sent"] }); }); }, 1500);
    return () => clearTimeout(t);
  }, [ids, qc]);
}
