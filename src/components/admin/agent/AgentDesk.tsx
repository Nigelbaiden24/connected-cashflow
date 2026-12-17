import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { formatDistanceToNow, isToday } from "date-fns";
import { ArrowUp, Check, Download, ExternalLink, FileText, FolderOpen, Layers, Loader2, Menu, MessageSquare, Moon, Plus, Radar, Search, Sun, Trash2, X } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { DealPackageDialog } from "@/components/admin/DealPackages";
import { LIVE_DEAL_CATEGORIES } from "@/components/admin/OpportunityPricingPanel";
import { askAgent, createConversation, deleteConversation, isStopped, isWorking, loadConversations, loadDeals, loadDocuments, readConversation, runProposal, runsSince, saveConversation, type AgentDoc, type Conversation, type DealFlow as Flow, type Message, type Mode, type Proposal, type Run, type Scan } from "@/lib/agentDesk";
import { downloadDealFile, fileKind, fileSize } from "@/lib/dealPackages";
import { ASK_EVENT, sendToRecRoute, takeAsk } from "@/lib/embed";
import { cn } from "@/lib/utils";
import { assessPrompt, categoryName, DealFlow, Verdict, type Stage } from "./DealFlow";
import { SourcingEngine } from "./SourcingEngine";

export type Place = "chat" | "deals" | "sources" | "documents";
export type Skin = "midnight" | "daylight";
const PLACES = [["chat", "Conversation", MessageSquare], ["deals", "Deals", Layers], ["sources", "Sources", Radar], ["documents", "Documents", FileText]] as const;
const MODES: [Mode, string][] = [["investment", "Investment expert"], ["operations", "Platform operations"]];
const STARTERS: Record<Mode, string[]> = {
  investment: ["Which deals in the queue are worth assessing first?", "Find a vintage watch under £15,000 and build its folder", "How have rare whisky prices moved over 5 and 10 years?", "Find new auction sites for classic cars that we don't search yet"],
  operations: ["What needs my attention today?", "Why did the last scan fail?", "Where are we spending the most on AI?", "Show research reports waiting in draft"],
};
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } };
const kept = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
export const savedSkin = (): Skin => (kept("flowpulse-agent-skin") === "daylight" ? "daylight" : "midnight");

function useWide(q: string) {
  const [on, set] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q), f = () => set(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, [q]);
  return on;
}

interface Props { skin: Skin; onSkin: (s: Skin) => void; place: Place; onPlace: (p: Place) => void; context: string; onOpenTab: (id: string) => void }

