import { useSyncExternalStore } from "react";

interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }
let ready: InstallEvent | null = null, installed = false;
const listeners = new Set<() => void>(), tell = () => listeners.forEach((l) => l());

/** The browser offers installation once, early on, so it has to be caught before the first page appears. */
export function listenForInstall() {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ready = e as InstallEvent; tell(); });
  window.addEventListener("appinstalled", () => { ready = null; installed = true; tell(); });
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export function useInstall() {
  const canInstall = useSyncExternalStore(subscribe, () => !!ready), done = useSyncExternalStore(subscribe, () => installed);
  return { canInstall, installed: done, install: async () => { const e = ready; if (!e) return; ready = null; await e.prompt(); await e.userChoice; tell(); } };
}

export type Device = "iphone" | "ipad" | "android" | "mac-safari" | "computer";
export function deviceOf(ua = navigator.userAgent, touch = navigator.maxTouchPoints): Device {
  if (/iPhone|iPod/.test(ua)) return "iphone";
  // An iPad says it is a Mac, but no Mac has a touch screen.
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return "ipad";
  if (/Android/.test(ua)) return "android";
  if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua)) return "mac-safari";
  return "computer";
}
