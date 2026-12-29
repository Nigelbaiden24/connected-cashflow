import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Input, Label, Switch, WORD } from "./host";
import { KINDS, SEVERITY, useCoins, usePreferences, useSavePreferences, type Preferences } from "./data";
import { Page, WatchButton } from "./parts";
import { Channels } from "./Channels";

export default function CryptoAlertSettings() {
  const saved = usePreferences(), save = useSavePreferences(), { data: coins = [] } = useCoins();
  const [p, setP] = useState<Preferences | null>(null);
  useEffect(() => { if (saved.data) setP(saved.data); }, [saved.data]);
  if (saved.isError) return <Page back title={`${WORD[0].toUpperCase()}${WORD.slice(1)} settings`}><p>Your settings couldn't be loaded. <button type="button" className="text-primary underline" onClick={() => void saved.refetch()}>Try again</button></p></Page>;
  if (!p) return <div className="m-8 h-60 animate-pulse rounded-xl bg-muted" />;
  const set = (x: Partial<Preferences>) => setP({ ...p, ...x }), quiet = p.quiet_from !== null;
  return (
    <Page back title={`${WORD[0].toUpperCase()}${WORD.slice(1)} settings`} intro={`These choices control notifications. Every ${WORD} can still be read in the app.`}>
      <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Coins you watch</h2>
        <ul className="mt-2 divide-y">{coins.map((c) => <li key={c.id} className="flex items-center justify-between"><span>{c.name} <span className="text-muted-foreground">{c.symbol}</span></span><WatchButton asset={c.id} name={c.name} /></li>)}</ul></section>
      <Channels />
      <form className="space-y-6 rounded-xl border bg-card p-4" onSubmit={(e) => { e.preventDefault(); save.mutate(p); }}>
        <div className="flex items-center justify-between gap-4"><div><Label htmlFor="as-push">Send me notifications</Label><p className="text-sm text-muted-foreground">Also allow notifications on this device under <Link to="/investor/notifications" className="text-primary underline">Notifications</Link>.</p></div><Switch id="as-push" checked={p.push} onCheckedChange={(push: boolean) => set({ push })} /></div>
        <fieldset><legend className="mb-2 text-sm font-medium">What to tell me about</legend><div className="grid gap-1 sm:grid-cols-2">{KINDS.map((k) => (
          <label key={k.id} className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5" checked={p.kinds.includes(k.id)} onChange={(e) => set({ kinds: e.target.checked ? [...p.kinds, k.id] : p.kinds.filter((x) => x !== k.id) })} />{k.label}</label>))}</div></fieldset>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5"><Label htmlFor="as-move">Smallest price move, %</Label><Input id="as-move" type="number" required min={1} max={50} step={0.5} value={Number.isNaN(p.min_move_pct) ? "" : p.min_move_pct} onChange={(e) => set({ min_move_pct: e.target.valueAsNumber })} /></div>
          <div className="space-y-1.5"><Label htmlFor="as-level">Smallest level</Label><select id="as-level" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={p.min_severity} onChange={(e) => set({ min_severity: Number(e.target.value) })}>{[1, 2, 3].map((n) => <option key={n} value={n}>{SEVERITY[n]}</option>)}</select></div>
          <div className="space-y-1.5"><Label htmlFor="as-max">Most in 24 hours</Label><Input id="as-max" type="number" required min={1} max={50} value={Number.isNaN(p.max_per_day) ? "" : p.max_per_day} onChange={(e) => set({ max_per_day: e.target.valueAsNumber })} /></div>
        </div>
        <div className="space-y-3"><label className="flex min-h-11 items-center gap-3 text-sm font-medium"><input type="checkbox" className="h-5 w-5" checked={quiet} onChange={(e) => set(e.target.checked ? { quiet_from: "22:00", quiet_to: "07:00", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || p.timezone } : { quiet_from: null, quiet_to: null })} />Quiet hours</label>
          {quiet && <div className="flex flex-wrap items-end gap-4"><div className="space-y-1.5"><Label htmlFor="as-from">From</Label><Input id="as-from" type="time" required value={p.quiet_from ?? ""} onChange={(e) => set({ quiet_from: e.target.value })} /></div><div className="space-y-1.5"><Label htmlFor="as-to">To</Label><Input id="as-to" type="time" required value={p.quiet_to ?? ""} onChange={(e) => set({ quiet_to: e.target.value })} /></div><p className="pb-2 text-sm text-muted-foreground">{p.timezone.replace(/_/g, " ")}</p></div>}</div>
        <Button type="submit" disabled={save.isPending}>Save</Button>
      </form>
    </Page>
  );
}
