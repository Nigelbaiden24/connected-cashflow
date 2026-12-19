// Premium reports: sold one at a time, with a lower price for subscribers. Prices and access come from the server.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isEmbedded } from "@/lib/embed";

export interface PremiumReport {
  id: string; title: string; summary: string; contents: string[]; category: string | null; author_name: string | null;
  page_count: number | null; report_date: string | null;
  price_pence: number; subscriber_price_pence: number; subscriber_discount_percent: number; your_price_pence: number;
  cover_url: string | null; owned: boolean; can_open: boolean; for_sale: boolean;
}
export interface PremiumList { viewer: { signed_in: boolean; subscriber: boolean }; reports: PremiumReport[] }

export const pounds = (pence: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: pence % 100 ? 2 : 0 }).format(pence / 100);

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  const { data, error } = await supabase.functions.invoke("premium-reports", {
    body, headers: session ? { Authorization: `Bearer ${session.access_token}` } : undefined,
  });
  if (error) {
    const detail = await (error as any).context?.json?.().catch(() => null);
    throw new Error(detail?.error ?? "Something went wrong. Please try again.");
  }
  return data as T;
}

export const usePremiumReports = (userId: string | undefined, ready = true) =>
  useQuery({
    queryKey: ["premium-reports", userId ?? "guest"], queryFn: async () => {
      const list = await call<PremiumList>({ action: "list" });
      if (!Array.isArray(list?.reports)) throw new Error("Premium reports couldn't be loaded.");
      return list;
    }, enabled: ready, retry: 1, staleTime: 60_000,
    // Payment happens in another tab, so coming back to this one checks again.
    refetchOnWindowFocus: "always",
  });

export const buyPremium = (report_id: string) => call<{ url?: string; owned?: boolean }>({ action: "buy", report_id, agreed: true, embedded: isEmbedded });
export const openPremium = (report_id: string) => call<{ url: string }>({ action: "open", report_id });

/** Opens a tab on the click itself, so it isn't blocked, then sends it to the address once we have it. */
export async function openInTab(getUrl: () => Promise<string | undefined>): Promise<string | undefined> {
  const tab = window.open("", "_blank");
  try {
    const url = await getUrl();
    if (url && tab) { tab.opener = null; tab.location.href = url; return undefined; }
    tab?.close();
    return url;
  } catch (e) { tab?.close(); throw e; }
}
