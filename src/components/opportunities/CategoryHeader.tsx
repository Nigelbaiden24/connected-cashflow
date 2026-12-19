import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { categoryLook } from "@/lib/opportunityCategories";

interface Props {
  id: string; category: string; label: string; count: number;
  /** Joined to the carousel below it. */
  attached?: boolean;
  onViewAll?: () => void;
}

/** A category's banner: its picture fading into a dark band, with its own icon and accent colour. */
export function CategoryHeader({ id, category, label, count, attached, onViewAll }: Props) {
  const { icon: Icon, hue, picture } = categoryLook(category);
  return (
    <div className={cn("relative isolate flex min-h-24 items-center gap-3 overflow-hidden bg-slate-950 px-4 py-4 text-white sm:gap-4 sm:px-6 md:min-h-28", attached ? "rounded-t-3xl" : "rounded-3xl")}>
      {picture && <img src={picture} alt="" loading="lazy" decoding="async" className="absolute inset-y-0 right-0 -z-10 h-full w-full object-cover opacity-80 sm:w-2/3" />}
      <div aria-hidden className="absolute inset-0 -z-10" style={{ background: `linear-gradient(90deg, #020617 0%, #020617 34%, hsl(${hue} 60% 12% / 0.82) 62%, hsl(${hue} 60% 14% / 0.35) 100%)` }} />
      <div aria-hidden className="absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(90deg, hsl(${hue} 85% 60%), transparent 75%)` }} />
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white md:h-14 md:w-14" style={{ background: `linear-gradient(135deg, hsl(${hue} 75% 52%), hsl(${hue + 24} 70% 34%))` }}>
        <Icon className="h-5 w-5 md:h-7 md:w-7" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id={id} className="text-xl font-bold leading-tight tracking-tight sm:text-2xl md:text-3xl">{label}</h2>
        <p className="mt-0.5 text-sm text-slate-300">{count} {count === 1 ? "opportunity" : "opportunities"}</p>
      </div>
      {onViewAll && (
        <button type="button" onClick={onViewAll} aria-label={`View all ${count} in ${label}`}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/30 bg-slate-950/70 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-white hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
          View all <ArrowRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
