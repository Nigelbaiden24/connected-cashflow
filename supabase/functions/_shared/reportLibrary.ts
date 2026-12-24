// Which research reports are on show. Since 2026-12-24 that is every published report, apart from any the admin hides.
// With show_all off it is a short, current selection: strong scores, one report for each company or token, and a spread of themes.
// Nothing is deleted: reports that aren't chosen stay in the admin. Used by the API, the scheduler, the site and the admin.

export interface LibraryRules {
  /** Every published report is on show, and the limits below are not used. */
  show_all: boolean;
  /** The most reports on show at once. */
  stock: number; crypto: number;
  min_score: number;
  max_age_days: number;
  /** New reports written each month, for each of stocks and crypto. */
  new_per_month: number;
  /** Report ids the admin always shows, or never shows. */
  pinned: string[]; hidden: string[];
}
export const DEFAULT_RULES: LibraryRules = { show_all: true, stock: 12, crypto: 8, min_score: 4, max_age_days: 365, new_per_month: 4, pinned: [], hidden: [] };
export const RULES_KEY = "report_library";

export interface LibraryReport {
  id: string; asset_type: string; title: string; ticker?: string | null; ai_score?: number | null; ai_tags?: string[] | null;
  report_date?: string | null; promoted_at?: string | null; created_at: string;
}

export function parseRules(value: unknown): LibraryRules {
  const v = (value ?? {}) as Record<string, unknown>;
  const num = (k: "stock" | "crypto" | "min_score" | "max_age_days" | "new_per_month", min: number, max: number) => {
    const n = v[k] === null || v[k] === "" || v[k] === undefined ? NaN : Number(v[k]);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : DEFAULT_RULES[k];
  };
  const ids = (x: unknown) => (Array.isArray(x) ? x.filter((i): i is string => typeof i === "string") : []);
  return {
    show_all: v.show_all !== false,
    stock: Math.round(num("stock", 1, 60)), crypto: Math.round(num("crypto", 1, 60)), min_score: num("min_score", 0, 5),
    max_age_days: Math.round(num("max_age_days", 30, 3650)), new_per_month: Math.round(num("new_per_month", 0, 60)),
    pinned: ids(v.pinned), hidden: ids(v.hidden),
  };
}

const THEMES: Record<"stock" | "crypto", [string, RegExp][]> = {
  stock: [
    ["Healthcare and biotech", /biotech|oncolog|pharma|health|medic|clinical|therap|drug|gene|crispr|diagnos|vaccin|neuro|bio(logic|print|manufact)/i],
    ["Energy and resources", /uranium|nuclear|lithium|mining|mineral|rare.?earth|oil|\bgas\b|energy|solar|wind|hydrogen|batter|copper|gold|silver|metal|commodit|geotherm|helium|graphite|steel|iron|carbon|climate|fuel/i],
    ["Technology and AI", /\bai\b|artificial intel|semicond|chip|data cent|quantum|robot|software|cloud|cyber|optic|photon|lidar|radar|autonom|compute|satellite|space|drone|5g|digital/i],
    ["Industry and defence", /defen[cs]e|aerospace|shipping|logistic|supply chain|manufactur|industrial|infrastructure|construction|transport|rail|port/i],
    ["Food, water and land", /food|agri|water|fertili|farm|crop|timber|aquacultur/i],
    ["Finance and consumer", /bank|financ|insur|fintech|credit|payment|consumer|retail|luxury|travel|gaming|media|real estate|reit|property/i],
  ],
  crypto: [
    ["AI and infrastructure", /\bai\b|depin|compute|storage|oracle|data avail|render|edge|infrastructure/i],
    ["Networks and scaling", /layer.?[123]|\bl[123]s?\b|omnichain|bridging|rollup|scal|modular|zero.?knowledge|\bzk\b|restak|staking|interop|bitcoin|ethereum|solana/i],
    ["DeFi and real-world assets", /defi|lending|liquidity|\bdex\b|yield|stablecoin|\brwas?\b|real.?world|tokeni[sz]|perp/i],
  ],
};
const OTHER = { stock: "Other companies", crypto: "Other tokens" };
export const themeNames = (asset: "stock" | "crypto") => [...THEMES[asset].map(([n]) => n), OTHER[asset]];

/** The heading a report sits under, from its title first and then its tags in order. */
export function themeOf(r: Pick<LibraryReport, "asset_type" | "title" | "ai_tags">): string {
  const asset = r.asset_type === "crypto" ? "crypto" : "stock";
  for (const text of [...(r.ai_tags ?? []).slice(0, 4), r.title]) {
    const hit = THEMES[asset].find(([, re]) => re.test(text ?? ""));
    if (hit) return hit[0];
  }
  return OTHER[asset];
}

const dateOf = (r: LibraryReport) => r.report_date ?? r.promoted_at ?? r.created_at;

/** The reports on show, newest month first and strongest first within it. */
export function selectLibrary<T extends LibraryReport>(reports: T[], rules: LibraryRules = DEFAULT_RULES, now = Date.now()): T[] {
  const oldest = new Date(now - rules.max_age_days * 86_400_000).toISOString().slice(0, 10);
  const pinned = new Set(rules.pinned), hidden = new Set(rules.hidden);
  const order = (a: T, b: T) =>
    Number(pinned.has(b.id)) - Number(pinned.has(a.id)) ||
    dateOf(b).slice(0, 7).localeCompare(dateOf(a).slice(0, 7)) ||
    (Number(b.ai_score) || 0) - (Number(a.ai_score) || 0) ||
    dateOf(b).localeCompare(dateOf(a)) || a.id.localeCompare(b.id);
  return (["stock", "crypto"] as const).flatMap((asset) => {
    if (rules.show_all) return reports.filter((r) => r.asset_type === asset && !hidden.has(r.id)).sort(order);
    const limit = rules[asset], each = Math.max(2, Math.ceil(limit / 4));
    const pool = reports.filter((r) => r.asset_type === asset && !hidden.has(r.id) &&
      (pinned.has(r.id) || ((Number(r.ai_score) || 0) >= rules.min_score && dateOf(r).slice(0, 10) >= oldest))).sort(order);
    const chosen: T[] = [], spare: T[] = [], themes = new Map<string, number>(), tickers = new Set<string>();
    for (const r of pool) {
      const ticker = r.ticker?.trim().toUpperCase();
      if (ticker && tickers.has(ticker) && !pinned.has(r.id)) continue;
      if (ticker) tickers.add(ticker);
      const theme = themeOf(r), n = themes.get(theme) ?? 0;
      if (n >= each && !pinned.has(r.id)) { spare.push(r); continue; }
      themes.set(theme, n + 1);
      chosen.push(r);
    }
    // A theme goes over its share only when there is room left.
    return [...chosen.slice(0, limit), ...spare.slice(0, Math.max(0, limit - chosen.length))].sort(order);
  });
}

/** Reports under their themes, in a fixed order, leaving out empty themes. */
export function byTheme<T extends LibraryReport>(reports: T[], asset: "stock" | "crypto"): { theme: string; reports: T[] }[] {
  return themeNames(asset).map((theme) => ({
    theme, reports: reports.filter((r) => themeOf(r) === theme).sort((a, b) => (Number(b.ai_score) || 0) - (Number(a.ai_score) || 0) || dateOf(b).localeCompare(dateOf(a))),
  })).filter((g) => g.reports.length);
}
