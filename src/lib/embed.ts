// FlowPulse is shown inside stanfordberkswell.co.uk at /flowpulse/... (an iframe under Stanford Berkswell's own header).
// This tells FlowPulse it is there, so it can hide its site header and keep the address bar in step.
export const PARENT_SITE = "https://stanfordberkswell.co.uk";

const framed = (() => { try { return window.self !== window.top; } catch { return true; } })();
const lovablePreview = /id-preview|lovableproject/.test(window.location.hostname);

export const isEmbedded = framed && !lovablePreview;

/** Only Stanford Berkswell's own addresses may steer FlowPulse or learn which page it is on. */
export const isParentOrigin = (origin: string) =>
  /^https:\/\/(www\.)?stanfordberkswell\.co\.uk$/.test(origin) || (import.meta.env?.DEV === true && /^http:\/\/localhost(:\d+)?$/.test(origin));

export const isSafePath = (p: unknown): p is string => typeof p === "string" && p.length < 2000 && /^\/(?![/\\])/.test(p);
