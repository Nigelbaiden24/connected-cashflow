import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Download, FileText, LogIn, LogOut, Mail, Phone, ShieldAlert, ShieldCheck, SlidersHorizontal, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { CONTACT_EMAIL } from "@/lib/brand";
import { CONTACT_PHONE, PRIVACY, RISK, TERMS, UPDATED, type Section } from "../legal";
import { INSTALL_PAGE, WEB_PUSH } from "../host";
import { APP_VERSION, isAppMode } from "../mode";
import { usePush } from "../push";
import { useSession } from "../session";
import { Group, Row, Screen, Sections, Title } from "../ui";

export default function Account() {
  const { state, session, signOut } = useSession(), [busy, setBusy] = useState(false);
  return (
    <Screen>
      <Title>Account</Title>
      {state === "yes" ? <><div className="fp-card flex items-center gap-4 p-5"><span aria-hidden="true" className="display flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-800 text-xl font-bold text-white">{(session?.user.email ?? "?")[0].toUpperCase()}</span><p className="min-w-0"><span className="block text-sm text-muted-foreground">Signed in as</span><span className="block break-all font-medium">{session?.user.email}</span></p></div>
      <Group>
        <Row to="/investor/notifications" icon={Bell} label="Notifications" />
        <Row to="/investor/crypto-alerts/settings" icon={SlidersHorizontal} label="Alert settings" detail="Coins you watch, email, texts and quiet hours" />
        <Row icon={LogOut} label={busy ? "Signing out…" : "Sign out"} disabled={busy} onClick={async () => { setBusy(true); await signOut(); setBusy(false); }} />
      </Group></> : <Group><Row to="/sign-in" icon={LogIn} label="Sign in" /></Group>}
      {INSTALL_PAGE && !isAppMode && <Group><Row to={INSTALL_PAGE} icon={Download} label="Get the app" detail="Put FlowPulse on this device, with no app store" /></Group>}
      <Group title="Help"><Row href={`mailto:${CONTACT_EMAIL}?subject=FlowPulse%20app`} icon={Mail} label="Email us" detail={CONTACT_EMAIL} /><Row href={`tel:${CONTACT_PHONE.replace(/\s/g, "")}`} icon={Phone} label="Call us" detail={CONTACT_PHONE} /></Group>
      <Group title="About"><Row to="/risk" icon={ShieldAlert} label="Risks" /><Row to="/privacy" icon={ShieldCheck} label="Privacy" /><Row to="/terms" icon={FileText} label="Terms" /><Row to="/delete-account" icon={Trash2} label="Delete my account" danger /></Group>
      <p className="text-center text-sm text-muted-foreground">FlowPulse by Stanford Berkswell, version {APP_VERSION}</p>
    </Screen>
  );
}

const Doc = ({ title, items }: { title: string; items: Section[] }) => <Screen><div><Title>{title}</Title><p className="mt-1 text-sm text-muted-foreground">Last updated {UPDATED}</p></div><Sections items={items} /></Screen>;
export const Privacy = () => <Doc title="Privacy" items={PRIVACY} />;
export const Terms = () => <Doc title="Terms" items={TERMS} />;
export const Risk = () => <Doc title="Risks" items={RISK} />;

const db = supabase as any;

