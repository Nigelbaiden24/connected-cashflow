import { useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { change, money } from "@/alerts/data";
import type { TickerCoin } from "./ticker";

export const UP = "#34d399", DOWN = "#fb7185", FLAT = "#94a3b8";
export const tone = (n: number) => (Math.abs(n) < 0.05 ? FLAT : n > 0 ? UP : DOWN);

/** Arrow, sign and colour together, so colour is never the only clue. */
export const Pill = ({ value }: { value: number }) => (
  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-sm font-semibold tabular-nums" style={{ color: tone(value), background: `${tone(value)}1f` }}>
    <span aria-hidden="true" className="text-[0.65em]">{Math.abs(value) < 0.05 ? "■" : value > 0 ? "▲" : "▼"}</span>{change(value)}
  </span>
);

const HUES = [32, 228, 46, 200, 268, 354, 168, 44, 22, 14, 190, 300, 140, 250];
/** A coloured badge with the coin's letters. We don't use the coins' own logos, which belong to other people. */
export const CoinBadge = ({ symbol, size = 40 }: { symbol: string; size?: number }) => {
  const hue = HUES[[...symbol].reduce((n, c) => n + c.charCodeAt(0), 0) % HUES.length];
  return <span aria-hidden="true" className="display flex shrink-0 items-center justify-center rounded-full font-bold text-white" style={{ width: size, height: size, fontSize: size * (symbol.length > 3 ? 0.26 : 0.32), background: `linear-gradient(140deg, hsl(${hue} 78% 50%), hsl(${hue + 24} 74% 28%))`, boxShadow: "inset 0 1px 0 rgb(255 255 255 / .35)" }}>{symbol.slice(0, 4)}</span>;
};

const path = (p: number[], w: number, h: number, pad = 3) => {
  const low = Math.min(...p), range = Math.max(...p) - low || 1;
  return p.map((v, i) => `${i ? "L" : "M"}${((i / (p.length - 1)) * w).toFixed(1)} ${(h - pad - ((v - low) / range) * (h - pad * 2)).toFixed(1)}`).join("");
};
export function Spark({ points, width = 120, height = 44, className = "" }: { points?: number[]; width?: number; height?: number; className?: string }) {
  const id = useId();
  if (!points || points.length < 2) return null;
  const d = path(points, width, height), c = tone(((points[points.length - 1] - points[0]) / points[0]) * 100);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true" className={className}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} stopOpacity=".35" /><stop offset="1" stopColor={c} stopOpacity="0" /></linearGradient></defs>
      <path d={`${d}L${width} ${height}L0 ${height}Z`} fill={`url(#${id})`} /><path d={d} pathLength={1} className="fp-draw" fill="none" stroke={c} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** A week's prices. Slide a finger along it, or use the arrow keys, to read any point. */
export function WeekChart({ points }: { points: number[] }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState<number | null>(null), n = points.length - 1, i = at ?? n;
  const from = ((points[i] - points[0]) / points[0]) * 100, low = Math.min(...points), range = Math.max(...points) - low || 1, y = 100 - 3 - ((points[i] - low) / range) * 94;
  const move = (x: number) => { const r = box.current!.getBoundingClientRect(); setAt(Math.round(Math.max(0, Math.min(1, (x - r.left) / r.width)) * n)); };
  const ago = Math.round(((n - i) / n) * 7 * 24);
  const when = ago < 1 ? "Latest" : ago < 36 ? `${ago} hours ago` : `${Math.round(ago / 24)} days ago`;
  return (
    <div>
      <p className="flex items-baseline justify-between text-sm" aria-live="off"><span className="text-muted-foreground">{when}</span><span className="tabular-nums"><strong>{money(points[i], "$")}</strong> <span style={{ color: tone(from) }}>{change(from)}</span></span></p>
      <div ref={box} role="slider" tabIndex={0} aria-label="Price over the last seven days" aria-valuemin={0} aria-valuemax={n} aria-valuenow={i} aria-valuetext={`${when}, ${money(points[i], "$")}`}
        className="relative mt-3 h-48 touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onPointerDown={(e) => move(e.clientX)} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) move(e.clientX); }} onPointerLeave={() => setAt(null)} onPointerCancel={() => setAt(null)}
        onKeyDown={(e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); setAt(Math.max(0, Math.min(n, i + d))); } }} onBlur={() => setAt(null)}>
        <Spark points={points} width={400} height={192} className="h-full w-full" />
        <span aria-hidden="true" className="absolute inset-y-0 w-px bg-white/25" style={{ left: `${(i / n) * 100}%`, opacity: at === null ? 0 : 1 }} />
        <span aria-hidden="true" className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-primary" style={{ left: `${(i / n) * 100}%`, top: `${y}%` }} />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">Seven days, in US dollars.</p>
    </div>
  );
}

