import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePush } from "./push";
import { useSession } from "./session";

const KEY = "fp_push_prompt_dismissed_at", WAIT = 30 * 86_400_000;

/** Asks once a member is looking at their alerts, before the device's own question. Phones only show that question after a tap. */
export function PushInvite() {
  const { state } = useSession(), { pathname } = useLocation();
  return state === "yes" && pathname.startsWith("/investor/crypto-alerts") ? <Invite /> : null;
}

function Invite() {
  const push = usePush(), [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => {
    let last = 0;
    try { last = Number(localStorage.getItem(KEY) || 0); } catch { /* storage unavailable */ }
    setOpen(push.state === "off" && Date.now() - last > WAIT);
  }, [push.state]);
  const close = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* storage unavailable */ } setOpen(false); };
  if (!open) return null;
  return (
    <aside aria-labelledby="pi-title" className="fixed inset-x-3 z-40 mx-auto max-w-md rounded-3xl border border-white/10 bg-[#13233f] p-5 shadow-2xl" style={{ bottom: "calc(5.25rem + env(safe-area-inset-bottom))" }}>
      <h2 id="pi-title" className="flex items-center gap-2 font-semibold"><BellRing className="h-5 w-5 text-primary" aria-hidden="true" />Get signals on this device?</h2>
      <p className="mt-1 text-sm text-muted-foreground">We'll notify you about the coins and price moves you choose. You can turn this off at any time.</p>
      <div className="mt-4 flex gap-2">
        <Button className="h-11 flex-1" disabled={busy} onClick={async () => { setBusy(true); try { await push.turnOn(); } finally { setBusy(false); close(); } }}>Turn on</Button>
        <Button variant="outline" className="h-11 flex-1" onClick={close}>Not now</Button>
      </div>
    </aside>
  );
}
