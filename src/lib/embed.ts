// FlowPulse is shown inside two sites: stanfordberkswell.co.uk at /flowpulse/... and, for the owner, RecRoute at /app/flowpulse.
// This tells FlowPulse it is there, so it can hide its site header, keep the address bar in step and pass questions across.
export const PARENT_SITE = "https://stanfordberkswell.co.uk";
export const RECROUTE = "https://recroute.app";

const framed = (() => { try { return window.self !== window.top; } catch { return true; } })();
const lovablePreview = /id-preview|lovableproject/.test(window.location.hostname);

export const isEmbedded = framed && !lovablePreview;

const local = (origin: string) => import.meta.env?.DEV === true && /^http:\/\/localhost(:\d+)?$/.test(origin);
export const isRecRoute = (origin: string) => /^https:\/\/(www\.)?recroute\.app$/.test(origin) || local(origin);
/** Only our own sites may steer FlowPulse or learn which page it is on. */
export const isParentOrigin = (origin: string) => /^https:\/\/(www\.)?stanfordberkswell\.co\.uk$/.test(origin) || isRecRoute(origin);

export const isSafePath = (p: unknown): p is string => typeof p === "string" && p.length < 2000 && /^\/(?![/\\])/.test(p);

// The site holding the frame, once it has introduced itself.
let parent: string | null = null;
export const setParentOrigin = (origin: string) => { parent = origin; };

/** A question waiting for the FlowPulse Agent. It is put in the message box; the administrator presses send. */
export const ASK_KEY = "fp.agent.ask", ASK_EVENT = "fp-agent-ask";
export function askFlowPulse(text: string) {
  try { sessionStorage.setItem(ASK_KEY, text.slice(0, 6000)); } catch { /* storage off */ }
  window.dispatchEvent(new Event(ASK_EVENT));
}
export function takeAsk(): string | null {
  try { const t = sessionStorage.getItem(ASK_KEY); sessionStorage.removeItem(ASK_KEY); return t; } catch { return null; }
}

/** Puts a question in the RecRoute Agent's message box. The text sits after # in the address, so it never reaches a server. */
export function sendToRecRoute(text: string) {
  const t = text.slice(0, 6000);
  if (isEmbedded && parent && isRecRoute(parent)) window.parent.postMessage({ type: "flowpulse:ask", text: t }, parent);
  else window.open(`${RECROUTE}/app/agent#ask=${encodeURIComponent(t)}`, "_blank", "noopener");
}