export function Notifications() {
  const push = usePush(), qc = useQueryClient(), [busy, setBusy] = useState(false);
  const prefs = useQuery({ queryKey: ["push-prefs"], queryFn: async () => { const { data, error } = await db.from("notification_preferences").select("push_enabled,research,account").maybeSingle(); if (error) throw error; return data ?? { push_enabled: true, research: true, account: true }; } });
  const save = useMutation({
    mutationFn: async (x: object) => { const { data } = await supabase.auth.getUser(); const { error } = await db.from("notification_preferences").upsert({ user_id: data.user!.id, ...x, updated_at: new Date().toISOString() }, { onConflict: "user_id" }); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["push-prefs"] }), onError: () => toast.error("That couldn't be saved. Try again."),
  });
  const toggle = async (on: boolean) => {
    setBusy(true);
    try {
      if (!on) await push.turnOff();
      else if (await push.turnOn()) await save.mutateAsync({ push_enabled: true });
      else toast.message("Notifications weren't turned on.");
    } catch { /* save.onError has said so */ } finally { setBusy(false); }
  };
  const test = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("push-test");
    // A refusal carries its reason in the reply.
    const why = error ? await (error as any).context?.json?.().catch(() => null) : null;
    setBusy(false);
    if (data?.ok) toast.success(data.message); else toast.error(why?.error ?? data?.message ?? "The test couldn't be sent.");
  };
  const help = { checking: "Checking this device…", on: "This device gets notifications.", off: "This device doesn't get notifications.", blocked: "Notifications are blocked. Allow them for FlowPulse in your device's settings, then come back.", unavailable: WEB_PUSH ? "Notifications aren't available on this device." : "Notifications come through the FlowPulse app, not this website." }[push.state];
  const line = "flex min-h-14 items-center justify-between gap-4 px-4 py-3";
  return (
    <Screen>
      <Title>Notifications</Title>
      <Group><div className={line}><div><Label htmlFor="n-device" className="text-base">On this device</Label><p className="text-sm text-muted-foreground">{help}</p></div><Switch id="n-device" checked={push.state === "on"} disabled={busy || push.state === "checking" || push.state === "blocked" || push.state === "unavailable"} onCheckedChange={toggle} /></div></Group>
      <Group title="Tell me about" note="You can use everything in FlowPulse without notifications.">
        <Row to="/investor/crypto-alerts/settings" label="Alerts" detail="Choose coins, email, texts and quiet hours" />
        {([["research", "New research reports"], ["account", "Messages about my account"]] as const).map(([k, label]) => <div key={k} className={line}><Label htmlFor={`n-${k}`} className="text-base">{label}</Label><Switch id={`n-${k}`} disabled={!prefs.data || save.isPending} checked={!!prefs.data?.[k]} onCheckedChange={(v) => save.mutate({ [k]: v })} /></div>)}
      </Group>
      {push.state === "on" && <Button variant="outline" className="h-12 w-full" disabled={busy} onClick={test}>Send a test notification</Button>}
    </Screen>
  );
}

/** Works signed in, and also explains the other way for someone who can no longer sign in. The stores need this page's web address. */
export function DeleteAccount() {
  const { state, session, signOut } = useSession(), [word, setWord] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), [done, setDone] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    const { data, error } = await supabase.functions.invoke("delete-account", { body: { confirm: word } });
    if (error || !data?.ok) { const why = await (error as any)?.context?.json?.().catch(() => null); setError(why?.error ?? `Your account couldn't be deleted. Try again, or email ${CONTACT_EMAIL}.`); setBusy(false); return; }
    setDone(true); await signOut(); setBusy(false);
  };
  if (done) return <Screen><Title>Your account has been deleted</Title><p>You have been signed out on this device.</p><Link to="/" className="inline-block min-h-11 font-medium text-primary">Back to Home</Link></Screen>;
  return (
    <Screen>
      <Title>Delete your FlowPulse account</Title>
      <Sections items={[
        { title: "What is deleted", text: ["Your sign-in, name and email address, the coins you watch, your settings, and your devices' notification records. This can't be undone."] },
        { title: "What we keep", text: ["Records of payments, if you made any, for as long as tax law requires. Any membership you pay for is cancelled."] } ]} />
      {state === "yes" ? (
        <form onSubmit={submit} className="space-y-4 fp-card p-5">
          <p>Signed in as <strong className="break-all">{session?.user.email}</strong></p>
          <div className="space-y-1.5"><Label htmlFor="da">Type DELETE to confirm</Label><Input id="da" autoComplete="off" autoCapitalize="characters" className="h-12 text-base" value={word} onChange={(e) => setWord(e.target.value)} /></div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" variant="destructive" className="h-12 w-full text-base" disabled={busy || word !== "DELETE"}>{busy ? "Deleting…" : "Delete my account"}</Button>
        </form>
      ) : <>
        <Group><Row to="/sign-in" label="Sign in to delete it now" /></Group>
        <p>If you can't sign in, email <a className="text-primary underline" href={`mailto:${CONTACT_EMAIL}?subject=Delete%20my%20FlowPulse%20account`}>{CONTACT_EMAIL}</a> from the address on the account. We'll check it is you and delete it within one month.</p></>}
    </Screen>
  );
}