/** The FlowPulse Agent and the scraper as one desk: ask, scan, judge, approve and build folders in one place. */
export function AgentDesk({ skin, onSkin, place, onPlace, context, onOpenTab }: Props) {
  const [chats, setChats] = useState<Conversation[] | null>(null), [saved, setSaved] = useState(true), [activeId, setActiveId] = useState<string | null>(null);
  const [flow, setFlow] = useState<Flow | null>(null), [flowError, setFlowError] = useState(false), [stage, setStage] = useState<Stage>("approve");
  const [mode, setMode] = useState<Mode>(() => (kept("flowpulse-admin-agent-mode") === "operations" ? "operations" : "investment")), [deep, setDeep] = useState(false), [text, setText] = useState("");
  const [drawer, setDrawer] = useState<"left" | "right" | null>(null), [folder, setFolder] = useState<{ id: string; title: string } | null>(null), [remove, setRemove] = useState<Conversation | null>(null), [docs, setDocs] = useState<AgentDoc[] | null>(null), [docsFailed, setDocsFailed] = useState(false);
  const wide = useWide("(min-width: 1024px)"), wider = useWide("(min-width: 1280px)"), box = useRef<HTMLTextAreaElement>(null), end = useRef<HTMLDivElement>(null), inFlight = useRef(new Set<string>());
  const active = chats?.find((c) => c.id === activeId) ?? null, working = isWorking(active);
  const put = useCallback((c: Conversation) => setChats((l) => [c, ...(l ?? []).filter((x) => x.id !== c.id)].sort((a, b) => b.updated_at.localeCompare(a.updated_at))), []);
  const refreshDeals = useCallback(async () => { try { setFlow(await loadDeals()); setFlowError(false); } catch { setFlowError(true); } }, []);
  const refreshDocs = useCallback(async () => { try { setDocs(await loadDocuments()); setDocsFailed(false); } catch { setDocsFailed(true); } }, []);

  useEffect(() => { void loadConversations().then(({ list, saved: s }) => { setChats(list); setSaved(s); }); void refreshDeals(); }, [refreshDeals]);
  useEffect(() => { if (place === "documents") void refreshDocs(); }, [place, refreshDocs]);
  useEffect(() => { const take = () => { const t = takeAsk(); if (!t) return; setActiveId(null); setMode("investment"); setText(t); onPlace("chat"); setTimeout(() => box.current?.focus(), 50); }; take(); window.addEventListener(ASK_EVENT, take); return () => window.removeEventListener(ASK_EVENT, take); }, [onPlace]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [activeId, active?.messages.length, active?.progress.length]);

  // While the agent works, its saved steps are read every few seconds. If the page was closed, this is how the answer arrives.
  const busyIds = (chats ?? []).filter(isWorking).map((c) => c.id).join();
  useEffect(() => {
    if (!busyIds) return;
    const t = setInterval(async () => {
      for (const id of busyIds.split(",")) { const c = await readConversation(id).catch(() => null); if (!c) continue; if (c.status === "idle" && inFlight.current.has(id)) continue; put(c); if (c.status === "idle") void refreshDeals(); }
      setChats((l) => l && [...l]); // lets a stopped conversation show as stopped
    }, 3000);
    return () => clearInterval(t);
  }, [busyIds, put, refreshDeals]);

  const send = async (raw: string, asMode: Mode = mode) => {
    const content = raw.trim(); if (!content || working || !chats) return;
    const turn: Message = { role: "user", content, at: new Date().toISOString() };
    setText(""); onPlace("chat"); setDrawer(null);
    let c: Conversation;
    try { c = active ? await saveConversation(active, { mode: asMode, messages: [...active.messages, turn], status: "working", progress: [] }) : await createConversation(content, asMode, [turn], saved, true); }
    catch (e) { setText(raw); return void toast.error(`That wasn't sent. ${(e as Error).message}`); }
    put(c); setActiveId(c.id); inFlight.current.add(c.id);
    try {
      const { answer, tab, dropped } = await askAgent(c, context, deep);
      const now = await readConversation(c.id).catch(() => null);
      if (now && now.status === "idle" && now.messages[now.messages.length - 1]?.role === "assistant") put(now);
      else if (!dropped && answer) put(await saveConversation(c, { messages: [...c.messages, answer], status: "idle", progress: [] }).catch(() => ({ ...c, messages: [...c.messages, answer], status: "idle" as const, progress: [] })));
      if (tab) onOpenTab(tab);
    } finally { inFlight.current.delete(c.id); void refreshDeals(); }
  };
  const propose = async (index: number, p: Proposal, act: "confirm" | "dismiss") => {
    if (!active || working) return;
    const mark = (c: Conversation, patch: Partial<Proposal>) => c.messages.map((m, i) => (i === index ? { ...m, proposals: m.proposals?.map((x) => (x.id === p.id ? { ...x, ...patch } : x)) } : m));
    const store = async (c: Conversation, messages: Message[]) => { const next = { ...c, messages }; put(next); return await saveConversation(c, { messages }).catch(() => next); };
    if (act === "dismiss") return void store(active, mark(active, { state: "dismissed" }));
    const c = active; put({ ...c, messages: mark(c, { state: "running" }) });
    let state: Proposal["state"] = "done", outcome = "";
    try { outcome = await runProposal(p); } catch (e) { state = "failed"; outcome = (e as Error).message; }
    await store(c, [...mark(c, { state, outcome }), { role: "user", content: state === "done" ? `[Confirmed and done: ${p.summary}. Result: ${outcome}]` : `[Tried: ${p.summary}. It failed: ${outcome}]`, at: new Date().toISOString() }]);
    void refreshDeals();
  };
  const fresh = () => { setActiveId(null); onPlace("chat"); setDrawer(null); setTimeout(() => box.current?.focus(), 50); };
  const openChat = (c: Conversation) => { setActiveId(c.id); setMode(c.mode); onPlace("chat"); setDrawer(null); };
  const ask = (prompt: string) => { if (active && !working) void send(prompt, "investment"); else { setActiveId(null); setMode("investment"); setText(prompt); onPlace("chat"); setDrawer(null); } };
  const toRecRoute = () => { const ms = active?.messages ?? [], q = [...ms].reverse().find((m) => m.role === "user" && !m.content.startsWith("[")), a = [...ms].reverse().find((m) => m.role === "assistant"); sendToRecRoute(`Continue this from FlowPulse: ${q?.content.slice(0, 1500) ?? active?.title ?? ""}${a ? `\n\nWhat FlowPulse found:\n${a.content.slice(0, 3000)}` : ""}`); };

  const someWorking = (chats ?? []).some(isWorking), waiting = flow?.approve.length ?? 0, agentBusy = working || !chats;
  const deals = (compact: boolean) => <DealFlow flow={flow} error={flowError} compact={compact} stage={stage} onStage={setStage} onAsk={ask} onChanged={refreshDeals} busyAgent={agentBusy} />;
  const left = <Rail chats={chats} activeId={place === "chat" ? activeId : null} place={place} working={someWorking} waiting={waiting} saved={saved} onPlace={(p) => { onPlace(p); setDrawer(null); }} onOpen={openChat} onNew={fresh} onRemove={setRemove} />;
  const right = <aside className="ag-pane ag-glass h-full" aria-label="Deals"><div className="flex items-center px-4 pb-3 pt-4"><h2 className="text-sm font-semibold">Deals</h2>{!wider && <button type="button" className="cal-icon-btn ml-auto" onClick={() => setDrawer(null)} aria-label="Close"><X className="h-4 w-4" /></button>}</div>{deals(true)}</aside>;
  const composer = (
    <form className={cn("ag-composer p-2.5", working && "is-working")} onSubmit={(e) => { e.preventDefault(); void send(text); }}>
      <textarea ref={box} rows={2} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(text); } }} aria-label="Message the agent"
        placeholder={mode === "investment" ? "Ask about a market, a price or a deal to find" : "Ask about FlowPulse, or say what to change"} className="max-h-48 w-full resize-none bg-transparent px-2 py-1.5 text-base outline-none placeholder:text-muted-foreground sm:text-sm" />
      <div className="flex flex-wrap items-center gap-2">
        <div className="cal-seg" role="group" aria-label="What the agent works on">{MODES.map(([m, l]) => <button key={m} type="button" aria-pressed={mode === m} className={cn(mode === m && "is-on")} onClick={() => { setMode(m); keep("flowpulse-admin-agent-mode", m); }}>{l}</button>)}</div>
        <label className="flex items-center gap-2 px-1 text-xs text-muted-foreground"><Switch checked={deep} onCheckedChange={setDeep} />Think harder (costs more)</label>
        <button type="submit" disabled={agentBusy || !text.trim()} className="ag-send ml-auto grid h-9 w-9 place-items-center rounded-full disabled:opacity-40" aria-label="Send">{working ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}</button>
      </div>
    </form>
  );
  return (
    <div className={cn("ag-console", place === "chat" && "has-rail")}>
      {wide && left}
      {drawer && <button type="button" aria-label="Close" className="ag-scrim" onClick={() => setDrawer(null)} />}
      {drawer === "left" && !wide && <div className="ag-drawer is-left ag-pane">{left}</div>}
      {drawer === "right" && !wider && <div className="ag-drawer is-right ag-pane">{right}</div>}
      <section className="ag-pane ag-glass ag-stage" aria-label={PLACES.find(([k]) => k === place)![1]}>
        <header className="relative flex items-center gap-2 border-b border-[var(--tile-line)] px-3 py-2.5 sm:px-5">
          {!wide && <button type="button" className="cal-icon-btn" onClick={() => setDrawer("left")} aria-label="Conversations and places"><Menu className="h-4 w-4" /></button>}
          <span className="min-w-0 truncate text-sm font-semibold">{place === "chat" ? active?.title ?? "New conversation" : PLACES.find(([k]) => k === place)![1]}</span>
          <span className="flex-1" />
          {place === "chat" && active && !working && <button type="button" className="cal-pill" onClick={toRecRoute} title="Continue in RecRoute"><ExternalLink className="h-3.5 w-3.5" /><span className="hidden sm:inline">Continue in RecRoute</span></button>}
          {place === "chat" && !wider && <button type="button" className="cal-pill" onClick={() => setDrawer("right")}><Layers className="h-3.5 w-3.5" />Deals</button>}
          <button type="button" className="cal-icon-btn" onClick={() => onSkin(skin === "midnight" ? "daylight" : "midnight")} aria-label={skin === "midnight" ? "Switch to light" : "Switch to dark"}>{skin === "midnight" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>
        </header>
        {place === "chat" && !active && <Welcome mode={mode} composer={composer} onPick={(t) => { setText(t); box.current?.focus(); }} onScan={(keys) => void send(`Run a scan for ${keys.map(categoryName).join(", ")}. First tell me if anything suitable is already waiting in the queue.`, "investment")} disabled={agentBusy} />}
        {place === "chat" && active && <>
          <div className="relative min-h-0 flex-1 overflow-y-auto px-3 py-5 sm:px-6" aria-live="polite">
            <div className="mx-auto max-w-3xl space-y-5">
              {active.messages.map((m, i) => <Turn key={i} m={m} busy={working} onProposal={(p, a) => void propose(i, p, a)} onFolder={setFolder} onDeal={(s) => { setStage(s); if (!wider) onPlace("deals"); }} onScanMoved={refreshDeals}
                onAssess={() => { const best = flow?.approve.filter((d) => !d.assessment).slice(0, 3) ?? []; if (best.length) void send(assessPrompt(best), "investment"); else toast.info("There's nothing new to assess."); }} />)}
              {working && <div className="flex gap-3"><span className="ag-orb ag-orb-xs is-working shrink-0" aria-hidden /><div className="min-w-0 pt-1"><p className="flex items-center gap-2 text-sm">{active.mode === "investment" ? "Working. Research can take a few minutes, and you can leave this page." : "Working"}<span className="ag-wave" aria-hidden><i /><i /><i /><i /></span></p><Steps steps={active.progress} /></div></div>}
              {isStopped(active) && <p className="ag-card p-3 text-sm">This stopped before it finished. <button type="button" className="font-medium text-[var(--glow)] underline" onClick={() => void send("Please continue from where you stopped.", active.mode)}>Ask it to continue</button></p>}
              <div ref={end} />
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-3xl px-3 pb-3 sm:px-6 sm:pb-5">{composer}</div>
        </>}
        {place !== "chat" && <div className={cn("relative flex min-h-0 flex-1 flex-col p-4 sm:p-6", place !== "deals" && "overflow-y-auto")}>
          {place === "deals" && deals(false)}
          {place === "sources" && <SourcingEngine onChanged={refreshDeals} />}
          {place === "documents" && (docsFailed ? <p className="text-sm text-muted-foreground">Documents couldn't be loaded. If the latest database update hasn't been applied yet, that's the reason.</p> : !docs ? <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin" aria-label="Loading" /> : !docs.length ? <p className="text-sm text-muted-foreground">Reports and memos the agent writes are kept here. Ask for a market briefing, a platform review or a pricing note. Deal folders are with their deals.</p> : <ul className="grid gap-3 md:grid-cols-2">{docs.map((d) => <li key={d.id}><DocCard d={d} /></li>)}</ul>)}
        </div>}
      </section>
      {wider && place === "chat" && right}
      <DealPackageDialog deal={folder} onClose={() => setFolder(null)} />
      <AlertDialog open={!!remove} onOpenChange={(o) => !o && setRemove(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete this conversation?</AlertDialogTitle><AlertDialogDescription>{remove?.title}. Its deals, folders and documents stay.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogAction onClick={async () => { const c = remove!; setRemove(null); try { await deleteConversation(c.id); setChats((l) => (l ?? []).filter((x) => x.id !== c.id)); if (activeId === c.id) setActiveId(null); } catch (e) { toast.error((e as Error).message); } }}>Delete</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </div>
  );
}

function Rail({ chats, activeId, place, working, waiting, saved, onPlace, onOpen, onNew, onRemove }: { chats: Conversation[] | null; activeId: string | null; place: Place; working: boolean; waiting: number; saved: boolean; onPlace: (p: Place) => void; onOpen: (c: Conversation) => void; onNew: () => void; onRemove: (c: Conversation) => void }) {
  const [q, setQ] = useState(""), list = (chats ?? []).filter((c) => !q || `${c.title} ${c.messages.map((m) => m.content).join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  const groups: [string, Conversation[]][] = [["Today", list.filter((c) => isToday(new Date(c.updated_at)))], ["Earlier", list.filter((c) => !isToday(new Date(c.updated_at)))]];
  return (
    <aside className="ag-pane ag-glass h-full" aria-label="Agent and conversations">
      <div className="flex items-center gap-3 px-4 pb-3 pt-4"><span className={cn("ag-orb ag-orb-sm shrink-0", working ? "is-working" : waiting ? "is-waiting" : "")} aria-hidden><span className="ag-dot" /></span>
        <div className="min-w-0"><p className="truncate text-sm font-semibold">FlowPulse Agent</p><p className="truncate text-xs text-muted-foreground">{working ? "Working" : waiting ? `${waiting} deal${waiting === 1 ? "" : "s"} waiting for approval` : "Ready"}</p></div></div>
      <div className="px-3"><button type="button" onClick={onNew} className="cal-pill cal-pill-primary !h-9 w-full justify-center"><Plus className="h-4 w-4" />New conversation</button></div>
      <nav className="space-y-0.5 px-3 pt-3" aria-label="Places">{PLACES.map(([k, l, Icon]) => <button key={k} type="button" onClick={() => onPlace(k)} aria-current={place === k ? "page" : undefined} className={cn("ag-item", place === k && "is-on")}><Icon className="h-4 w-4" />{l}{k === "deals" && waiting > 0 && <span className="ml-auto text-xs tabular-nums">{waiting}</span>}</button>)}</nav>
      <div className="mx-3 mt-3 flex items-center gap-2 border-t border-[var(--tile-line)] pt-3"><Search className="ml-2 h-3.5 w-3.5 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search conversations" placeholder="Search conversations" className="w-full bg-transparent py-1 text-base outline-none placeholder:text-muted-foreground lg:text-[13px]" /></div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {groups.map(([label, rows]) => rows.length > 0 && <div key={label}><p className="px-2 pb-1 pt-3 text-xs font-medium text-muted-foreground">{label}</p><ul className="space-y-0.5">{rows.map((c) => (
          <li key={c.id} className="group relative"><button type="button" onClick={() => onOpen(c)} className={cn("ag-item !py-2 pr-9", c.id === activeId && "is-on")}><span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", isWorking(c) ? "animate-pulse bg-sky-400" : isStopped(c) ? "bg-amber-400" : "bg-emerald-400")} /><span className="min-w-0"><span className="block truncate text-[13px]">{c.title}</span><span className="block text-[11px] text-muted-foreground">{formatDistanceToNow(new Date(c.updated_at), { addSuffix: true })}</span></span></button>
            <button type="button" onClick={() => onRemove(c)} aria-label={`Delete ${c.title}`} className="cal-icon-btn absolute right-1 top-1/2 -translate-y-1/2 lg:opacity-0 lg:focus-visible:opacity-100 lg:group-hover:opacity-100"><Trash2 className="h-3.5 w-3.5" /></button></li>))}</ul></div>)}
        {chats && !saved && <p className="px-2 pt-3 text-xs text-muted-foreground">Conversations are kept in this browser until the latest database update is applied.</p>}
      </div>
    </aside>
  );
}

function Welcome({ mode, composer, onPick, onScan, disabled }: { mode: Mode; composer: ReactNode; onPick: (t: string) => void; onScan: (keys: string[]) => void; disabled: boolean }) {
  const [cats, setCats] = useState<string[]>([]);
  return (
    <div className="relative min-h-0 flex-1 overflow-y-auto px-3 py-6 sm:px-6">
      <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center">
        <div className="mb-6 flex flex-col items-center text-center"><span className="ag-orb ag-orb-xl mt-4" aria-hidden /><h2 className="ag-greet mt-7 text-3xl font-semibold tracking-tight sm:text-4xl">{mode === "investment" ? "What should we find?" : "What needs doing?"}</h2></div>
        {composer}
        {mode === "investment" && <section className="mt-6" aria-labelledby="scan-title"><div className="mb-2 flex min-h-8 flex-wrap items-center gap-2"><h3 id="scan-title" className="text-sm font-semibold">Scan a market</h3><span className="text-xs text-muted-foreground">Pick up to three</span>{cats.length > 0 && <button type="button" className="cal-pill cal-pill-primary ml-auto" disabled={disabled} onClick={() => onScan(cats)}><Radar className="h-3.5 w-3.5" />Scan {cats.length === 1 ? categoryName(cats[0]!) : `${cats.length} markets`}</button>}</div>
          <div className="flex flex-wrap gap-1.5">{Object.entries(LIVE_DEAL_CATEGORIES).map(([k, l]) => { const on = cats.includes(k); return <button key={k} type="button" aria-pressed={on} disabled={!on && cats.length >= 3} onClick={() => setCats(on ? cats.filter((c) => c !== k) : [...cats, k])} className={cn("ag-chip disabled:opacity-40", on && "is-on")}>{on && <Check className="h-3 w-3" />}{l}</button>; })}</div></section>}
        <section className="mt-6"><h3 className="mb-2 text-sm font-semibold">Or start with</h3><div className="grid gap-2 sm:grid-cols-2">{STARTERS[mode].map((t) => <button key={t} type="button" onClick={() => onPick(t)} className="ag-card p-3 text-left text-sm">{t}</button>)}</div></section>
      </div>
    </div>
  );
}

const Steps = ({ steps }: { steps: string[] }) => steps.length ? <ol className="mt-2 space-y-1 border-l border-[var(--tile-line)] pl-3 text-xs text-muted-foreground">{steps.slice(-8).map((s, i) => <li key={`${i}${s}`} className="break-words">{s}</li>)}</ol> : null;

function Turn({ m, busy, onProposal, onFolder, onDeal, onScanMoved, onAssess }: { m: Message; busy: boolean; onProposal: (p: Proposal, a: "confirm" | "dismiss") => void; onFolder: (f: { id: string; title: string }) => void; onDeal: (s: Stage) => void; onScanMoved: () => void; onAssess: () => void }) {
  if (m.role === "user") return m.content.startsWith("[") ? <p className="text-center text-xs text-muted-foreground">{m.content.slice(1, -1)}</p> : <div className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-[#1f6fff] px-4 py-2.5 text-sm text-white">{m.content}</div>;
  return (
    <div className="flex gap-3"><span className="ag-orb ag-orb-xs mt-0.5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 space-y-3">
        {!!m.steps?.length && <details className="text-xs text-muted-foreground"><summary className="w-fit cursor-pointer py-1 hover:text-foreground">{m.steps.length} step{m.steps.length === 1 ? "" : "s"}</summary><ol className="mt-1 space-y-1 border-l border-[var(--tile-line)] pl-3">{m.steps.map((s, i) => <li key={i} className="break-words">{s}</li>)}</ol></details>}
        <div className="ag-md"><ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: (p) => <a href={p.href} target="_blank" rel="noopener noreferrer">{p.children}</a>, table: (p) => <div className="my-3 overflow-x-auto rounded-xl border border-[var(--tile-line)]"><table>{p.children}</table></div> }}>{m.content}</ReactMarkdown></div>
        {m.verdicts?.map((v) => <button key={v.deal_id} type="button" onClick={() => onDeal("approve")} className="ag-card flex w-full items-center gap-3 p-3 text-left"><Verdict v={v.verdict} /><span className="min-w-0 flex-1 truncate text-sm font-medium">{v.title}</span></button>)}
        {m.scans?.map((s) => <ScanCard key={s.since} scan={s} busy={busy} onMoved={onScanMoved} onAssess={onAssess} onSee={() => onDeal("approve")} />)}
        {m.folders?.map((f) => <div key={f.opportunity_id} className="ag-card flex flex-wrap items-center gap-3 p-3"><FolderOpen className="h-5 w-5 shrink-0 text-[var(--glow)]" /><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{f.id_number ?? "Deal folder"}</p><p className="truncate text-xs text-muted-foreground">{f.deal}</p></div><button type="button" className="cal-pill" onClick={() => onFolder({ id: f.opportunity_id, title: f.deal })}>Open folder</button></div>)}
        {m.documents?.map((d) => <DocCard key={d.id ?? d.title} d={d} />)}
        {m.proposals?.map((p) => <div key={p.id} className={cn("ag-step rounded-xl border p-3", (!p.state || p.state === "pending") && "ag-step-ask")}><p className="text-sm font-medium">{p.summary}</p>
          {(!p.state || p.state === "pending") && <div className="mt-2.5 flex gap-2"><button type="button" className="cal-pill cal-pill-primary" disabled={busy} onClick={() => onProposal(p, "confirm")}><Check className="h-3.5 w-3.5" />Confirm</button><button type="button" className="cal-pill" disabled={busy} onClick={() => onProposal(p, "dismiss")}>Dismiss</button></div>}
          {p.state === "running" && <p className="mt-1 flex items-center gap-2 text-xs"><Loader2 className="h-3.5 w-3.5 animate-spin" />Working</p>}
          {p.state === "done" && <p className="mt-1 text-xs text-[hsl(var(--good))]">Done</p>}{p.state === "failed" && <p className="mt-1 break-words text-xs text-[hsl(var(--bad))]">Failed: {p.outcome}</p>}{p.state === "dismissed" && <p className="mt-1 text-xs text-muted-foreground">Dismissed</p>}</div>)}
      </div>
    </div>
  );
}

/** Follows a scan the agent started, then offers to judge what it brought back. Nothing is assessed until you press the button. */
function ScanCard({ scan, busy, onMoved, onAssess, onSee }: { scan: Scan; busy: boolean; onMoved: () => void; onAssess: () => void; onSee: () => void }) {
  const [run, setRun] = useState<Run | null | undefined>(undefined), old = Date.now() - Date.parse(scan.since) > 20 * 60_000, over = !!run && run.status !== "running";
  useEffect(() => {
    if (over) return;
    let off = false;
    const look = async () => { const r = (await runsSince(scan.since)).filter((x) => x.source === "opportunity-research").pop() ?? null; if (off) return; setRun(r); if (r) onMoved(); };
    void look(); if (old) return () => { off = true; };
    const t = setInterval(look, 8000); return () => { off = true; clearInterval(t); };
  }, [scan.since, over, old, onMoved]);
  const n = run?.records_new ?? run?.records_staged ?? 0;
  const line = run === undefined ? "Checking" : !run || run.status === "running" ? (old ? "This scan didn't report back. Check Sources for recent runs." : "Scanning now. This takes a few minutes.") : run.status === "failed" ? "The scan failed. Sources shows the reason." : `${n} new deal${n === 1 ? "" : "s"} from ${run.records_fetched ?? 0} listings read.`;
  return (
    <div className="ag-card flex flex-wrap items-center gap-3 p-3">{!over && !old ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[var(--glow)]" /> : <Radar className="h-5 w-5 shrink-0 text-[var(--glow)]" />}
      <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{scan.categories.map(categoryName).join(", ")}</p><p className="text-xs text-muted-foreground">{line}</p></div>
      {over && n > 0 && <div className="flex gap-2"><button type="button" className="cal-pill" onClick={onSee}>See deals</button><button type="button" className="cal-pill cal-pill-primary" disabled={busy} onClick={onAssess}>Assess the best 3</button></div>}
    </div>
  );
}

const DocCard = ({ d }: { d: AgentDoc }) => (
  <div className="ag-card flex flex-wrap items-center gap-3 p-3"><FileText className="h-5 w-5 shrink-0 text-[var(--glow)]" />
    <div className="min-w-[9rem] flex-1"><p className="text-sm font-semibold">{d.title}</p><p className="text-xs capitalize text-muted-foreground">{d.kind.replace(/_/g, " ")}{d.created_at ? `, ${new Date(d.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : ""}</p></div>
    <div className="flex gap-2">{d.files.map((f) => <button key={f.path} type="button" className="cal-pill" title={fileSize(f.bytes)} onClick={() => downloadDealFile(f).catch((e) => toast.error((e as Error).message))}><Download className="h-3.5 w-3.5" />{fileKind(f.kind)}</button>)}</div></div>
);
