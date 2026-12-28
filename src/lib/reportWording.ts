// Checks on published reports (2026-12-28). Old reports stay readable as a historical record, so each one older than 90 days says so,
// and wording that could be read as a tip is listed for the administrator, who decides what to do with it.

export const HISTORICAL_AFTER_DAYS = 90;
export const isHistorical = (date: Date, now = Date.now()) => now - date.getTime() > HISTORICAL_AFTER_DAYS * 86_400_000;
export const historicalNotice = (written: string) => `Historical report, written ${written}. Its prices, figures and views have not been updated since.`;

/** Stored pages say "Conviction". The number was always the writer's own rating of its evidence, so that is what members see. */
export const plainScoreLabel = (html: string) => html.replace(/(<span class="label">)\s*Conviction\s*(<\/span>)/gi, "$1Evidence score$2");

const CHECKS: { kind: string; find: RegExp }[] = [
  { kind: "Buy or sell wording", find: /\b(?:strong(?:ly)? (?:buy|sell)|(?:buy|sell) (?:now|signal|rating|recommendation|zone)|(?:we|i) (?:recommend|suggest|advise)(?: (?:buying|selling|holding|accumulating|investors?|a (?:buy|sell|hold)))|accumulate (?:on|at|below|under|now)|(?:take|taking) profits?|overweight|underweight|entry (?:point|price|zone)|stop[- ]loss|(?:increase|reduce|build) (?:your|a) position|should (?:buy|sell|consider (?:buying|selling|adding)))\b/gi },
  { kind: "Price target", find: /\b(?:(?:price|upside|downside) (?:target|objective)s?|target price|fair value (?:of|at)|(?:could|will|may|to) (?:reach|hit|trade at) (?:US)?[$£€]\s?\d[\d,.]*|\d+(?:\.\d+)?% upside|\d+(?:\.\d+)?x (?:return|upside|potential))\b/gi },
  { kind: "Promise or hype", find: /\b(?:guaranteed?|risk[- ]free|can'?t lose|explosive|poised (?:for|to)|primed for|undervalued|multibagger|moonshot|exponential growth|don'?t miss|once in a lifetime)\b/gi },
];

export interface WordingFlag { kind: string; text: string }

const plain = (html: string) => html.replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, " ");

/** Each match with a few words either side. A match is a reason to read the passage, not proof that it is wrong. */
export function wordingFlags(...parts: (string | null | undefined)[]): WordingFlag[] {
  const text = parts.filter(Boolean).map((p) => plain(p!)).join(" \u2022 ");
  return CHECKS.flatMap(({ kind, find }) => [...text.matchAll(find)].map((m) => ({
    kind, text: text.slice(Math.max(0, m.index! - 60), m.index! + m[0].length + 60).trim(),
  })));
}
