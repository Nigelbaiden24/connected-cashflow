import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { getAuthRedirectOrigin } from "@/lib/native";
import { CONTACT_EMAIL } from "@/lib/brand";
import { LOGO } from "../host";
import { useSession } from "../session";
import { PulseLine } from "../visuals";
import { Loading, Screen } from "../ui";

/** Shows a private screen only after the password and the authenticator code. */
export function Members({ children }: { children: ReactNode }) {
  const { state } = useSession();
  return state === "yes" ? <>{children}</> : state === "loading" ? <Screen><Loading /></Screen> : <SignIn />;
}
export function SignInPage() {
  const { state } = useSession(), from = (useLocation().state as { from?: string } | null)?.from;
  return state === "yes" ? <Navigate to={from ?? "/"} replace /> : <SignIn />;
}

export function SignIn() {
  const { state } = useSession();
  if (state === "loading") return <Screen><Loading /></Screen>;
  return <Screen><div className="flex flex-col items-center"><img src={LOGO} alt="" className="h-20 w-20 rounded-3xl shadow-2xl" /><div className="-mt-3 w-full max-w-sm"><PulseLine size={3} /></div></div><div className="fp-card mx-auto max-w-md space-y-5 p-6">{state === "half" ? <Code /> : <Password />}</div></Screen>;
}

