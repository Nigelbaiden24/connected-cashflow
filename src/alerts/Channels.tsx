// Market alerts by email and text. Both are off until the member turns them on, and the words they agree to are kept with the time.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button, Input, Label, supabase, Switch } from "./host";
import { take } from "./data";

const db = supabase as any, EMAIL = "Send me market alerts by email. I can stop them at any time.", TEXT = "Send me market alerts by text. I can stop them at any time.";
const call = async (body: object) => { const { data, error } = await supabase.functions.invoke("notify-event?do=alerts", { body }); if (error) throw new Error((await (error as any).context?.json?.().catch(() => null))?.error ?? "That didn't work. Try again."); return data as any; };

export function Channels() {
  const qc = useQueryClient(), [phone, setPhone] = useState(""), [code, setCode] = useState(""), [stage, setStage] = useState<"off" | "number" | "code">("off");
  const q = useQuery({ queryKey: ["alert-channels"], retry: false, queryFn: async () => { const [mine, up] = await Promise.all([take(db.from("member_alert_channels").select("email,text,phone,phone_checked_at").maybeSingle()), call({ action: "channels" })]); return { mine: mine ?? { email: false, text: false, phone: null, phone_checked_at: null }, up }; } });
  const done = () => { void qc.invalidateQueries({ queryKey: ["alert-channels"] }); }, bad = (e: any) => { toast.error(e.message); done(); };
  const set = useMutation({ mutationFn: ({ way, on }: { way: "email" | "text"; on: boolean }) => take(db.rpc("set_alert_channel", { _channel: way, _on: on, _wording: way === "email" ? EMAIL : TEXT })), onSuccess: () => { toast.success("Saved"); done(); }, onError: bad });
  const send = useMutation({ mutationFn: () => call({ action: "send_code", phone }), onSuccess: () => { setCode(""); setStage("code"); }, onError: bad });
  const confirm = useMutation({ mutationFn: () => call({ action: "confirm_code", code, wording: TEXT }), onSuccess: () => { toast.success("Text alerts are on"); setStage("off"); done(); }, onError: bad });
  if (q.isLoading) return <div className="h-32 animate-pulse rounded-xl bg-muted" />;
  if (!q.data) return null; // not installed, or not reachable: the settings below still work
  const { mine, up } = q.data;
  if (!up.email && !up.text && !mine.email && !mine.text) return null;
  return (
    <section className="space-y-5 rounded-xl border bg-card p-4"><div><h2 className="font-semibold">Market alerts by email and text</h2><p className="text-sm text-muted-foreground">Alerts from our research desk are for members with a paid plan. They are always in the app as well.</p></div>
      {(up.email || mine.email) && <div className="flex items-center justify-between gap-4"><div><Label htmlFor="ac-email">Email</Label><p className="text-sm text-muted-foreground">{EMAIL}</p></div><Switch id="ac-email" checked={mine.email} disabled={set.isPending} onCheckedChange={(on: boolean) => set.mutate({ way: "email", on })} /></div>}
      {(up.text || mine.text) && <div className="space-y-3"><div className="flex items-center justify-between gap-4"><div><Label htmlFor="ac-text">Text</Label><p className="text-sm text-muted-foreground">{mine.phone_checked_at ? `${TEXT} To the number ending ${mine.phone.slice(-3)}, outside your quiet hours.` : TEXT}</p></div>
          <Switch id="ac-text" checked={mine.text} disabled={set.isPending} onCheckedChange={(on: boolean) => { if (on && !mine.phone_checked_at) setStage("number"); else set.mutate({ way: "text", on }); }} /></div>
        {mine.phone_checked_at && stage === "off" && <button type="button" className="text-sm text-primary underline" onClick={() => setStage("number")}>Change number</button>}
        {stage === "number" && <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}><div className="space-y-1.5"><Label htmlFor="ac-phone">UK mobile number</Label><Input id="ac-phone" type="tel" autoComplete="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} /></div><Button type="submit" disabled={send.isPending}>Send me a code</Button><Button type="button" variant="ghost" onClick={() => setStage("off")}>Cancel</Button></form>}
        {stage === "code" && <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); confirm.mutate(); }}><div className="space-y-1.5"><Label htmlFor="ac-code">6-digit code we texted you</Label><Input id="ac-code" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></div><Button type="submit" disabled={confirm.isPending || code.length !== 6}>Turn on texts</Button><Button type="button" variant="ghost" onClick={() => setStage("number")}>Use another number</Button></form>}</div>}
    </section>
  );
}
