import { ChevronRight, Lock } from "lucide-react";
import { format } from "date-fns";
import { byTheme, type LibraryReport } from "../../../supabase/functions/_shared/reportLibrary";

type Row = LibraryReport & { page_count?: number | null };

/** Research reports as short rows under their themes. */
export function ReportList<T extends Row>({ reports, asset, locked, onOpen }: { reports: T[]; asset: "stock" | "crypto"; locked: boolean; onOpen: (r: T) => void }) {
  return (
    <div className="gap-x-5 lg:columns-2">
      {byTheme(reports, asset).map(({ theme, reports: rows }) => (
        <section key={theme} aria-label={theme} className="mb-5 break-inside-avoid overflow-hidden rounded-xl border border-slate-200 bg-white">
          <h2 className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800">
            {theme} <span className="font-normal text-slate-500">{rows.length}</span>
          </h2>
          <ul className="divide-y divide-slate-100">
            {rows.map((r) => {
              const facts = [
                format(new Date(r.report_date ?? r.promoted_at ?? r.created_at), "d MMM yyyy"),
                r.page_count ? `${r.page_count} pages` : "",
                typeof r.ai_score === "number" ? `Conviction ${r.ai_score.toFixed(1)} out of 5` : "",
              ].filter(Boolean);
              return (
                <li key={r.id}>
                  <button type="button" onClick={() => onOpen(r)} aria-label={locked ? `Preview ${r.title} (subscribers only)` : `Read ${r.title}`}
                    className="group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-amber-50/60 focus-visible:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400">
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-sm font-medium leading-snug text-slate-900">{r.title}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                        {r.ticker && <span className="max-w-[9rem] truncate rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">{r.ticker}</span>}
                        {facts.map((f) => <span key={f}>{f}</span>)}
                      </span>
                    </span>
                    {locked ? <Lock className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-amber-600" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-amber-600" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
