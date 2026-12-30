// What Marcus and Amara say in a meeting arrives as plain lines. This turns the stream into sentences that can be spoken at once,
// and checks what was said against the figures they were given. No network, so it can be tested.
export type Who = "marcus" | "amara";
export const MOODS = ["nods", "smiles", "laughs", "thinks", "serious", "surprised", "disagrees"] as const;
export type Mood = (typeof MOODS)[number] | "";
export type Line = { type: "say"; who: Who; mood: Mood; text: string } | { type: "look_up"; question: string } | { type: "to_do"; owner: "you" | Who; text: string };
export interface Turn { who: "you" | Who | "note"; text: string; at?: string; mood?: string; cut?: boolean }

const HEAD = /^\s*\**(MARCUS|AMARA)\**\s*(?:[([]([^)\]]{0,30})[)\]])?\s*\**\s*:\**\s*/i, OTHER = /^\s*(LOOK UP|TO DO)\s*:\s*/i;
const SHORT = /\b(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|no|approx|inc|ltd|co|u\.s|u\.k)\.$/i;
/** The end of the first whole sentence, or -1 while it can't be known. A full stop inside a figure isn't one. */
export function sentenceEnd(t: string): number {
  for (let i = 0; i < t.length - 1; i++) { if (!".!?".includes(t[i]!)) continue; let j = i + 1; while (j < t.length && /["')\]’”]/.test(t[j]!)) j++; if (j >= t.length) return -1; if (!/\s/.test(t[j]!) || SHORT.test(t.slice(0, i + 1))) continue; if (t.slice(0, j).trim().length >= 12) return j; }
  return -1;
}
const clean = (t: string) => t.replace(/[*_`#]/g, "").replace(/\((?:nods|smiles|laughs|thinks|serious|surprised|disagrees|pauses)[^)]*\)/gi, "").replace(/\s+/g, " ").trim();
const moodOf = (m = ""): Mood => MOODS.find((x) => m.toLowerCase().includes(x.slice(0, -1))) ?? "";

export function reader() {
  let buf = "", who: Who = "marcus", mood: Mood = "", inside = false; const out: Line[] = [];
  const say = (t: string) => { const text = clean(t); if (/[a-z0-9]/i.test(text)) out.push({ type: "say", who, mood, text }); };
  const sentences = (last: boolean) => { for (let e = sentenceEnd(buf); e >= 0; e = sentenceEnd(buf)) { say(buf.slice(0, e)); buf = buf.slice(e).replace(/^\s+/, ""); } if (last) { say(buf); buf = ""; } };
  const step = (end: boolean): boolean => {
    const nl = buf.indexOf("\n"), line = nl >= 0 ? buf.slice(0, nl) : buf, whole = nl >= 0 || end;
    if (!inside) {
      if (!line.trim() && nl >= 0) { buf = buf.slice(nl + 1); return true; }
      const o = line.match(OTHER);
      if (o) {
        if (!whole) return false; const rest = clean(line.slice(o[0].length)); buf = nl >= 0 ? buf.slice(nl + 1) : "";
        if (rest) { if (/^look/i.test(o[1]!)) out.push({ type: "look_up", question: rest.slice(0, 500) }); else { const m = rest.match(/^(you|marcus|amara)\s*[|:–-]\s*/i); out.push({ type: "to_do", owner: (m?.[1]?.toLowerCase() ?? "you") as "you", text: (m ? rest.slice(m[0].length) : rest).slice(0, 300) }); } } return nl >= 0;
      }
      const h = line.match(HEAD);
      if (h) { who = h[1]!.toLowerCase() as Who; mood = moodOf(h[2]); buf = buf.slice(h[0].length); inside = true; return true; }
      if (!whole && line.length < 45) return false; // the name may still be arriving
      mood = ""; inside = true; return true;
    }
    if (nl >= 0) { const rest = buf.slice(nl + 1); buf = line; sentences(true); buf = rest; inside = false; return true; }
    // The text may end where a sentence does, so the next letters decide.
    sentences(end); if (end) inside = false; return false;
  };
  const run = (end: boolean) => { while (buf && step(end)); return out.splice(0); };
  return { feed: (d: string) => { buf += d.replace(/\r/g, ""); return run(false); }, end: () => run(true) };
}

// ───────── Figures ─────────
const SCALE: Record<string, number> = { thousand: 1e3, k: 1e3, million: 1e6, m: 1e6, billion: 1e9, bn: 1e9, trillion: 1e12, tn: 1e12 };
const figures = (t: string) => [...t.matchAll(/([£$€])?\s?(\d[\d,]*(?:\.\d+)?)\s*(%|per cent|percent|thousand|million|billion|trillion|bn|tn|[mk]\b)?/gi)].map((m) => ({ text: m[0].trim(), n: Number(m[2]!.replace(/,/g, "")), unit: (m[3] ?? "").toLowerCase(), money: !!m[1] }));
/** Amounts and percentages that were said but aren't in anything they were given. Rounding is allowed. */
export function strays(said: string, given: string): string[] {
  const have = [...new Set(figures(given).flatMap((f) => [f.n, f.n * (SCALE[f.unit] ?? 1)]))];
  const near = (x: number) => have.some((h) => x === h || Math.abs(x - h) <= Math.abs(h) * 0.02 || x === Math.round(h) || x === Math.round(h * 10) / 10);
  return [...new Set(figures(said).filter((f) => f.money || f.unit).filter((f) => { const x = f.n * (SCALE[f.unit] ?? 1); return !near(x) && ![1e3, 1e6, 1e9].some((k) => near(x / k)); }).map((f) => f.text))].slice(0, 6);
}

// ───────── News ─────────
export interface Story { title: string; url: string; from: string; at: string }
const text = (s = "") => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]*>/g, "").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff))).replace(/&apos;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
export function readFeed(xml: string, from: string, now = Date.now(), hours = 36): Story[] {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(([i]) => { const get = (t: string) => text(i.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, "i"))?.[1]), at = Date.parse(get("pubDate")); return { title: get("title").slice(0, 200), url: get("link"), from, at: Number.isFinite(at) ? new Date(at).toISOString() : "" }; })
    .filter((s) => s.title && /^https:\/\//.test(s.url) && s.at && now - Date.parse(s.at) < hours * 36e5 && Date.parse(s.at) < now + 36e5);
}
const COMMON = new Set("about after against amid from have into more over says than that their this what when will with year week crypto market price".split(" "));
const words = (t: string) => new Set(t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3 && !COMMON.has(w)));
/** The same story in several places counts once, and stories carried by more places come first. */
export function hotTopics(stories: Story[], n = 12): (Story & { also: string[] })[] {
  const groups: { lead: Story; w: Set<string>; from: Set<string> }[] = [];
  for (const s of [...stories].sort((a, b) => b.at.localeCompare(a.at))) { const w = words(s.title), g = groups.find((x) => { const same = [...w].filter((y) => x.w.has(y)).length; return same >= 3 || (same >= 2 && same / Math.min(w.size, x.w.size) >= 0.5); }); if (g) g.from.add(s.from); else groups.push({ lead: s, w, from: new Set([s.from]) }); }
  return groups.sort((a, b) => b.from.size - a.from.size || b.lead.at.localeCompare(a.lead.at)).slice(0, n).map((g) => ({ ...g.lead, also: [...g.from].filter((f) => f !== g.lead.from) }));
}
