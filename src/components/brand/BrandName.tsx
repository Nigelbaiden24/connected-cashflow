import { cn } from "@/lib/utils";
import { PARENT_BRAND } from "@/lib/brand";

/** The platform's name as shown beside the logo: "FlowPulse" with "by Stanford Berkswell" under it (2026-12-16). */
export function BrandName({ product, className, bylineClassName }: { product?: string; className?: string; bylineClassName?: string }) {
  return (
    <span className="inline-flex flex-col items-start text-left leading-tight">
      <span className={cn("whitespace-nowrap", className)}>FlowPulse{product ? ` ${product}` : ""}</span>{" "}
      <span className={cn("whitespace-nowrap text-[11px] font-medium tracking-normal opacity-75", bylineClassName)}>by {PARENT_BRAND}</span>
    </span>
  );
}
