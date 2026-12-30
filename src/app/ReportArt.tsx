import { hash } from "@/components/research/ReportCover";
import type { PromotedReport } from "@/lib/researchFeed";

// Report covers, drawn from what the report is about: one accent colour for the coin and one pattern for the subject, on the same
// dark ground, so the library reads as one series. The patterns are decoration and never stand for real figures.
type Subject = "flows" | "network" | "markets" | "risk" | "protocols";
const SUBJECT: [Subject, RegExp][] = [
  ["risk", /risk|hack|exploit|outage|security|regulat|scam|depeg|fraud|legal/], ["flows", /flow|liquidity|stablecoin|etf|fund|capital|rotation|cash|deposit/],
  ["protocols", /defi|staking|layer|protocol|ecosystem|token|lending|bridge|oracle|agent|contract|rollup/], ["network", /mining|network|halving|on-chain|hash|block|node|supply/], ["markets", /market|price|volume|trading|cycle|macro|earnings|report|revenue|outlook/],
];
const NAME: Record<Subject, string> = { flows: "Flows", network: "Network", markets: "Markets", risk: "Risk", protocols: "Protocols" };
const COIN: [string, RegExp][] = [["#f7a531", /\bbtc\b|bitcoin/], ["#8b9bff", /\beth\b|ethereum/], ["#2fe0a5", /\bsol\b|solana/], ["#5cc8ff", /\bxrp\b|ripple/], ["#f2c94c", /\bbnb\b/], ["#38d6c4", /stablecoin|\busd[ct]\b|dollar/]];
const OTHER = ["#5cc8ff", "#a78bfa", "#38d6c4", "#f2a65a", "#f27fa5", "#8b9bff"];

type Cover = Pick<PromotedReport, "title" | "ticker" | "asset_type" | "ai_tags">;
export function coverOf(r: Cover) {
  const words = `${r.ticker ?? ""} ${r.title}`.toLowerCase(), seed = hash(r.title || "report"), kinds = Object.keys(NAME) as Subject[];
  const subject = SUBJECT.find(([, re]) => re.test(r.title.toLowerCase()))?.[0] ?? kinds[seed % kinds.length]!;
  return { subject, seed, accent: COIN.find(([, re]) => re.test(words))?.[0] ?? OTHER[seed % OTHER.length]!, label: r.ticker?.split(/[ ,/]/)[0]?.slice(0, 6).toUpperCase() || (r.asset_type === "stock" ? "Company" : NAME[subject]) };
}

/** A number from 0 to 1 that is always the same for the same report and place. */
const at = (seed: number, i: number) => { const x = Math.sin(seed % 9973 + i * 78.233) * 43758.5453; return x - Math.floor(x); };
function Pattern({ subject, seed }: { subject: Subject; seed: number }) {
  const r = (i: number) => at(seed, i);
  if (subject === "flows") return <>{Array.from({ length: 9 }, (_, i) => <path key={i} strokeOpacity={0.16 + i * 0.07} d={`M-5 ${20 + i * 7 + r(1) * 20}C${30 + r(2) * 25} ${-10 + i * 10 + r(3) * 30} ${55 + r(4) * 25} ${70 + i * 5 - r(5) * 40} 125 ${12 + i * 9 + r(6) * 15}`} />)}</>;
  if (subject === "network") return <>{Array.from({ length: 5 }, (_, i) => { const x = 8 + i * 24, y = 26 + r(i) * 38; return <g key={i} strokeOpacity={0.35 + i * 0.12}><rect x={x} y={y} width="15" height="15" rx="2.5" fill="currentColor" fillOpacity={0.08 + r(i + 9) * 0.25} />{i < 4 && <path d={`M${x + 15} ${y + 7.5}L${x + 24} ${33.5 + r(i + 1) * 38}`} />}</g>; })}</>;
  if (subject === "markets") return <>{Array.from({ length: 11 }, (_, i) => { const h = 14 + r(i) * 52; return <rect key={i} x={6 + i * 10} y={86 - h} width="5.5" height={h} rx="1.5" stroke="none" fill="currentColor" fillOpacity={0.2 + r(i + 20) * 0.6} />; })}<path strokeOpacity=".35" d="M4 88H116" /></>;
  if (subject === "risk") return <>{[12, 22, 33, 45, 58].map((s, i) => <circle key={s} cx={72 + r(1) * 20} cy={34 + r(2) * 16} r={s} strokeOpacity={0.75 - i * 0.13} strokeDasharray={i % 2 ? `${8 + r(i) * 40} ${5 + r(i + 4) * 14}` : undefined} />)}</>;
  const p = Array.from({ length: 10 }, (_, i) => [8 + (i % 4) * 33 + r(i) * 14, 14 + Math.floor(i / 4) * 27 + r(i + 30) * 16] as const);
  return <>{p.flatMap(([x, y], i) => p.slice(i + 1).filter(([a, b]) => Math.hypot(a - x, b - y) < 40).map(([a, b], j) => <path key={`${i}-${j}`} strokeOpacity=".3" d={`M${x} ${y}L${a} ${b}`} />))}{p.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.8 + r(i + 50) * 2.4} stroke="none" fill="currentColor" fillOpacity=".85" />)}</>;
}

/** The cover's picture alone. */
export function CoverArt({ r, wide = false }: { r: Cover; wide?: boolean }) {
  const { subject, seed, accent } = coverOf(r);
  return <span aria-hidden="true" className="absolute inset-0 block overflow-hidden" style={{ color: accent, background: `radial-gradient(120% 75% at 85% 0%, color-mix(in srgb, ${accent} 34%, transparent), transparent 70%), linear-gradient(170deg, #14233f, #0a1426 62%)` }}>
    <svg viewBox="0 0 120 100" preserveAspectRatio="xMidYMin slice" className={wide ? "absolute right-0 top-0 h-full w-full md:w-3/5" : "absolute inset-x-0 top-0 h-3/4 w-full"} style={{ maskImage: wide ? "linear-gradient(#000 20%, transparent 88%)" : "linear-gradient(#000 38%, transparent 82%)" }} fill="none" stroke="currentColor" strokeWidth="1"><Pattern subject={subject} seed={seed} /></svg>
  </span>;
}
