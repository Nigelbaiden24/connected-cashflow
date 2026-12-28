import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { isNativeApp } from "@/lib/native";
import { logoutPush } from "@/lib/nativePush";
import { forgetWebDevice } from "@/hooks/useOneSignal";

/** half: the password was right but the authenticator code hasn't been given yet, so nothing private is shown. */
export type SignedIn = "loading" | "no" | "half" | "yes";
interface Value { state: SignedIn; session: Session | null; refresh: () => Promise<void>; signOut: () => Promise<void> }
const Ctx = createContext<Value | null>(null);

/** The sign-in token says whether the authenticator code was given. */
export function levelOf(token: string | undefined): string | null {
  try { return JSON.parse(atob(token!.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).aal ?? null; } catch { return null; }
}
const stateOf = (s: Session | null): SignedIn => (!s ? "no" : levelOf(s.access_token) === "aal2" ? "yes" : "half");

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = useState<Session | null>(null), [ready, setReady] = useState(false);
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s); setReady(true);
      if (event === "SIGNED_OUT") qc.clear();
    });
    void supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    return () => subscription.unsubscribe();
  }, [qc]);
  const refresh = async () => { const { data } = await supabase.auth.getSession(); setSession(data.session); };
  const signOut = async () => {
    // The device record can only be removed while still signed in, so notifications are detached first.
    await Promise.race([isNativeApp ? logoutPush() : forgetWebDevice(), new Promise((r) => setTimeout(r, 4000))]).catch(() => undefined);
    await supabase.auth.signOut({ scope: "local" });
    try { localStorage.removeItem("fp-app-last-path"); } catch { /* storage unavailable */ }
    qc.clear();
  };
  return <Ctx.Provider value={{ state: ready ? stateOf(session) : "loading", session, refresh, signOut }}>{children}</Ctx.Provider>;
}
export const useSession = () => { const v = useContext(Ctx); if (!v) throw new Error("SessionProvider is missing"); return v; };
