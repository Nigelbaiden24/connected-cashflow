import { Atom, Banknote, Bitcoin, Bot, Building2, Car, CircuitBoard, Cloud, Coins, Cpu, Dna, Droplets, Factory, FlaskConical, Flame, Fuel, Gem, Globe, HandCoins, HeartPulse, Landmark, Layers, Microscope, Mountain, Network, Pickaxe, Pill, Plane, Printer, Rocket, Satellite, Server, Shield, Ship, ShoppingBag, Sun, Truck, Wheat, Wind, Zap, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Two colours for a theme's panels and covers, and a pale tint for the space around its reports. */
export interface Look { from: string; to: string; tint: string; icon: LucideIcon }
const LOOKS: Record<string, Look> = {
  "Healthcare and biotech": { from: "#be185d", to: "#6d1247", tint: "#fdf2f7", icon: HeartPulse },
  "Energy and resources": { from: "#b45309", to: "#6b2c0a", tint: "#fff8eb", icon: Zap },
  "Technology and AI": { from: "#4338ca", to: "#1e1b5e", tint: "#f2f3ff", icon: Cpu },
  "Industry and defence": { from: "#0369a1", to: "#0b344f", tint: "#eff8fe", icon: Factory },
  "Food, water and land": { from: "#15803d", to: "#0c4023", tint: "#effaf2", icon: Wheat },
  "Finance and consumer": { from: "#7e22ce", to: "#43126e", tint: "#f9f3ff", icon: Landmark },
  "AI and infrastructure": { from: "#0e7490", to: "#0a3a49", tint: "#edfafc", icon: Server },
  "Networks and scaling": { from: "#c2410c", to: "#66210a", tint: "#fff5ee", icon: Network },
  "DeFi and real-world assets": { from: "#047857", to: "#053f31", tint: "#eefbf5", icon: HandCoins },
};
const OTHER: Look = { from: "#334155", to: "#0f172a", tint: "#f3f5f8", icon: Globe };
export const lookOf = (theme: string): Look => LOOKS[theme] ?? OTHER;

// The first match wins, so the particular comes before the general.
const SUBJECTS: [RegExp, LucideIcon][] = [
  [/bitcoin|\bbtc\b/i, Bitcoin], [/derivativ|layer.?[23]|\bl[23]\b|rollup|modular landscape/i, Layers], [/staking|ethereum/i, Gem], [/\brwas?\b|real.?world asset|tokeni[sz]/i, Building2], [/lending|credit|loan/i, HandCoins], [/gpu|render|data cent/i, Server], [/ai agent|robot/i, Bot],
  [/shipping|vessel|maritime|\bports?\b/i, Ship], [/geothermal/i, Flame], [/photonic|quantum/i, Atom], [/semiconductor|\beuv\b|\bchips?\b|lithograph/i, Cpu], [/actuator|sensor|circuit|lidar/i, CircuitBoard],
  [/3d print|additive|\bAM$|velo3d/i, Printer], [/oncolog|alpha therap|radiopharm/i, Microscope], [/gene|crispr|\bdna\b|biotech/i, Dna], [/drug|pharma|pill/i, Pill], [/diagnos|\bfda\b|healthcare|medic/i, HeartPulse], [/chemic|hydrogen|helium/i, FlaskConical],
  [/rare.?earth|lithium|copper|graphite|uranium|ndpr/i, Mountain], [/min(?:ing|ers?)\b|mangan|gold|silver|metal/i, Pickaxe], [/grain|wheat|\bagri|farm|food|crop/i, Wheat], [/water/i, Droplets], [/\boil\b|\bgas\b|\bfuels?\b/i, Fuel], [/solar/i, Sun], [/\bwind\b/i, Wind],
  [/satellite/i, Satellite], [/space|rocket/i, Rocket], [/aerospace|aviation|drone|airline/i, Plane], [/defen[cs]e|cyber|secur/i, Shield], [/automotive|\bevs?\b|vehicle/i, Car], [/logistic|supply chain|freight/i, Truck], [/cloud|software|saas/i, Cloud],
  [/bank|fintech|payment|insur/i, Banknote], [/retail|consumer|luxury/i, ShoppingBag], [/property|real estate|reit/i, Building2], [/defi|yield|liquidity/i, Coins],
];
export const subjectIcon = (title: string, fallback: LucideIcon) => SUBJECTS.find(([re]) => re.test(title))?.[1] ?? fallback;

/** A small drawn cover for a report: its theme's colours and a picture of its own subject. */
export function ThemeCover({ title, theme, label, className }: { title: string; theme: string; label?: string | null; className?: string }) {
  const look = lookOf(theme), Icon = subjectIcon(title, look.icon), name = (label ?? "").split(",")[0]!.trim().slice(0, 7);
  return (
    <span aria-hidden className={cn("relative flex shrink-0 flex-col overflow-hidden rounded-md rounded-l-sm text-white shadow-[0_6px_14px_-6px_rgba(15,23,42,0.55)]", className)} style={{ background: `linear-gradient(155deg, ${look.from}, ${look.to})` }}>
      <span className="absolute inset-y-0 left-0 w-1 bg-black/25" />
      <svg viewBox="0 0 64 84" preserveAspectRatio="none" className="absolute inset-0 h-full w-full"><circle cx="56" cy="14" r="30" fill="#fff" opacity=".09" /><circle cx="56" cy="14" r="18" fill="#fff" opacity=".09" /></svg>
      <span className="relative flex flex-1 items-center justify-center pl-1"><Icon className="h-[42%] w-[42%]" strokeWidth={1.6} /></span>
      <span className="relative mb-1.5 ml-2.5 mr-1.5 border-t border-white/35 pt-1 text-[10px] font-semibold leading-none">{name || "Report"}</span>
    </span>
  );
}
