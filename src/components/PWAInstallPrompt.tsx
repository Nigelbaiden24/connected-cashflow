import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { deviceOf, useInstall } from "@/app/install";
import { isAppMode } from "@/app/mode";
import { Button } from "@/components/ui/button";

const KEY = "pwa-prompt-dismissed", WAIT = 14 * 86_400_000;

/** A small invitation to add FlowPulse to the device. iPhones have no install button, so it leads to the steps instead. */
export const PWAInstallPrompt = () => {
  const { pathname } = useLocation(), { canInstall, installed, install } = useInstall(), [open, setOpen] = useState(false);
  const apple = ["iphone", "ipad"].includes(deviceOf());
  useEffect(() => {
    let last = 0;
    try { last = Number(localStorage.getItem(KEY) || 0); } catch { /* storage unavailable */ }
    if (isAppMode || Date.now() - last < WAIT) return;
    const t = setTimeout(() => setOpen(true), 5000);
    return () => clearTimeout(t);
  }, []);
  if (!open || installed || !(canInstall || apple) || /^\/(install|admin|login|sign-in|reset-password|access|investor\/crypto-alerts)/.test(pathname)) return null;
  const close = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* storage unavailable */ } setOpen(false); };
  return (
    <aside aria-label="Get the app" className="fixed inset-x-3 z-[55] flex items-center gap-3 rounded-2xl border bg-card p-3 shadow-2xl md:left-auto md:right-4 md:w-96" style={{ bottom: "calc(5rem + env(safe-area-inset-bottom))" }}>
      <img src="/icons/icon-192.png" alt="" className="h-11 w-11 rounded-xl" />
      <p className="min-w-0 flex-1 text-sm"><span className="block font-semibold">Get the FlowPulse app</span>No app store needed</p>
      {canInstall ? <Button className="h-11" onClick={() => { close(); void install(); }}>Install</Button> : <Button asChild className="h-11"><Link to="/install" onClick={close}>Show me how</Link></Button>}
      <button type="button" onClick={close} aria-label="Not now" className="flex h-11 w-9 items-center justify-center text-muted-foreground"><X className="h-5 w-5" /></button>
    </aside>
  );
};
