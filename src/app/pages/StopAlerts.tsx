import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { supabase } from "@/alerts/host";
import { Screen, Title } from "../ui";

/** Opened from the link in an alert email or text. Works without signing in, and only after a tap, so link checkers can't trigger it. */
export default function StopAlerts() {
  const [params] = useSearchParams(), token = params.get("t") ?? "", [state, setState] = useState<"ask" | "busy" | "done" | string>("ask");
  const stop = async () => {
    setState("busy"); const { data, error } = await supabase.functions.invoke("notify-event?do=alerts", { body: { action: "stop", token } });
    const said = error ? (await (error as any).context?.json?.().catch(() => null))?.error ?? "That didn't work. Check your connection and try again." : data?.error; setState(said ?? "done");
  };
  return (
    <Screen><Title>Stop alert emails and texts</Title>
      {state === "done" ? <p role="status">Done. You won't get any more market alerts by email or text. You can turn them back on in <Link className="text-primary underline" to="/investor/crypto-alerts/settings">alert settings</Link>.</p>
        : <><p>This stops both. Alerts stay in the app, and phone notifications aren't affected.</p>{state !== "ask" && state !== "busy" && <p role="alert" className="mt-3">{state}</p>}<Button className="mt-5 h-12 w-full sm:w-auto" disabled={state === "busy" || !token} onClick={() => void stop()}>Stop emails and texts</Button>{!token && <p className="mt-3 text-sm text-muted-foreground">That link isn't complete. Copy the whole link from the message.</p>}</>}
    </Screen>
  );
}
