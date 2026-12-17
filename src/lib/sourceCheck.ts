// What the scraper found out about the company behind a source website (supabase/functions/_shared/sourcing).
export interface SourceCheck {
  site: string; status: "known" | "trusted" | "verified" | "review" | "blocked"; company: string | null;
  checks: { label: string; ok: boolean; detail: string }[];
}

const hostOf = (address: string): string | null => {
  try { return new URL(/^https?:\/\//.test(address.trim()) ? address.trim() : `https://${address.trim()}`).hostname.toLowerCase().replace(/^www\./, ""); } catch { return null; }
};

/** "https://www.shop.example.co.uk/x" to "example.co.uk", the same way the scraper names a site. */
export function siteFrom(address: string): string | null {
  const h = hostOf(address);
  if (!h || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(h)) return null;
  return h.split(".").slice(/\.(co|org|ac|gov|ltd|plc|me|net|com)\.[a-z]{2}$/.test(h) ? -3 : -2).join(".");
}

export function checkFor(checks: Record<string, SourceCheck> | undefined, url?: string | null): SourceCheck | null {
  const h = url ? hostOf(url) : null;
  return (h && checks && Object.values(checks).find((c) => h === c.site || h.endsWith(`.${c.site}`))) || null;
}
