// What a market alert may not say. The database refuses the same things again (alert_wording_problem), so this list and that one must match.
// The test for UK law is whether a reasonable reader would think the message tries to persuade them to trade, so whole kinds of phrase are out.
const RULES: [RegExp, string][] = [
  [/(^|[.!?:;\n]\s*)(strong |time to |now )?(buy|sell|hold|short|accumulate)\b(?!-)/, "It tells people to buy, sell or hold."],
  [/\b(buy|sell|short|accumulate)\s+(now|today|it|this|these|at|before|below|above|under|the dip|more|some|signal)\b/, "It tells people to buy, sell or hold."],
  [/\b(good|great|best|right|perfect|ideal|attractive)\s+(time|moment|price|place|level|entry)\b/, "It tells people to buy, sell or hold."],
  [/\b(you|we|investors|traders|members|clients|everyone|holders)\s+(\w+\s+){0,3}(should|must|recommend|advise|need to|ought to|may want to|might want to)\b/, "It reads as advice on what to do."],
  [/\b(we|i)\s+(would|are|am)\s+(buying|selling|buy|sell)\b/, "It reads as advice on what to do."],
  [/\b(consider|worth|think about|look at)\s+(buying|selling|adding|trimming|taking|getting|entering|exiting)\b/, "It reads as advice on what to do."],
  [/\b(price target|target price|take[ -]?profit|stop[ -]?loss|(entry|exit|buy|sell) (price|point|zone|level|signal))\b/, "It gives a price target or a trading level."],
  [/\b(will|going to|set to|bound to|certain to|sure to|about to|poised to|likely to|expected to|could soon|should)\s+(\w+\s+){0,2}(rise|climb|soar|rally|surge|jump|double|triple|moon|explode|recover|rebound|bounce|fall|drop|crash|collapse|outperform|hit|reach|break|continue)\b/, "It predicts a price."],
  [/\b(bullish|bearish|breakout|undervalued|overvalued|oversold|overbought|cheap|bargain|upside|downside|opportunity|opportunities|momentum|conviction|confidence level|don'?t miss|act fast|last chance|hurry|before it'?s too late)\b/, "It uses trading-tip or sales language."],
  [/\b(guaranteed?|risk[ -]?free|can'?t lose|cannot lose|easy money|no risk|sure thing|safe investment)\b/, "It promises a result or says there is no risk."],
  [/\b(because of|due to|caused by|driven by|triggered by|thanks to|as a result of|sparked by)\b/, "It states a cause. Say what happened at the same time, and that the cause isn't known."],
];
export const plain = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'");
export function wordingProblem(text: string): string | null {
  const t = plain(text); for (const [re, why] of RULES) if (re.test(t)) return why;
  return /\p{Extended_Pictographic}/u.test(text) ? "It uses emojis." : null;
}
export const PATTERNS = RULES;
