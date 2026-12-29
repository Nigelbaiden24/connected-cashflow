import { createRoot } from "react-dom/client";
import type { ComponentType } from "react";
import "./index.css";
import { Capacitor } from "@capacitor/core";
import { initNativeApp } from "./lib/native";
import { isAppMode, isInstalledWebApp, restorePath } from "./app/mode";
import { listenForInstall } from "./app/install";

// PWA Service Worker guard: prevent SW registration in iframes or preview hosts
const isInIframe = (() => {
  try {
    return window.self !== window.top;
  } catch (e) {
    return true;
  }
})();

const isPreviewHost =
  window.location.hostname.includes("id-preview--") ||
  window.location.hostname.includes("lovableproject.com");

if (isPreviewHost || isInIframe) {
  navigator.serviceWorker?.getRegistrations().then((registrations) => {
    registrations.forEach((r) => r.unregister());
  });
}

// Earlier versions kept copies of private replies here. Nothing private is cached now, so old copies are removed.
void window.caches?.delete("supabase-api-cache").catch(() => undefined);

if (isInstalledWebApp) document.documentElement.classList.add("pwa-standalone");
// An iPhone only reports the space its clock and camera take up when the page asks for the whole screen. The phone build leaves this out for Android, which adds the space itself.
if (Capacitor.getPlatform() === "ios") {
  const view = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (view && !view.content.includes("viewport-fit")) view.content += ", viewport-fit=cover";
}
initNativeApp();
listenForInstall();

// These pages belong to the app but must also open in any browser: the stores and our emails link to them.
const APP_PAGE = /^\/(privacy|terms|risk|delete-account|reset-password|sign-in|learn|account)(\/|$)/;
const showApp = !isInIframe && (isAppMode || APP_PAGE.test(window.location.pathname));

const load = (): Promise<ComponentType> => {
  // The phone build stops here, so the website's other pages are never packed into it.
  if (import.meta.env.MODE === "mobile" || showApp) {
    document.documentElement.classList.add("fp-app", "dark");
    if (isAppMode) restorePath();
    return import("./app/MobileApp").then((m) => m.default);
  }
  return import("./WebApp").then((m) => m.default);
};

const root = createRoot(document.getElementById("root")!);
load().then((App) => root.render(<App />), (error) => {
  console.error("The app couldn't start:", error);
  root.render(
    <div role="alert" style={{ padding: "20vh 24px", textAlign: "center", fontFamily: "system-ui, sans-serif" }}>
      <p>FlowPulse couldn't be opened. Check your connection.</p>
      <button type="button" onClick={() => window.location.reload()} style={{ marginTop: 16, padding: "12px 20px" }}>Try again</button>
    </div>,
  );
});
