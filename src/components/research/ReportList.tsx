import { ArrowRight, Lock } from "lucide-react";
import { format } from "date-fns";
import { byTheme, type LibraryReport } from "../../../supabase/functions/_shared/reportLibrary";
import { lookOf, ThemeCover } from "./ThemeCover";

type Row = LibraryReport & { page_count?: number | null };

function Conviction({ score, colour }: { score: number; colour: string }) {
  return (
    <span className="inline-flex items-center gap-1.5" aria-label={`Conviction ${score.toFixed(1)} out of 5`}>
      <span aria-hidden className="relative h-1.5 w-12 overflow-hidden rounded-full bg-slate-200"><span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(score / 5) * 100}%`, background: colour }} /></span>
      <span aria-hidden className="font-medium text-slate-700">{score.toFixed(1)} / 5 conviction</span>
    </span>
  );
}

/** Research reports under their themes. Each theme has its own colour, and each report a small cover. */
export function ReportList<T extends Row>({ reports, asset, locked, onOpen }: { reports: T[]; asset: "stock" | "crypto"; locked: boolean; onOpen: (r: T) => void }) {
  return (
    <div className="space-y-6">
      {byTheme(reports, asset).map(({ theme, reports: rows }) => {
        const look = lookOf(theme), Icon = look.icon;
        return (
          <section key={theme} aria-label={theme} className="overflow-hidden rounded-2xl md:grid md:grid-cols-[13rem_1fr]" style={{ background: look.tint }}>
            <div className="relative flex items-center gap-3 overflow-hidden px-5 py-4 text-white md:flex-col md:items-start md:justify-between md:py-5" style={{ background: `linear-gradient(160deg, ${look.from}, ${look.to})` }}>
              <Icon aria-hidden className="pointer-events-none absolute -bottom-7 -right-7 hidden h-32 w-32 opacity-[0.13] md:block" strokeWidth={1.25} />
              <Icon aria-hidden className="h-6 w-6 shrink-0 md:h-8 md:w-8" strokeWidth={1.75} />
              <div className="relative flex flex-1 items-baseline justify-between gap-3 md:block md:flex-none">
                <h2 className="text-lg font-semibold leading-tight">{theme}</h2>
                <p className="whitespace-nowrap text-sm text-white/85 md:mt-1">{rows.length} {rows.length === 1 ? "report" : "reports"}</p>
              </div>
            </div>
            <ul className="grid gap-3 p-3 sm:p-4 xl:grid-cols-2">
              {rows.map((r) => (
                <li key={r.id} className={rows.length % 2 ? "xl:last:col-span-2" : undefined}>
                  <button type="button" onClick={() => onOpen(r)} aria-label={locked ? `Preview ${r.title} (subscribers only)` : `Read ${r.title}`} style={{ ["--tw-ring-color" as string]: look.from }}
                    className="group flex h-full w-full items-center gap-4 rounded-xl bg-white p-3 text-left shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2">
                    <ThemeCover title={r.title} theme={theme} label={r.ticker} className="h-[5.25rem] w-16 transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transform-none" />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-3 text-[15px] font-semibold leading-snug text-slate-900 sm:line-clamp-2">{r.title}</span>
                      <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        {typeof r.ai_score === "number" && <Conviction score={r.ai_score} colour={look.from} />}
                        <span>{format(new Date(r.report_date ?? r.promoted_at ?? r.created_at), "d MMM yyyy")}</span>
                        {r.page_count ? <span>{r.page_count} pages</span> : null}
                      </span>
                    </span>
                    <span aria-hidden className="shrink-0" style={{ color: look.from }}>{locked ? <Lock className="h-4 w-4" /> : <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none" />}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
