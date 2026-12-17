import { useCallback, useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Loader2, Play } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { OpportunityPricingPanel } from "@/components/admin/OpportunityPricingPanel";
import { SavedScrapes } from "@/components/admin/SavedScrapes";
import { SourcingSites } from "@/components/admin/SourcingSites";
import { loadEngine, setAuto, setSchedule, startRun } from "@/lib/agentDesk";
import { cn } from "@/lib/utils";

const EVERY: [number, string][] = [[30, "Every 30 minutes"], [60, "Every hour"], [180, "Every 3 hours"], [360, "Every 6 hours"], [720, "Every 12 hours"], [1440, "Every day"], [4320, "Every 3 days"], [10080, "Every week"]];
const VIEWS = [["sites", "Websites"], ["schedule", "Schedule and runs"], ["prices", "Price sources"], ["saved", "Past results"]] as const;
const ago = (d: string) => formatDistanceToNow(new Date(d), { addSuffix: true });
const NAMES: Record<string, string> = { "opportunity-research": "Deal finder" };
const nameOf = (s: string) => NAMES[s] ?? (s.charAt(0).toUpperCase() + s.slice(1)).replace(/[-_]/g, " ");
const OUTCOME: Record<string, string> = { success: "Finished", partial: "Finished with gaps", failed: "Failed", running: "Running" };

/** Where the agent's bulk search looks, when it runs, and what it has brought back. */
export function SourcingEngine({ onChanged }: { onChanged: () => void }) {
  const [view, setView] = useState<(typeof VIEWS)[number][0]>("sites"), [data, setData] = useState<Awaited<ReturnType<typeof loadEngine>> | null>(null), [failed, setFailed] = useState(false), [busy, setBusy] = useState("");
  const load = useCallback(async () => { try { setData(await loadEngine()); setFailed(false); } catch { setFailed(true); } }, []);
  useEffect(() => { void load(); }, [load]);
  const running = data?.runs.some((r) => r.status === "running" && Date.now() - Date.parse(r.started_at) < 15 * 60_000);
  useEffect(() => { if (!running) return; const t = setInterval(() => { void load(); onChanged(); }, 8000); return () => clearInterval(t); }, [running, load, onChanged]);
  const act = async (key: string, f: () => Promise<unknown>, said: string) => {
    setBusy(key);
    try { await f(); toast.success(said); } catch (e) { toast.error((e as Error).message); } finally { setBusy(""); void load(); }
  };
  const run = (source?: string) => act(source ?? "all", async () => { if (!(await startRun(source))) throw new Error("Nothing started. Switch a source on first."); setTimeout(load, 3000); }, "Started. Finds appear under Deals in a few minutes.");
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="cal-seg max-w-full overflow-x-auto" role="group" aria-label="Show">{VIEWS.map(([k, l]) => <button key={k} type="button" aria-pressed={view === k} className={cn("whitespace-nowrap", view === k && "is-on")} onClick={() => setView(k)}>{l}</button>)}</div>
        {data && <label className="ml-auto flex items-center gap-2.5 text-sm"><Switch checked={data.auto} disabled={busy === "auto"} onCheckedChange={(v) => act("auto", () => setAuto(v), v ? "Scheduled scans are on." : "Scheduled scans are off.")} />{data.auto ? "Scheduled scans are on" : "Scheduled scans are off"}</label>}
      </div>
      {view === "sites" && <SourcingSites />}
      {view === "prices" && <OpportunityPricingPanel />}
      {view === "saved" && <SavedScrapes />}
      {view === "schedule" && (failed ? <p className="ag-card p-4 text-sm">The schedule couldn't be loaded. <button type="button" className="font-medium text-[var(--glow)] underline" onClick={load}>Try again</button></p> : !data ? <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin" aria-label="Loading" /> : (
        <div className="grid gap-5 xl:grid-cols-2">
          <section className="min-w-0"><div className="mb-2 flex flex-wrap items-center gap-3"><h3 className="font-semibold">Schedule</h3><button type="button" className="cal-pill ml-auto" disabled={!!busy} onClick={() => run()}><Play className="h-3.5 w-3.5" />Run all that are on</button></div>
            {!data.auto && <p className="mb-3 text-sm text-muted-foreground">Scheduled scans are off, so these only run when you press Run or ask the agent.</p>}
            <ul className="space-y-2.5">{data.schedules.map((s) => (
              <li key={s.source} className="ag-card space-y-2 p-3.5">
                <div className="flex flex-wrap items-center gap-3"><Switch checked={s.enabled} disabled={busy === s.source} aria-label={`${nameOf(s.source)} on`} onCheckedChange={(enabled) => act(s.source, () => setSchedule(s.source, { enabled }), `${nameOf(s.source)} is ${enabled ? "on" : "off"}.`)} />
                  <span className="min-w-[7rem] flex-1 truncate text-sm font-semibold">{nameOf(s.source)}</span>
                  <select className="ag-field" aria-label={`How often ${nameOf(s.source)} runs`} value={s.cadence_minutes} onChange={(e) => act(s.source, () => setSchedule(s.source, { cadence_minutes: Number(e.target.value) }), "Schedule saved.")}>{!EVERY.some(([v]) => v === s.cadence_minutes) && <option value={s.cadence_minutes}>Every {s.cadence_minutes} minutes</option>}{EVERY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                  <button type="button" className="cal-pill" disabled={!!busy} onClick={() => run(s.source)}>{busy === s.source ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}Run</button></div>
                <p className="text-xs text-muted-foreground">{s.last_run_at ? `Last ran ${ago(s.last_run_at)}` : "Never run"}{s.last_status ? `: ${(OUTCOME[s.last_status] ?? s.last_status).toLowerCase()}` : ""}{data.auto && s.enabled ? `. Next run ${ago(s.next_run_at)}` : ""}</p>
                {s.last_error && <p className="line-clamp-2 text-xs text-[hsl(var(--bad))]">{s.consecutive_failures > 1 ? `Failed ${s.consecutive_failures} times in a row: ` : ""}{s.last_error}</p>}
              </li>))}</ul></section>
          <section className="min-w-0"><h3 className="mb-2 flex h-8 items-center font-semibold">Recent runs</h3>
            {!data.runs.length ? <p className="text-sm text-muted-foreground">No runs yet.</p> : <ul className="ag-card divide-y divide-[var(--tile-line)]">{data.runs.map((r) => <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3.5 py-2.5 text-sm"><span className="min-w-0 flex-1 truncate font-medium">{nameOf(r.source)}</span><span className={cn("text-xs", r.status === "failed" ? "text-[hsl(var(--bad))]" : "text-muted-foreground")}>{OUTCOME[r.status] ?? r.status}</span><span className="text-xs tabular-nums text-muted-foreground">{r.records_fetched ?? 0} read, {r.records_new ?? r.records_staged ?? 0} new</span><span className="text-right text-xs sm:w-28 text-muted-foreground">{ago(r.started_at)}</span></li>)}</ul>}</section>
        </div>))}
    </div>
  );
}
