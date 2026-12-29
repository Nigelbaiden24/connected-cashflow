import { useEffect, useLayoutEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { BookOpen, ChevronLeft, FileText, Home, Radio, User } from "lucide-react";
import { PullToRefresh } from "@/components/native/NativeShell";
import { tapFeedback } from "@/lib/native";
import { EMBEDDED, LOGO } from "./host";
import { rememberPath } from "./mode";
import { PushInvite } from "./PushInvite";

// Signals and Reports keep their first web addresses, because notifications already sent point at them.
const TABS = [
  { to: "/", label: "Home", icon: Home },
  { to: "/investor/crypto-alerts", label: "Signals", icon: Radio },
  { to: "/investor/crypto-research", label: "Reports", icon: FileText },
  { to: "/learn", label: "Learn", icon: BookOpen },
  { to: "/account", label: "Account", icon: User },
];
const positions = new Map<string, number>();
const edge = { paddingLeft: "env(safe-area-inset-left)", paddingRight: "env(safe-area-inset-right)" };

/** Header, scrolling page and tab bar on a phone; a side menu on wide screens. The page scrolls inside the frame, so the bars stay still. */
export function AppShell() {
  const { pathname, search, key } = useLocation(), kind = useNavigationType(), navigate = useNavigate();
  const box = useRef<HTMLElement>(null), last = useRef(key), top = TABS.some((t) => t.to === pathname) && !/[?&]report=/.test(search);
  useEffect(() => { rememberPath(pathname + search); }, [pathname, search]);
  // Going back returns to where you were on that screen; opening a screen starts at the top.
  useLayoutEffect(() => {
    last.current = key;
    if (box.current) box.current.scrollTop = kind === "POP" ? positions.get(key) ?? 0 : 0;
  }, [key, kind]);
  const back = () => { tapFeedback(); if (window.history.state?.idx > 0) navigate(-1); else navigate(TABS.find((t) => t.to !== "/" && pathname.startsWith(t.to))?.to ?? "/", { replace: true }); };
  const brand = <Link to="/" className="flex items-center gap-3 leading-tight"><img src={LOGO} alt="" className="h-10 w-10 rounded-xl shadow-lg" /><span><span className="display block text-lg font-bold">FlowPulse</span><span className="block text-xs text-muted-foreground">by Stanford Berkswell</span></span></Link>;

  return (
    <div className="relative flex h-[100dvh] overflow-hidden text-foreground" style={edge}>
      <div aria-hidden="true" className="fp-sky" />
      <aside className="relative hidden w-60 shrink-0 border-r border-white/[0.07] bg-black/20 p-5 md:block" style={{ paddingTop: "calc(1.25rem + env(safe-area-inset-top))" }}>
        {brand}
        <nav aria-label="Main" className="mt-8 space-y-1">{TABS.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `flex h-12 items-center gap-3 rounded-xl px-4 font-medium transition-colors ${isActive ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-white/5 hover:text-foreground"}`}><Icon className="h-5 w-5" aria-hidden="true" />{label}</NavLink>)}</nav>
      </aside>
      <div className="relative flex min-w-0 flex-1 flex-col">
        <header className={`shrink-0 ${top ? (EMBEDDED ? "hidden" : "md:hidden") : ""}`} style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <div className="mx-auto flex h-16 max-w-3xl md:max-w-5xl items-center gap-2 px-4">
            {!top && <button type="button" onClick={back} aria-label="Back" className="fp-press -ml-1 flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.07]"><ChevronLeft className="h-6 w-6" /></button>}
            <div className={top ? "" : "md:hidden"}>{brand}</div>
          </div>
        </header>
        <main ref={box} onScroll={(e) => positions.set(last.current, e.currentTarget.scrollTop)} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain">
          <PullToRefresh>{(n) => <div key={`${n}${pathname}`}><Outlet /></div>}</PullToRefresh>
        </main>
        <nav aria-label="Main" className="shrink-0 border-t border-white/[0.07] bg-[#0a1428]/95 md:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
          <ul className="flex px-1">{TABS.map(({ to, label, icon: Icon }) => (
            <li key={to} className="flex-1">
              {/* Moving between tabs replaces the entry, so Android's Back goes Home and then leaves the app. */}
              <NavLink to={to} end={to === "/"} replace={pathname !== "/"} onClick={tapFeedback} className={({ isActive }) => `group flex h-[4.25rem] flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${isActive ? "is-on text-primary" : "text-muted-foreground"}`}>
                <span className="flex h-8 w-14 items-center justify-center rounded-full transition-all duration-300 group-active:scale-90 group-[.is-on]:bg-primary/20"><Icon className="h-[1.35rem] w-[1.35rem]" aria-hidden="true" /></span>{label}
              </NavLink>
            </li>))}</ul>
        </nav>
      </div>
      <PushInvite />
    </div>
  );
}
