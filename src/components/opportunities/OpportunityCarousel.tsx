import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Lock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { categoryLook, categoryPicture } from "@/lib/opportunityCategories";
import { OpportunityPrice, money, type PricedOpportunity } from "@/components/opportunities/OpportunityPrice";
import "./opportunity-carousel.css";

export interface CarouselOpportunity extends PricedOpportunity {
  id: string; title: string; short_description: string | null; category: string | null; sub_category: string | null; location: string | null; country: string | null;
  thumbnail_url: string | null; overall_conviction_score: number | null; expected_irr: number | null; minimum_investment: number | null; deal_stage: string | null; featured?: boolean | null;
}
interface Props<T> {
  items: T[]; label: string; actionLabel: string; onOpen: (item: T) => void;
  /** Visitors who haven't signed in see blurred pictures, as they do in the grid. */
  locked?: boolean;
}

/** Cards drawn on each side of the front one. The furthest is invisible, so cards glide in and out. */
const REACH = 3;
const place = (o: { location: string | null; country: string | null }) => [...new Set([o.location, o.country].filter(Boolean).join(", ").split(/\s*,\s*/).filter(Boolean))].join(", ");

function Picture({ item, locked }: { item: CarouselOpportunity; locked?: boolean }) {
  const spare = categoryPicture(item.category);
  const [src, setSrc] = useState(item.thumbnail_url || spare);
  return <img src={src} alt="" draggable={false} loading="lazy" decoding="async" onError={() => src !== spare && setSrc(spare)} className={cn("h-full w-full object-cover", locked && "scale-110 blur-md")} />;
}

/** One opportunity at the front with its details, the next ones waiting either side, like choosing a team in a football game.
    Moves with the arrows, the arrow keys, a swipe, or a click on a waiting card. */
export function OpportunityCarousel<T extends CarouselOpportunity>({ items, label, actionLabel, onOpen, locked }: Props<T>) {
  const [at, setAt] = useState(0);
  const from = useRef<number | null>(null);
  const swiped = useRef(false);
  const n = items.length, index = Math.min(at, n - 1), front = items[index];
  if (!front) return null;
  const { hue } = categoryLook(front.category);
  const move = (by: number) => setAt((index + by + n) % n);
  /** How far a card is from the front, going the shorter way round. */
  const distance = (i: number) => { const d = (i - index + n) % n; return d > n / 2 ? d - n : d; };
  const score = front.overall_conviction_score;
  const facts = [
    front.sub_category && front.sub_category !== "General" && ["Type", front.sub_category],
    front.minimum_investment != null && ["Minimum", money(front.minimum_investment, front.price_currency ?? "GBP")],
    front.expected_irr != null && ["Expected IRR", `${front.expected_irr.toFixed(1)}%`],
    front.deal_stage && ["Stage", front.deal_stage],
  ].filter(Boolean) as [string, string][];
  const arrow = "absolute top-[8.5rem] z-40 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-slate-950/80 text-white transition-[background-color,color,transform] hover:bg-white hover:text-slate-950 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white md:top-44 md:h-14 md:w-14";

  return (
    <div role="group" aria-roledescription="carousel" aria-label={`${label}, one at a time`} className="relative overflow-hidden rounded-b-3xl pb-6 text-white"
      style={{ background: `radial-gradient(60% 60% at 50% 30%, hsl(${hue} 70% 32% / 0.75), transparent 75%), linear-gradient(180deg, #020617, hsl(${hue} 45% 10%))` }}
      onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); move(e.key === "ArrowLeft" ? -1 : 1); } }}>
      <div className="relative h-[17rem] touch-pan-y select-none [perspective:1100px] md:h-[22rem]"
        onPointerDown={(e) => { from.current = e.clientX; swiped.current = false; }}
        onPointerUp={(e) => {
          const moved = from.current === null ? 0 : e.clientX - from.current; from.current = null;
          if (n > 1 && Math.abs(moved) > 40) { swiped.current = true; move(moved > 0 ? -1 : 1); }
        }}
        onPointerCancel={() => { from.current = null; }}>
        {items.map((item, i) => {
          const d = distance(i), far = Math.abs(d);
          if (far > REACH) return null;
          return (
            <button key={item.id} type="button" tabIndex={-1} aria-hidden={d !== 0} aria-label={d === 0 ? `${actionLabel}: ${item.title}` : undefined}
              onClick={() => { if (swiped.current) { swiped.current = false; return; } if (d === 0) onOpen(item); else setAt(i); }}
              className={cn("oc-card absolute left-1/2 top-5 block h-[14.5rem] w-[13.5rem] overflow-hidden rounded-2xl border bg-slate-800 md:h-[19.5rem] md:w-[23rem]", d === 0 ? "border-white/70" : "border-white/15", far === REACH && "pointer-events-none")}
              style={{ ["--d" as string]: d, ["--far" as string]: far, ["--turn" as string]: `${Math.sign(d) * -32}deg`, zIndex: 30 - far, opacity: far === REACH ? 0 : 1 }}>
              <Picture item={item} locked={locked} />
              {/* Waiting cards are dimmed, which keeps the eye on the one in front. */}
              <span aria-hidden className="absolute inset-0 bg-slate-950 transition-opacity duration-500" style={{ opacity: far * 0.28 }} />
              {d === 0 && item.featured && <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-950">Featured</span>}
              {d === 0 && locked && <span className="absolute left-1/2 top-1/2 inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-950/85 px-3 py-1.5 text-xs font-medium"><Lock className="h-3.5 w-3.5" /> Sign in to view</span>}
            </button>
          );
        })}
      </div>
      {n > 1 && (
        <>
          <button type="button" aria-label="Previous opportunity" onClick={() => move(-1)} className={cn(arrow, "left-3 md:left-6")}><ChevronLeft className="h-7 w-7" /></button>
          <button type="button" aria-label="Next opportunity" onClick={() => move(1)} className={cn(arrow, "right-3 md:right-6")}><ChevronRight className="h-7 w-7" /></button>
        </>
      )}

      <div aria-live="polite" className="relative z-30 mx-auto -mt-8 w-[calc(100%-2rem)] max-w-2xl">
        <div key={front.id} className="oc-details rounded-2xl border bg-card p-4 text-card-foreground shadow-2xl md:p-5" style={{ borderTop: `3px solid hsl(${hue} 80% 55%)` }}>
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
            <div className="min-w-0 flex-1 basis-60">
              <h3 className="line-clamp-2 text-lg font-bold leading-snug md:text-xl">{front.title}</h3>
              {place(front) && <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="line-clamp-1">{place(front)}</span></p>}
            </div>
            <OpportunityPrice opportunity={front} />
          </div>
          {front.short_description && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted-foreground md:line-clamp-2">{front.short_description}</p>}
          {facts.length > 0 && (
            <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {facts.map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
            </dl>
          )}
          {score != null && (
            <div className="mt-3">
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Conviction</span><span className="font-semibold">{score.toFixed(1)} out of 5</span></div>
              <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"><div className="oc-bar h-full rounded-full" style={{ width: `${Math.min(100, (score / 5) * 100)}%`, background: `hsl(${hue} 75% 50%)` }} /></div>
            </div>
          )}
          <div className="mt-4 flex items-center justify-between gap-4">
            <span className="text-sm tabular-nums text-muted-foreground">{index + 1} of {n}</span>
            <Button onClick={() => onOpen(front)}>{locked && <Lock className="mr-2 h-4 w-4" />}{actionLabel}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