/** Where today's price sits between the week's low and high. */
export const RangeBar = ({ place, low, high }: { place: number; low: number; high: number }) => (
  <div><div className="relative h-2 rounded-full" style={{ background: `linear-gradient(90deg, ${DOWN}88, #64748b88, ${UP}88)` }}><span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0b1730] bg-white" style={{ left: `${Math.max(2, Math.min(98, place))}%` }} /></div>
    <div className="mt-2 flex justify-between text-xs tabular-nums text-muted-foreground"><span>Low {money(low, "$")}</span><span>High {money(high, "$")}</span></div></div>
);

/** FlowPulse's heartbeat. The taller the beat, the more prices have moved in the last day. */
export function PulseLine({ size }: { size: number }) {
  const d = useMemo(() => {
    const k = Math.min(1, 0.25 + size / 8), beat = [[0, 0], [70, 0], [82, -8], [94, 0], [112, 0], [120, 9], [130, -46], [141, 26], [150, 0], [172, 0], [186, -12], [200, 0], [250, 0]];
    return Array.from({ length: 8 }, (_, n) => beat.map(([x, y], i) => `${n || i ? "L" : "M"}${n * 250 + x} ${50 + y * k}`).join("")).join("");
  }, [size]);
  return (
    <div aria-hidden="true" className="h-20 overflow-hidden" style={{ maskImage: "linear-gradient(90deg, transparent, #000 25%, #000 75%, transparent)", WebkitMaskImage: "linear-gradient(90deg, transparent, #000 25%, #000 75%, transparent)" }}>
      <svg viewBox="0 0 2000 90" className="fp-pulse h-20 w-[2000px] max-w-none" fill="none"><path d={d} stroke="#38bdf8" strokeOpacity=".25" strokeWidth="8" strokeLinejoin="round" /><path d={d} stroke="#7dd3fc" strokeWidth="2.5" strokeLinejoin="round" /></svg>
    </div>
  );
}

/** Every coin at once: the bigger the tile, the bigger the coin. Sizes are softened, or bitcoin would leave no room for the rest. */
export function MarketMap({ coins }: { coins: TickerCoin[] }) {
  const sized = [...coins].sort((a, b) => (b.market_cap ?? 0) - (a.market_cap ?? 0)).slice(0, 12);
  if (sized.length < 6 || sized.some((c) => !c.market_cap)) return null;
  const rows = [sized.slice(0, 2), sized.slice(2, 5), sized.slice(5, 8), sized.slice(8, 12)].filter((r) => r.length);
  const weight = (c: TickerCoin) => Math.pow(c.market_cap!, 0.32);
  return (
    <div className="space-y-1.5">{rows.map((r, i) => (
      <div key={i} className="flex gap-1.5">{r.map((c) => (
        <Link key={c.id} to={`/market/${c.id}`} aria-label={`${c.name}, ${change(c.change_24h)} in 24 hours`} className="fp-press flex min-w-0 flex-col justify-between overflow-hidden rounded-xl p-2.5 text-white"
          style={{ flex: `${weight(c)} 1 0`, height: [104, 84, 72, 64][i], background: `linear-gradient(150deg, ${tone(c.change_24h)}${["2e", "55", "80"][Math.min(2, Math.floor(Math.abs(c.change_24h) / 2))]}, rgb(13 25 48 / .85))`, boxShadow: `inset 0 0 0 1px ${tone(c.change_24h)}55` }}>
          <span className="display truncate font-bold" style={{ fontSize: i ? 14 : 20 }}>{c.symbol}</span><span className="text-xs font-medium tabular-nums sm:text-sm">{change(c.change_24h)}</span>
        </Link>))}</div>))}</div>
  );
}
