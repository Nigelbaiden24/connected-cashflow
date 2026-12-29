// One way to turn notifications on and off, whichever kind of app this is.
import { useCallback, useEffect, useState } from "react";
import { isNativeApp } from "@/lib/native";
import { getPushPermission, onPushChange, requestPushPermission, setDevicePush, isDevicePushOn } from "@/lib/nativePush";
import { useOneSignal } from "@/hooks/useOneSignal";
import { WEB_PUSH } from "./host";

export type PushState = "checking" | "on" | "off" | "blocked" | "unavailable";
export interface Push { state: PushState; reason?: string; turnOn: () => Promise<boolean>; turnOff: () => Promise<void> }

function useNativePush(): Push {
  const [state, setState] = useState<PushState>("checking");
  const check = useCallback(async () => {
    const p = await getPushPermission();
    setState(p === "unsupported" ? "unavailable" : p === "denied" ? "blocked" : p === "granted" && (await isDevicePushOn()) ? "on" : "off");
  }, []);
  useEffect(() => { void check(); return onPushChange(() => void check()); }, [check]);
  return {
    state,
    turnOn: async () => { const ok = await requestPushPermission(); if (ok) await setDevicePush(true); await check(); return ok; },
    turnOff: async () => { await setDevicePush(false); await check(); },
  };
}
function useWebPush(): Push {
  const s = useOneSignal();
  const state: PushState = !s.initialized ? "checking" : s.configError ? "unavailable" : s.permissionStatus === "denied" ? "blocked" : s.subscribed ? "on" : "off";
  return { state, reason: s.configError ?? undefined, turnOn: s.promptForPermission, turnOff: s.optOut };
}
const useNoPush = (): Push => ({ state: "unavailable", turnOn: async () => false, turnOff: async () => undefined });
// Fixed for the life of the page, so the same hook is used on every render.
export const usePush: () => Push = isNativeApp ? useNativePush : WEB_PUSH ? useWebPush : useNoPush;
