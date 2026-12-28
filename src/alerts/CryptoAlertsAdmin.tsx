import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button, Input, Label, supabase, Switch } from "./host";
import { SEVERITY, take, trust, useAlerts, useCoins, useRules, useRunning, when } from "./data";
import { AlertItem } from "./parts";

const db = supabase as any;
const BOX = "space-y-4 rounded-lg border p-4";
const sayError = (e: unknown) => toast.error((e as any)?.message ?? "That didn't work. Try again.");

/** Switches, data health, rules and the record of alerts. Nothing here runs until the first switch is on. */
export function CryptoAlertsAdmin() {
  const qc = useQueryClient(), [busy, setBusy] = useState<string | null>(null), [draft, setDraft] = useState<Record<string, any>>({});
  const coins = useCoins(), running = useRunning(), rules = useRules(), alerts = useAlerts(30);
  const engine = useQuery({ queryKey: ["crypto", "engine"], refetchInterval: 60_000, queryFn: () => take(db.from("crypto_engine").select("*").maybeSingle()) });
  const problems = useQuery({ queryKey: ["crypto", "problems"], refetchInterval: 60_000, queryFn: () => take(db.from("crypto_feed_problems").select("*").order("at", { ascending: false }).limit(50)) });
  const act = async (name: string, work: () => Promise<unknown>, done?: string) => { setBusy(name); try { await work(); if (done) toast.success(done); await qc.invalidateQueries({ queryKey: ["crypto"] }); return true; } catch (e) { sayError(e); return false; } finally { setBusy(null); } };
  const setEngine = (x: object) => act("engine", () => take(db.from("crypto_engine").update(x).eq("id", true)), "Saved");
  const checkNow = () => act("check", async () => {
    const { data, error } = await supabase.functions.invoke("crypto-alerts", { body: { action: "tick" } });
    if (error) throw new Error((await (error as any).context?.json?.().catch(() => null))?.error ?? "The check didn't run.");
    toast.success(`${data.checked} coins checked, ${data.alerts} alerts raised${data.problems.length ? `, ${data.problems.length} problems` : ""}`);
  });
  const hide = (id: string, hidden: boolean, reason?: string) => act(id, () => take(db.rpc("hide_crypto_alert", { _id: id, _hidden: hidden, _reason: reason ?? null })), hidden ? "Hidden from members" : "Shown to members again");
  if (engine.isLoading) return <Loader2 className="mx-auto my-16 h-6 w-6 animate-spin" />;
  if (engine.isError || !engine.data) return <p className="rounded-lg border p-6 text-sm">Crypto alerts aren't installed on the live database yet. Apply the update called 20261230090000_crypto_alerts, then reload this page.</p>;
  const e = engine.data, limits = { max_age_seconds: e.max_age_seconds, conflict_pct: e.conflict_pct, jump_pct: e.jump_pct, ...draft };
  return (
    <div className="space-y-5">
      <section className={BOX}>
        <div className="flex items-center justify-between gap-4"><div><Label htmlFor="ca-run">Check prices every minute</Label><p className="text-sm text-muted-foreground">Uses about 43,000 to 48,000 requests a month on your data plan. Off until you switch it on.</p></div>
          <Switch id="ca-run" disabled={!!busy || running.data === undefined} checked={!!running.data} onCheckedChange={(on: boolean) => void act("run", () => take(db.rpc("set_crypto_alerts", { _on: on })), on ? "Checking is on" : "Checking is off")} /></div>
        <div className="flex items-center justify-between gap-4"><div><Label htmlFor="ca-push">Send notifications to members</Label><p className="text-sm text-muted-foreground">Only to people who watch the coin and have asked for notifications.</p></div>
          <Switch id="ca-push" disabled={!!busy} checked={e.push_enabled} onCheckedChange={(push_enabled: boolean) => void setEngine({ push_enabled })} /></div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"><p className="text-sm text-muted-foreground">{e.last_run_at ? `Last check ${when(e.last_run_at)}.` : "No check has run yet."} {e.last_error && <span className="text-red-700">{e.last_error}</span>}</p>
          <Button type="button" variant="outline" disabled={!!busy} onClick={() => void checkNow()}>{busy === "check" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Check once now</Button></div>
      </section>

      <section className={BOX}><h3 className="font-medium">Data health</h3>
        <ul className="divide-y text-sm">{(coins.data ?? []).map((c) => { const t = trust(c.latest); return <li key={c.id} className="flex flex-wrap justify-between gap-2 py-2"><span className="font-medium">{c.name}</span><span className={t.good ? "text-muted-foreground" : "font-medium text-amber-800"}>{t.good ? `Working. ${t.text}` : t.text}</span></li>; })}</ul>
        <details><summary className="cursor-pointer text-sm text-primary">Problems logged ({problems.data?.length === 50 ? "latest 50" : problems.data?.length ?? 0})</summary>
          <ul className="mt-2 max-h-72 divide-y overflow-y-auto text-sm">{(problems.data ?? []).map((x: any) => <li key={x.id} className="py-2"><span className="text-muted-foreground">{when(x.at)}</span> {x.asset_id ? `${x.asset_id}: ` : ""}{x.problem} ({x.provider}). {x.detail}</li>)}</ul></details>
        <form className="grid items-end gap-4 border-t pt-4 sm:grid-cols-4" onSubmit={async (ev) => { ev.preventDefault(); if (await setEngine(Object.fromEntries(Object.entries(limits).map(([k, v]) => [k, Number(v)])))) setDraft({}); }}>
          {([["max_age_seconds", "Oldest price allowed, seconds", 60, 1800, 1], ["conflict_pct", "Largest gap between providers, %", 0.1, 20, 0.1], ["jump_pct", "Sudden leap to hold back, %", 5, 90, 1]] as const).map(([k, label, min, max, step]) => <div key={k} className="space-y-1.5"><Label htmlFor={k}>{label}</Label><Input id={k} type="number" required min={min} max={max} step={step} value={(limits as any)[k]} onChange={(ev) => setDraft({ ...draft, [k]: ev.target.value })} /></div>)}
          <Button type="submit" variant="outline" disabled={!!busy || !Object.keys(draft).length}>Save limits</Button></form>
      </section>

      <section className={BOX}><h3 className="font-medium">Rules</h3>
        <ul className="divide-y">{(rules.data ?? []).map((r: any) => <RuleRow key={`${r.id}${r.updated_at}`} r={r} busy={!!busy} save={(x) => act(r.id, () => take(db.from("crypto_alert_rules").update({ ...x, updated_at: new Date().toISOString() }).eq("id", r.id)), "Saved")} />)}</ul></section>

      <section><h3 className="mb-3 font-medium">Alerts raised</h3>
        {alerts.data?.length ? <ul className="divide-y rounded-lg border">{alerts.data.map((a) => <AlertItem key={a.id} a={a} extra={<HideControl a={a} busy={!!busy} hide={hide} />} />)}</ul> : <p className="rounded-lg border p-6 text-sm text-muted-foreground">No alerts yet.</p>}</section>
    </div>
  );
}

function RuleRow({ r, busy, save }: { r: any; busy: boolean; save: (x: object) => Promise<boolean> }) {
  const [x, setX] = useState({ threshold: r.threshold, severity: r.severity, cooldown_minutes: r.cooldown_minutes }), changed = Number(x.threshold) !== Number(r.threshold) || x.severity !== r.severity || Number(x.cooldown_minutes) !== r.cooldown_minutes;
  return (
    <li className="py-3"><form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void save({ ...x, threshold: r.threshold === null ? null : Number(x.threshold), cooldown_minutes: Number(x.cooldown_minutes) }); }}>
      <div className="min-w-[12rem] flex-1 self-center"><p className="text-sm font-medium">{r.name}</p><p className="text-xs text-muted-foreground">{r.description}</p></div>
      {r.threshold !== null && <label className="text-xs">{r.kind === "move" ? "Threshold, %" : "Times average"}<Input type="number" required min={0.5} max={100} step={0.5} className="mt-1 w-24" value={x.threshold} onChange={(e) => setX({ ...x, threshold: e.target.value })} /></label>}
      <label className="text-xs">Level<select className="mt-1 block h-10 rounded-md border bg-background px-2 text-sm" value={x.severity} onChange={(e) => setX({ ...x, severity: Number(e.target.value) })}>{[1, 2, 3].map((n) => <option key={n} value={n}>{SEVERITY[n]}</option>)}</select></label>
      <label className="text-xs">Minutes before a repeat<Input type="number" required min={15} max={2880} className="mt-1 w-28" value={x.cooldown_minutes} onChange={(e) => setX({ ...x, cooldown_minutes: e.target.value as any })} /></label>
      <Button type="submit" variant="outline" disabled={busy || !changed}>Save</Button>
      <Switch className="mb-2" aria-label={`${r.name} on`} disabled={busy} checked={r.enabled} onCheckedChange={(enabled: boolean) => void save({ enabled })} />
    </form></li>
  );
}

function HideControl({ a, busy, hide }: { a: { id: string; hidden: boolean; hidden_reason: string | null }; busy: boolean; hide: (id: string, hidden: boolean, reason?: string) => Promise<boolean> }) {
  const [open, setOpen] = useState(false), [reason, setReason] = useState("");
  if (a.hidden) return <p className="text-sm"><span className="font-medium">Hidden:</span> {a.hidden_reason} <button type="button" disabled={busy} className="ml-2 text-primary underline" onClick={() => void hide(a.id, false)}>Show to members</button></p>;
  if (!open) return <button type="button" className="text-sm text-primary underline" onClick={() => setOpen(true)}>Hide from members</button>;
  return <form className="flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (await hide(a.id, true, reason)) setOpen(false); }}><Input required autoFocus maxLength={500} aria-label="Reason for hiding" placeholder="Reason" className="max-w-xs" value={reason} onChange={(e) => setReason(e.target.value)} /><Button type="submit" size="sm" className="h-10" disabled={busy}>Hide</Button><Button type="button" size="sm" className="h-10" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button></form>;
}
