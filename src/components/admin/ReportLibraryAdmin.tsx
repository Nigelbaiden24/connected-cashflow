import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { parseRules, RULES_KEY, selectLibrary, themeOf, type LibraryReport, type LibraryRules } from "../../../supabase/functions/_shared/reportLibrary";

const NUMBERS: [keyof LibraryRules & ("stock" | "crypto" | "min_score" | "max_age_days" | "new_per_month"), string, number, number, number][] = [
  ["stock", "Stock reports on show", 1, 60, 1], ["crypto", "Crypto reports on show", 1, 60, 1], ["min_score", "Lowest conviction score", 0, 5, 0.1],
  ["max_age_days", "Oldest report, in days", 30, 3650, 1], ["new_per_month", "New reports a month, for each of stocks and crypto", 0, 60, 1],
];

/** How many research reports investors see, and which ones. Reports left out are kept, not deleted. */
export function ReportLibraryAdmin() {
  const [reports, setReports] = useState<LibraryReport[] | null>(null);
  const [saved, setSaved] = useState<LibraryRules>(parseRules(null));
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [show, setShow] = useState<"on" | "off">("on");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const [r, c] = await Promise.all([
      supabase.from("generated_research_reports").select("id,asset_type,title,ticker,ai_score,ai_tags,report_date,promoted_at,created_at").eq("status", "promoted").order("promoted_at", { ascending: false, nullsFirst: false }).limit(1000),
      supabase.from("platform_config").select("value").eq("key", RULES_KEY).maybeSingle(),
    ]);
    if (r.error || c.error) toast.error("The reports couldn't be loaded.");
    setReports((r.data as any) ?? []); setSaved(parseRules(c.data?.value)); setDraft({});
  }, []);
  useEffect(() => { void load(); }, [load]);

  const rules = useMemo(() => parseRules({ ...saved, ...draft }), [saved, draft]);
  const on = useMemo(() => new Set(selectLibrary(reports ?? [], rules).map((r) => r.id)), [reports, rules]);
  const save = async (next: LibraryRules) => {
    setBusy(true);
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("platform_config").upsert({ key: RULES_KEY, value: next as any, updated_at: new Date().toISOString(), updated_by: user?.id ?? null });
    setBusy(false);
    if (error) { toast.error("That couldn't be saved. Try again."); return false; }
    setSaved(next); toast.success("Saved"); return true;
  };
  const place = (id: string, where: "auto" | "pinned" | "hidden") => void save({
    ...saved, pinned: [...saved.pinned.filter((x) => x !== id), ...(where === "pinned" ? [id] : [])], hidden: [...saved.hidden.filter((x) => x !== id), ...(where === "hidden" ? [id] : [])],
  });
  if (!reports) return <Loader2 className="mx-auto my-16 h-6 w-6 animate-spin" />;
  const word = q.trim().toLowerCase();
  const rows = reports.filter((r) => on.has(r.id) === (show === "on") && (!word || `${r.title} ${r.ticker ?? ""}`.toLowerCase().includes(word)));
  return (
    <div className="space-y-5">
      <form className="space-y-4 rounded-lg border p-4" onSubmit={async (e) => { e.preventDefault(); if (await save(rules)) setDraft({}); }}>
        <div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {NUMBERS.map(([key, label, min, max, step]) => (
            <div key={key} className="space-y-1.5"><Label htmlFor={`rl-${key}`}>{label}</Label>
              <Input id={`rl-${key}`} type="number" required min={min} max={max} step={step} value={draft[key] ?? String(saved[key])} onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))} /></div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{on.size} of {reports.length} published reports would be on show. The rest are kept here and can be brought back.</p>
          <Button type="submit" disabled={busy || !Object.keys(draft).length}>Save</Button>
        </div>
      </form>
      <div className="flex flex-wrap gap-3">
        <Select value={show} onValueChange={(v) => setShow(v as "on" | "off")}>
          <SelectTrigger className="w-48" aria-label="Which reports to list"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="on">On show ({on.size})</SelectItem><SelectItem value="off">Not on show ({reports.length - on.size})</SelectItem></SelectContent>
        </Select>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a report" aria-label="Find a report" className="max-w-xs" />
      </div>
      <ul className="divide-y rounded-lg border">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
            <div className="min-w-[14rem] flex-1">
              <p className="font-medium">{r.title}</p>
              <p className="text-xs text-muted-foreground">{[r.asset_type === "crypto" ? "Crypto" : "Stocks", themeOf(r), r.ticker, r.ai_score != null && `Score ${r.ai_score}`, new Date(r.report_date ?? r.promoted_at ?? r.created_at).toLocaleDateString("en-GB")].filter(Boolean).join(" · ")}</p>
            </div>
            <Select disabled={busy} value={saved.hidden.includes(r.id) ? "hidden" : saved.pinned.includes(r.id) ? "pinned" : "auto"} onValueChange={(v) => place(r.id, v as "auto" | "pinned" | "hidden")}>
              <SelectTrigger className="w-52" aria-label={`Showing ${r.title}`}><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="auto">Chosen by the rules</SelectItem><SelectItem value="pinned">Always show</SelectItem><SelectItem value="hidden">Never show</SelectItem></SelectContent>
            </Select>
          </li>
        ))}
        {!rows.length && <li className="p-8 text-center text-sm text-muted-foreground">No reports here.</li>}
      </ul>
    </div>
  );
}
