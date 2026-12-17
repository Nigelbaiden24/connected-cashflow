import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { askFlowPulse, isEmbedded, isParentOrigin, isRecRoute, isSafePath, setParentOrigin } from "@/lib/embed";

/** Inside Stanford Berkswell or RecRoute: reports each page change to it, and follows its header links and back button. */
export function EmbedBridge() {
  const location = useLocation();
  const navigate = useNavigate();
  const parent = useRef<string | null>(null);
  const path = useRef("");
  path.current = location.pathname + location.search;

  useEffect(() => {
    if (!isEmbedded) return;
    document.documentElement.classList.add("sb-embedded");
    const onMessage = (e: MessageEvent) => {
      if (e.source !== window.parent || !isParentOrigin(e.origin)) return;
      if (e.data?.type === "sb:hello") {
        parent.current = e.origin;
        setParentOrigin(e.origin);
        window.parent.postMessage({ type: "flowpulse:path", path: path.current }, e.origin);
      }
      if (e.data?.type === "sb:go" && isSafePath(e.data.path)) {
        if (e.data.path !== path.current) navigate(e.data.path, { replace: true });
        window.scrollTo({ top: 0 });
      }
      // A question handed over by the RecRoute Agent. It only fills the message box.
      if (e.data?.type === "rr:ask" && isRecRoute(e.origin) && typeof e.data.text === "string") {
        askFlowPulse(e.data.text);
        navigate("/admin");
      }
    };
    window.addEventListener("message", onMessage);
    // "*" is safe here: it says only that the page is ready, not which page it is.
    window.parent.postMessage({ type: "flowpulse:ready" }, "*");
    return () => window.removeEventListener("message", onMessage);
  }, [navigate]);

  useEffect(() => {
    if (parent.current) window.parent.postMessage({ type: "flowpulse:path", path: location.pathname + location.search }, parent.current);
  }, [location.pathname, location.search]);

  return null;
}
