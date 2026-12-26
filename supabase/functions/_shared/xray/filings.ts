// What a company changed in its yearly filing: risks added, risks dropped, and new warning words. US-registered companies,
// including foreign ones that file a 20-F. The comparison is made here, word for word, not by the AI.
import { annualFilings, secPage } from "../officialData.ts";
import type { Io } from "./countries.ts";

const ENT: Record<string, string> = { amp: "&", nbsp: " ", rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', mdash: ", ", ndash: "-", lt: "<", gt: ">", quot: '"', apos: "'" };
export const textOf = (html: string) => html.replace(/<ix:header[\s\S]*?<\/ix:header>/gi, " ").replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<\/(p|div|tr|h\d|li)>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&([a-z]+);/gi, (m, e) => ENT[e.toLowerCase()] ?? m).replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[ \t\u00a0]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
/** The risk section: the longest stretch between its heading and the next one, so the contents page isn't taken instead. */
export function riskSection(text: string): string | null {
  const find = (from: RegExp, to: RegExp) => { let best = ""; for (const m of text.matchAll(from)) { const rest = text.slice(m.index! + m[0].length), end = rest.search(to), part = end < 0 ? "" : rest.slice(0, end); if (part.length > best.length) best = part; } return best.length > 4000 ? best : null; };
  return find(/\n\s*item\s*1a\.?[\s:.-]*risk\s+factors/gi, /\n\s*item\s*(1b|1c|2)\b/i) ?? find(/\n\s*(?:item\s*)?(?:3\.?)?\s*(?:d\.?)?\s*risk\s+factors/gi, /\n\s*item\s*4\b/i);
}
export const sentences = (t: string) => t.replace(/\n/g, " \n").split(/(?<=[.!?])\s+(?=[A-Z"])|\n/).map((s) => s.trim()).filter((s) => s.length >= 60 && s.length <= 700 && /[a-z]/.test(s));
const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter((w) => w.length > 3));
/** Sentences in one text with no close match in the other. Small edits, dates and figures don't count as changes. */
export function onlyIn(a: string[], b: string[]): string[] {
  const index = new Map<string, number[]>(), sets = b.map(words); sets.forEach((s, i) => { for (const w of s) { const l = index.get(w); if (l) l.push(i); else index.set(w, [i]); } });
  return a.filter((s) => { const w = words(s); if (w.size < 6) return false; const hit = new Map<number, number>(); for (const x of w) { const l = index.get(x); if (!l || l.length > Math.max(5, b.length * 0.2)) continue; for (const i of l) hit.set(i, (hit.get(i) ?? 0) + 1); }
    for (const [i] of [...hit].sort((p, q) => q[1] - p[1]).slice(0, 8)) { let same = 0; for (const x of w) if (sets[i]!.has(x)) same++; if (same / Math.min(w.size, sets[i]!.size) >= 0.7 && same / Math.max(w.size, sets[i]!.size) >= 0.45) return false; } return true; });
}
const ALARM: [string, RegExp][] = [["going concern", /substantial doubt|\bgoing concern\b/i], ["weak financial controls", /material weakness/i], ["breach of loan terms", /(breach|violation|waiver)[^.]{0,60}covenant|covenant[^.]{0,60}(breach|violation|waiver)/i], ["investigation or subpoena", /subpoena|under investigation|investigation by/i], ["past accounts restated", /restate(d|ment) of/i], ["losing a large customer", /loss of (a |any |one or more )?(significant|major|key|large) customers?/i], ["write-downs", /impairment charge/i], ["cyber attack suffered", /(experienced|suffered|subject to)[^.]{0,40}(cyber|security) (attack|incident|breach)/i], ["tariffs", /\btariffs?\b/i], ["artificial intelligence", /artificial intelligence/i]];
export function alarms(now: string, before: string) { return ALARM.flatMap(([name, re]) => { const g = new RegExp(re.source, "gi"), a = (now.match(g) ?? []).length, b = (before.match(g) ?? []).length; return a !== b && (a >= b * 1.5 || b >= a * 1.5) && Math.abs(a - b) >= (b && a ? 3 : 1) ? [{ about: name, mentions_now: a, mentions_before: b }] : []; }); }

export async function filingChanges(a: any, io: Io): Promise<any> {
  const symbol = String(a?.symbol ?? "").trim().toUpperCase(), found = await annualFilings(symbol); if (!found) return { error: "This works for companies registered with the US regulator. For others, open this year's and last year's annual reports with read_web_page and compare them." };
  if (found.list.length < 2) return { error: "Two yearly filings weren't found." };
  const [now, before] = found.list as [{ url: string; filed: string; form: string }, { url: string; filed: string; form: string }], [x, y] = await Promise.all([secPage(now.url), secPage(before.url)]); if (!x || !y) return { error: "The filings didn't open. Try again shortly." };
  const p = textOf(x), q = textOf(y), rn = riskSection(`\n${p}`), rb = riskSection(`\n${q}`); if (!rn || !rb) return { error: "The risk section couldn't be picked out of both filings. Open them with read_web_page instead.", filings: [now, before] };
  const sn = sentences(rn), sb = sentences(rb), added = onlyIn(sn, sb), dropped = onlyIn(sb, sn), lead = (l: string[]) => l.filter((s) => s.length > 90).sort((s, t) => Number(/could|may|might|if /i.test(t)) - Number(/could|may|might|if /i.test(s))), show = (l: string[], n: number) => lead(l).slice(0, n).map((s) => s.slice(0, 330)), top = show(added, 12), gone = show(dropped, 6);
  io.record(now.url, `${found.name}, ${now.form} filed ${now.filed}. New in the risk section:\n${lead(added).slice(0, 40).join("\n")}`); io.record(before.url, `${found.name}, ${before.form} filed ${before.filed}. In the risk section then, gone since:\n${lead(dropped).slice(0, 30).join("\n")}`);
  return { filing_changes: true, company: found.name, compared: [{ filed: now.filed, url: now.url }, { filed: before.filed, url: before.url }], risk_section: { sentences_now: sn.length, sentences_before: sb.length, new: added.length, dropped: dropped.length }, new_risks: top, dropped_risks: gone, warning_words: alarms(p, q), how: "Sentences with no close match in the other year. Rewording can look like a change, so read the passage before relying on it. These words count as read, so you can quote them." };
}
