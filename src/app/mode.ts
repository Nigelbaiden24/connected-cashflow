// "App mode" is the Android app, the iPhone app, and the website once it has been installed on a device. All three show the same app.
import { isNativeApp } from "@/lib/native";

const KEY = "fp-app-preview";
const matches = (q: string) => typeof window !== "undefined" && !!window.matchMedia?.(q).matches;

/** The website, opened from its own icon instead of in a browser tab. */
export const isInstalledWebApp = !isNativeApp && typeof window !== "undefined" &&
  (matches("(display-mode: standalone)") || matches("(display-mode: window-controls-overlay)") || (navigator as any).standalone === true);

/** Adding ?app=1 to the address shows the app in an ordinary browser tab, for checking it and for store pictures. */
const isPreview = (() => {
  if (typeof window === "undefined" || isNativeApp) return false;
  try {
    const asked = new URLSearchParams(window.location.search).get("app");
    if (asked === "1") sessionStorage.setItem(KEY, "1");
    if (asked === "0") sessionStorage.removeItem(KEY);
    return sessionStorage.getItem(KEY) === "1";
  } catch { return false; }
})();

/** Administration is only on the website, so it opens there even from the installed web app. */
const isAdminPage = typeof window !== "undefined" && window.location.pathname.startsWith("/admin");

export const isAppMode = isNativeApp || ((isInstalledWebApp || isPreview) && !isAdminPage);

export const APP_VERSION = (import.meta.env.VITE_APP_VERSION as string | undefined) || "1.0.0";

const LAST = "fp-app-last-path", KEEP_FOR = 30 * 60_000;
export function rememberPath(path: string) {
  try { localStorage.setItem(LAST, JSON.stringify({ path, at: Date.now() })); } catch { /* storage unavailable */ }
}
/** Phones close apps in the background. Coming back soon after returns to the same screen; later, the app starts at Home. */
export function restorePath() {
  if (window.location.pathname !== "/" || window.location.hash || new URLSearchParams(window.location.search).has("code")) return;
  try {
    const saved = JSON.parse(localStorage.getItem(LAST) ?? "null");
    if (saved && Date.now() - saved.at < KEEP_FOR && /^\/(investor|learn|account)/.test(saved.path)) window.history.replaceState(null, "", saved.path);
  } catch { /* nothing saved */ }
}
