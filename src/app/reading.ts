import { useSyncExternalStore } from "react";
// How far each report has been read, kept on this device only.
const KEY = "fp-reading";
type Progress = Record<string, { part: number; at: number }>;
const listeners = new Set<() => void>();
let raw = "", value: Progress = {};
function read(): Progress {
  let now = "{}";
  try { now = localStorage.getItem(KEY) ?? "{}"; } catch { /* storage unavailable */ }
  if (now !== raw) { raw = now; try { value = JSON.parse(now) ?? {}; } catch { value = {}; } }
  return value;
}
/** part runs from 0 to 1. It only goes up, so scrolling back doesn't lose your place in the list. */
export function saveProgress(id: string, part: number) {
  const all = read(), old = all[id]?.part ?? 0;
  const next = Object.fromEntries(Object.entries({ ...all, [id]: { part: Math.max(old, Math.min(1, part)), at: Date.now() } }).sort((a, b) => b[1].at - a[1].at).slice(0, 200));
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  listeners.forEach((l) => l());
}
export const useProgress = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, read);
export const FINISHED = 0.95;
