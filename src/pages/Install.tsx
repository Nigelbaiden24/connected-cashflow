import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Bell, Download, Maximize, RefreshCw } from "lucide-react";
import "@/app/app.css";
import { Button } from "@/components/ui/button";
import { deviceOf, useInstall, type Device } from "@/app/install";
import { RISK_LINE } from "@/app/legal";
import { BRAND_FULL } from "@/lib/brand";

const STEPS: Record<Device, { title: string; steps: string[]; note?: string }> = {
  iphone: { title: "On your iPhone", steps: ["Open this page in Safari.", "Tap the Share button (a square with an arrow pointing up). On newer iPhones it may be behind the three dots.", "Scroll down and tap Add to Home Screen, then Add.", "Open FlowPulse from its new icon and sign in there."], note: "Notifications need iOS 16.4 or later, and only work when FlowPulse is opened from its icon." },
  ipad: { title: "On your iPad", steps: ["Open this page in Safari.", "Tap the Share button (a square with an arrow pointing up).", "Tap Add to Home Screen, then Add.", "Open FlowPulse from its new icon and sign in there."], note: "Notifications need iPadOS 16.4 or later, and only work when FlowPulse is opened from its icon." },
  android: { title: "On your Android phone or tablet", steps: ["Open this page in Chrome.", "Tap the three dots at the top right.", "Tap Install app or Add to Home screen, then Install.", "Open FlowPulse from its new icon."] },
  "mac-safari": { title: "On your Mac", steps: ["Open the File menu in Safari.", "Choose Add to Dock, then Add.", "Open FlowPulse from the Dock."], note: "This needs macOS Sonoma or later. On an older Mac, use Chrome or Edge." },
  computer: { title: "On your computer", steps: ["Open this page in Chrome or Edge.", "Choose the install icon at the right of the address bar, or open the browser's menu and look for Install.", "Open FlowPulse like any other program."], note: "This works on Windows, Mac, Chromebook and Linux." },
};
const ORDER: Device[] = ["iphone", "android", "computer", "mac-safari", "ipad"];
const GOOD = [[Maximize, "Opens in its own window, like any other app"], [Bell, "Sends alerts to your device, if you turn them on"], [RefreshCw, "Updates itself, with no store account needed"]] as const;

function Steps({ d }: { d: Device }) {
  const s = STEPS[d];
  return <><ol className="list-decimal space-y-2 pl-5 leading-relaxed">{s.steps.map((x) => <li key={x}>{x}</li>)}</ol>{s.note && <p className="mt-3 text-sm text-muted-foreground">{s.note}</p>}</>;
}

/** /install: how to add FlowPulse to a phone or computer without an app store. */
export default function Install() {
  const { canInstall, installed, install } = useInstall(), mine = deviceOf();
  useEffect(() => { document.title = `Get the app | ${BRAND_FULL}`; }, []);
  return (
    <main className="fp-app dark min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-2xl space-y-8 px-4 py-10">
        <header className="flex items-center gap-4"><img src="/icons/icon-192.png" alt="" className="h-20 w-20 rounded-2xl shadow" /><div><h1 className="text-3xl font-bold">Get FlowPulse</h1><p className="text-muted-foreground">by Stanford Berkswell</p></div></header>
        <ul className="space-y-3">{GOOD.map(([Icon, t]) => <li key={t} className="flex items-center gap-3"><Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />{t}</li>)}</ul>
        <section className="rounded-2xl border bg-card p-5" aria-live="polite">
          <h2 className="mb-3 text-xl font-semibold">{STEPS[mine].title}</h2>
          {installed ? <p>FlowPulse is installed. Open it from its icon.</p> : canInstall ? <Button className="h-12 w-full text-base" onClick={() => void install()}><Download className="mr-2 h-5 w-5" />Install FlowPulse</Button> : <Steps d={mine} />}
        </section>
        <section><h2 className="mb-2 text-xl font-semibold">Other devices</h2>
          <div className="divide-y rounded-2xl border bg-card">{ORDER.filter((d) => d !== mine).map((d) => <details key={d} className="px-5"><summary className="min-h-12 cursor-pointer py-3.5 font-medium">{STEPS[d].title}</summary><div className="pb-5"><Steps d={d} /></div></details>)}</div></section>
        <footer className="space-y-3 border-t pt-5 text-sm text-muted-foreground"><p>{RISK_LINE}</p><p className="flex gap-5"><Link reloadDocument to="/risk" className="underline">Risks</Link><Link reloadDocument to="/privacy" className="underline">Privacy</Link><Link reloadDocument to="/terms" className="underline">Terms</Link></p></footer>
      </div>
    </main>
  );
}