function Password() {
  const { refresh } = useSession();
  const [email, setEmail] = useState(""), [password, setPassword] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), [forgot, setForgot] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      if (forgot) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${getAuthRedirectOrigin()}/reset-password` });
        if (error) throw error;
        toast.success("If that address has an account, a link is on its way."); setForgot(false);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        await refresh();
      }
    } catch (x) { setError(/invalid login/i.test((x as Error).message) ? "That email address and password don't match." : (x as Error).message); } finally { setBusy(false); }
  };
  return (
    <>
      <div><h1 className="display text-2xl font-bold">{forgot ? "Reset your password" : "Sign in"}</h1>
        <p className="mt-1 text-muted-foreground">{forgot ? "We'll email you a link." : "See your signals and reports."}</p></div>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5"><Label htmlFor="si-email">Email address</Label><Input id="si-email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" required className="h-12 text-base" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        {!forgot && <div className="space-y-1.5"><Label htmlFor="si-pass">Password</Label><Input id="si-pass" type="password" autoComplete="current-password" required className="h-12 text-base" value={password} onChange={(e) => setPassword(e.target.value)} /></div>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={busy} className="h-12 w-full text-base">{busy ? "Please wait…" : forgot ? "Email me a link" : "Sign in"}</Button>
        <Button type="button" variant="ghost" className="h-11 w-full" onClick={() => { setForgot(!forgot); setError(""); }}>{forgot ? "Back to sign in" : "Forgotten your password?"}</Button>
      </form>
      <p className="text-sm text-muted-foreground">Prices and guides don't need an account. If you have trouble signing in, email <a className="text-primary underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
    </>
  );
}

interface Setup { id: string; secret: string; uri: string; qr: string }

/** The second step. New members set up their authenticator here, on the same phone if they like, so there is a button as well as a QR code. */
function Code() {
  const { refresh, signOut } = useSession();
  const [factor, setFactor] = useState<string | null>(null), [setup, setSetup] = useState<Setup | null>(null), [loading, setLoading] = useState(true);
  const [code, setCode] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const find = async () => {
    setLoading(true); setError("");
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) setError(error.message); else setFactor(data.totp.find((f) => f.status === "verified")?.id ?? null);
    setLoading(false);
  };
  useEffect(() => { void find(); }, []);
  const begin = async () => {
    setBusy(true); setError("");
    try {
      const { data: old } = await supabase.auth.mfa.listFactors();
      for (const f of old?.all ?? []) if (f.factor_type === "totp" && (f.status as string) !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `FlowPulse ${Date.now()}`, issuer: "FlowPulse" });
      if (error) throw error;
      setSetup({ id: data.id, secret: data.totp.secret, uri: data.totp.uri, qr: data.totp.qr_code });
    } catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  };
  const verify = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor ?? setup!.id, code });
    if (error) { setError("That code wasn't accepted. Use the newest code and try again."); setCode(""); } else await refresh();
    setBusy(false);
  };
  if (loading) return <Loading />;
  return (
    <>
      <div><h1 className="display text-2xl font-bold">{factor ? "Enter your code" : "Set up two-step sign-in"}</h1>
        <p className="mt-1 text-muted-foreground">{factor ? "Open your authenticator app and type the 6-digit code for FlowPulse." : "A code from an authenticator app keeps your account safe if someone learns your password."}</p></div>
      {!factor && !setup && !(error && !busy) && <Button className="h-12 w-full text-base" disabled={busy} onClick={begin}>Set it up</Button>}
      {!factor && !setup && error && <Button className="h-12 w-full text-base" onClick={find}>Try again</Button>}
      {setup && (
        <ol className="list-decimal space-y-4 pl-5">
          <li>Get an authenticator app if you don't have one, such as Google Authenticator or Microsoft Authenticator.</li>
          <li>Add FlowPulse to it.
            <div className="mt-3 grid gap-2 sm:grid-cols-2"><Button asChild variant="outline" className="h-11"><a href={setup.uri}>Open my authenticator app</a></Button>
              <Button variant="outline" className="h-11" onClick={() => navigator.clipboard.writeText(setup.secret).then(() => toast.success("Key copied"), () => toast.error("Copy the key by hand"))}>Copy the key</Button></div>
            <p className="mt-2 break-all font-mono text-sm">{setup.secret}</p>
            <details className="mt-2 text-sm"><summary className="min-h-11 cursor-pointer py-2 text-primary">Using another device? Scan a QR code</summary><img src={setup.qr} alt="QR code for your authenticator app" className="mt-2 h-48 w-48 rounded-lg bg-white p-2" /></details></li>
          <li>Type the 6-digit code it shows.</li>
        </ol>)}
      {(factor || setup) && (
        <form onSubmit={verify} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="si-code">6-digit code</Label><Input id="si-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required className="h-14 text-center font-mono text-2xl tracking-[0.4em]" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} /></div>
          <Button type="submit" className="h-12 w-full text-base" disabled={busy || code.length !== 6}>Continue</Button>
        </form>)}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button variant="ghost" className="h-11 w-full" onClick={() => void signOut()}>Use a different account</Button>
    </>
  );
}

/** Opened from the emailed link. The authenticator code is asked for first, as the sign-in service requires it. */
export function ResetPassword() {
  const { state, signOut } = useSession(), [password, setPassword] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), [done, setDone] = useState(false);
  if (done) return <Screen><h1 className="display text-2xl font-bold">Password changed</h1><p>You can now sign in to FlowPulse with your new password.</p></Screen>;
  if (state === "loading") return <Screen><Loading /></Screen>;
  if (state === "no") return <Screen><h1 className="display text-2xl font-bold">This link has expired</h1><p>Open the sign-in screen and ask for a new one.</p></Screen>;
  if (state === "half") return <Screen><Code /></Screen>;
  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setError(error.message); else { setDone(true); await signOut(); }
  };
  return (
    <Screen><h1 className="display text-2xl font-bold">Choose a new password</h1>
      <form onSubmit={save} className="space-y-4">
        <div className="space-y-1.5"><Label htmlFor="rp">New password</Label><Input id="rp" type="password" autoComplete="new-password" minLength={12} required className="h-12 text-base" value={password} onChange={(e) => setPassword(e.target.value)} /><p className="text-sm text-muted-foreground">At least 12 characters.</p></div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={busy} className="h-12 w-full text-base">Save password</Button>
      </form></Screen>
  );
}
