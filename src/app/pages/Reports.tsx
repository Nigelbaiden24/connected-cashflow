import { useEffect, useMemo, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { Bookmark, ChevronDown, FileText, LayoutGrid, List, LockOpen, Search, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isNativeApp, openExternal } from "@/lib/native";
import { historicalNotice, isHistorical, plainScoreLabel } from "@/lib/reportWording";
import { isNew, loadBookmarks, markRead, reportDate, saveBookmarks, useFullReport, useResearchList, type PromotedReport } from "@/lib/researchFeed";
import { RISK_LINE } from "../legal";
import { useOpened, useSent } from "../sends";
import { CoverArt, coverOf } from "../ReportArt";
import { layOut, type Figure } from "../reportLayout";
import { FINISHED, saveProgress, useProgress } from "../reading";
import { Caution, Choices, Empty, Group, Heading, Loading, Problem, Row, Screen, Title } from "../ui";

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const PATH = "/investor/crypto-research";
/** A report sent to the member counts from the day it was sent. */
const arrived = (r: PromotedReport) => (r.sent_at ? new Date(r.sent_at) : reportDate(r)), fresh = (r: PromotedReport) => (r.sent_at ? Date.now() - +arrived(r) < 7 * 86_400_000 : isNew(r));
type Shelf = "all" | "crypto" | "stock" | "saved" | "unread" | "done";
const SHELVES = [["all", "All"], ["crypto", "Crypto"], ["stock", "Companies"], ["saved", "Saved"], ["unread", "Not read"], ["done", "Finished"]] as const;

export default function Reports() {
  const [params] = useSearchParams(), id = params.get("report");
  return id ? <Reader key={id} id={id} /> : <Library />;
}

/** A whole cover: picture, subject and title, as it looks in the grid. */
function Cover({ r, mark, saved, part }: { r: PromotedReport; mark: string | null; saved: boolean; part: number }) {
  const { label, accent } = coverOf(r), date = reportDate(r);
  return (
    <span className="relative flex aspect-[5/7] flex-col justify-between overflow-hidden rounded-xl border border-white/10 p-2 sm:p-3">
      <CoverArt r={r} />
      <span className="relative flex items-start justify-between gap-1"><span className="rounded-[5px] bg-[#081120]/80 px-1.5 py-0.5 text-[11px] font-semibold leading-4" style={{ color: accent }}>{label}</span>
        {saved && <Bookmark aria-hidden="true" className="h-4 w-4 fill-white text-white" />}</span>
      <span className="relative block"><span className="line-clamp-4 block text-[12px] font-semibold leading-[1.22] text-white sm:text-sm sm:leading-tight">{r.title}</span>
        <span className="mt-1 block text-[11px] leading-4 text-white/70">{mark ? <span className="font-semibold text-primary">{mark}</span> : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: isHistorical(date) ? "2-digit" : undefined })}</span></span>
      {part > 0 && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] bg-white/15"><span className="block h-full bg-primary" style={{ width: `${Math.max(5, part * 100)}%` }} /></span>}
    </span>
  );
}
const Thumb = ({ r, className }: { r: PromotedReport; className: string }) => <span className={`relative block overflow-hidden ${className}`}><CoverArt r={r} /><span aria-hidden="true" className="absolute bottom-1.5 left-2 text-[11px] font-semibold text-white">{coverOf(r).label}</span></span>;

/** Shown on the web only: the app stores don't allow a phone app to point to payments elsewhere. */
const Membership = ({ count }: { count: number }) => (isNativeApp || !count ? null : <Group title="More research"><Row to="/pricing?from=research" icon={LockOpen} label="See membership" detail={`${count} more ${count === 1 ? "report comes" : "reports come"} with full membership`} /></Group>);

const VIEW = "fp-report-view";
const savedView = (): "grid" | "list" => { try { return localStorage.getItem(VIEW) === "list" ? "list" : "grid"; } catch { return "grid"; } };
const TOOL = "fp-press flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.07]";

/** Everything this member can read, in one place: covers three across, nine at a time, or a list if they prefer it. */
function Library() {
  const crypto = useResearchList("crypto"), stock = useResearchList("stock"), progress = useProgress();
  const [query, setQuery] = useState(""), [finding, setFinding] = useState(false), [shelf, setShelf] = useState<Shelf>("all"), [view, setView] = useState(savedView);
  const [step] = useState(() => (window.matchMedia?.("(min-width: 768px)").matches ? 18 : 9)), [shown, setShown] = useState(step);
  const all = useMemo(() => [...(crypto.data ?? []), ...(stock.data ?? [])].filter((r) => !r.locked).sort((a, b) => +arrived(b) - +arrived(a)), [crypto.data, stock.data]);
  const closed = [...(crypto.data ?? []), ...(stock.data ?? [])].filter((r) => r.locked).length;
  const marks = loadBookmarks(), part = (id: string) => progress[id]?.part ?? 0, q = query.trim().toLowerCase();
  const on: Record<Shelf, (r: PromotedReport) => boolean> = { all: () => true, crypto: (r) => r.asset_type === "crypto", stock: (r) => r.asset_type === "stock", saved: (r) => marks.includes(r.id), unread: (r) => !progress[r.id], done: (r) => part(r.id) >= FINISHED };
  const found = all.filter((r) => on[shelf](r) && (!q || `${r.title} ${r.ticker ?? ""} ${(r.ai_tags ?? []).join(" ")}`.toLowerCase().includes(q)));
  const started = all.filter((r) => progress[r.id] && part(r.id) < FINISHED).sort((a, b) => progress[b.id].at - progress[a.id].at).slice(0, 8);
  const state = (r: PromotedReport) => (part(r.id) >= FINISHED ? "Finished" : progress[r.id] ? `${Math.max(1, Math.round(part(r.id) * 100))}% read` : fresh(r) ? (r.sent_at ? "Sent to you" : "New") : null);
  const choose = (v: "grid" | "list") => { setView(v); try { localStorage.setItem(VIEW, v); } catch { /* storage unavailable */ } };
  if (crypto.isLoading || stock.isLoading) return <Screen><Title>Reports</Title><Loading label="Loading your reports" /></Screen>;
  if (!all.length && (crypto.isError || stock.isError)) return <Screen><Title>Reports</Title><Problem text="Your reports couldn't be loaded." retry={() => { void crypto.refetch(); void stock.refetch(); }} /></Screen>;
  if (!all.length) return <Screen><Title>Reports</Title><Empty icon={FileText} title="No reports yet">Reports in your account will appear here.</Empty><Membership count={closed} /></Screen>;
  const next = view === "grid" ? "list" : "grid", Next = view === "grid" ? List : LayoutGrid;
  return (
    <Screen>
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3"><h1 className="display text-3xl font-bold">Reports</h1><div className="flex gap-2">
          <button type="button" aria-expanded={finding} aria-label={finding ? "Close search" : "Search your reports"} className={TOOL} onClick={() => { setFinding(!finding); setQuery(""); setShown(step); }}>{finding ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}</button>
          <button type="button" aria-label={`Show as a ${next}`} className={TOOL} onClick={() => choose(next)}><Next className="h-5 w-5" /></button></div></div>
        {finding && <Input autoFocus type="search" aria-label="Search your reports" placeholder="Title, coin or subject" className="h-12 rounded-full border-white/10 bg-white/[0.06] px-5 text-base" value={query} onChange={(e) => { setQuery(e.target.value); setShown(step); }} />}
        <Choices label="Shelf" value={shelf} onChange={(v) => { setShelf(v); setShown(step); }} options={SHELVES.filter(([k]) => k !== "stock" || all.some(on.stock))} />
      </div>
      <section aria-label="Your reports" className="!mt-4">
        {!found.length ? <Empty icon={shelf === "saved" ? Bookmark : FileText} title={q ? "No reports match" : { saved: "Nothing saved yet", unread: "You've opened them all", done: "None finished yet", all: "", crypto: "No crypto reports", stock: "No company reports" }[shelf]}>{shelf === "saved" && !q ? "Tap the bookmark inside a report to keep it here." : null}</Empty>
          : view === "grid" ? <ul className="grid grid-cols-3 gap-2.5 md:grid-cols-6 md:gap-4">{found.slice(0, shown).map((r) => (
            <li key={r.id}><Link to={`${PATH}?report=${r.id}`} aria-label={[r.title, day(reportDate(r)), state(r), marks.includes(r.id) && "Saved"].filter(Boolean).join(", ")} className="fp-press block rounded-xl"><Cover r={r} mark={state(r)} saved={marks.includes(r.id)} part={part(r.id)} /></Link></li>))}</ul>
          : <ul className="fp-card divide-y divide-white/[0.07] overflow-hidden">{found.slice(0, shown).map((r) => (
            <li key={r.id}><Link to={`${PATH}?report=${r.id}`} className="flex items-center gap-4 p-3 active:bg-white/[0.07]"><Thumb r={r} className="h-20 w-16 shrink-0 rounded-lg" />
              <span className="min-w-0 flex-1"><span className="line-clamp-2 block font-semibold leading-snug">{r.title}</span><span className="mt-1 block text-sm text-muted-foreground">{day(reportDate(r))}{isHistorical(reportDate(r)) ? ", historical" : ""}</span>{state(r) && <span className="mt-1 block text-sm text-primary">{state(r)}</span>}</span>
              {marks.includes(r.id) && <Bookmark aria-label="Saved" className="h-5 w-5 shrink-0 fill-primary text-primary" />}</Link></li>))}</ul>}
        {found.length > shown && <Button variant="outline" className="mt-4 h-12 w-full" onClick={() => setShown((n) => n + step)}>Show {Math.min(step, found.length - shown)} more</Button>}
      </section>
      {shelf === "all" && !q && started.length > 0 && <section><Heading>Carry on reading</Heading><ul className="fp-scroll">{started.map((r) => (
        <li key={r.id}><Link to={`${PATH}?report=${r.id}`} className="fp-card fp-press flex w-72 items-center gap-3 p-2.5"><Thumb r={r} className="h-20 w-16 shrink-0 rounded-lg" /><span className="min-w-0"><span className="line-clamp-2 block text-sm font-semibold leading-snug">{r.title}</span><span className="mt-1 block text-sm text-primary">{state(r)}</span></span></Link></li>))}</ul></section>}
      <Membership count={closed} />
    </Screen>
  );
}

/** One key figure. A score out of five is also drawn, so it can be taken in at a glance. */
function KeyFigure({ label, value }: Figure) {
  const five = /^(\d(?:\.\d)?) \/ 5$/.exec(value);
  return <div className="min-w-0 bg-[#0d1a31] p-4"><dt className="text-[13px] text-muted-foreground">{label}</dt><dd className="mt-1 font-semibold leading-snug">{five ? `${five[1]} out of 5` : value}{five && <span aria-hidden="true" className="mt-2 flex gap-1">{[0, 1, 2, 3, 4].map((i) => <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15"><span className="block h-full bg-primary" style={{ width: `${Math.max(0, Math.min(1, Number(five[1]) - i)) * 100}%` }} /></span>)}</span>}</dd></div>;
}

function Reader({ id }: { id: string }) {
  const crypto = useResearchList("crypto"), stock = useResearchList("stock"), full = useFullReport(id), [saved, setSaved] = useState(() => loadBookmarks().includes(id));
  const listed = [...(crypto.data ?? []), ...(stock.data ?? [])].find((x) => x.id === id), r = { ...listed, ...(full.data ?? {}) } as PromotedReport;
  // Laid out first and cleaned last, so nothing reaches the screen without passing the cleaner.
  const laid = useMemo(() => {
    const x = layOut(full.data?.pages?.length ? full.data.pages : full.data?.html_content ? [{ title: "", html: full.data.html_content }] : []);
    return { ...x, parts: x.parts.map((p) => ({ title: p.title, html: plainScoreLabel(DOMPurify.sanitize(p.html, { FORBID_TAGS: ["style", "form", "input", "button", "iframe"] })) })) };
  }, [full.data]);
  const clean = laid.parts, [now, setNow] = useState(-1), [listing, setListing] = useState(false);
  const sent = useSent(), given = (sent.data ?? []).filter((s) => s.report_id === id), body = useRef<HTMLDivElement>(null), bar = useRef<HTMLSpanElement>(null), readable = clean.length > 0 && !r.locked;
  useOpened(readable ? given : []);
  useEffect(() => {
    const main = body.current?.closest("main"), text = body.current;
    if (!readable || !main || !text) return;
    markRead(id);
    let timer = 0;
    const look = () => {
      const end = text.offsetTop + text.offsetHeight - main.clientHeight, part = end <= 0 ? 1 : Math.max(0, Math.min(1, main.scrollTop / end));
      if (bar.current) bar.current.style.transform = `scaleX(${part})`;
      const line = main.getBoundingClientRect().top + 120; let current = -1; text.querySelectorAll(":scope > section").forEach((s, i) => { if (s.getBoundingClientRect().top <= line) current = i; }); setNow(current);
      clearTimeout(timer); timer = window.setTimeout(() => saveProgress(id, part), 300);
    };
    look(); main.addEventListener("scroll", look, { passive: true });
    return () => { clearTimeout(timer); main.removeEventListener("scroll", look); };
  }, [id, readable]);
  if (full.isLoading) return <Screen><Loading label="Opening the report" /></Screen>;
  if (full.isError) return <Screen><Problem text="This report couldn't be opened." retry={() => void full.refetch()} /></Screen>;
  if (!readable) return <Screen><Empty icon={FileText} title="This report isn't in your account"><Link to={PATH} className="text-primary">See your reports</Link></Empty><Membership count={r.locked ? 1 : 0} /></Screen>;
  const date = reportDate(r), toggle = () => { const all = loadBookmarks(); saveBookmarks(saved ? all.filter((x) => x !== id) : [...all, id]); setSaved(!saved); };
  const words = clean.reduce((n, p) => n + p.html.replace(/<[^>]+>/g, " ").split(/\s+/).length, 0), named = clean.map((p, i) => ({ title: p.title, i })).filter((p) => p.title), cover = coverOf(r);
  const jump = (i: number) => { setListing(false); const s = body.current?.querySelectorAll<HTMLElement>(":scope > section")[i]; s?.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); s?.focus({ preventScroll: true }); };
  const Contents = ({ className = "" }: { className?: string }) => <ol className={className}>{named.map((p, n) => <li key={p.i}><button type="button" aria-current={now === p.i ? "true" : undefined} onClick={() => jump(p.i)} className={`flex min-h-11 w-full gap-3 rounded-lg px-3 py-2.5 text-left text-sm leading-snug transition-colors hover:bg-white/[0.05] ${now === p.i ? "bg-primary/10 font-semibold text-primary" : "text-foreground/80"}`}><span className="w-4 shrink-0 tabular-nums text-muted-foreground">{n + 1}</span>{p.title}</button></li>)}</ol>;
  return (
    <>
      <div className="sticky top-0 z-20 bg-[#081120]">
        <span aria-hidden="true" className="block h-1 bg-white/5"><span ref={bar} className="block h-1 origin-left scale-x-0 bg-primary" /></span>
        {named.length > 1 && <div className="border-b border-white/10 lg:hidden"><button type="button" aria-expanded={listing} onClick={() => setListing(!listing)} className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left text-sm font-semibold"><span className="truncate">{clean[now]?.title || "In this report"}</span><span className="flex shrink-0 items-center gap-1 font-medium text-primary">Contents<ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${listing ? "rotate-180" : ""}`} /></span></button>
          {listing && <nav aria-label="Contents" className="absolute inset-x-0 top-full max-h-[60vh] overflow-y-auto border-b border-white/10 bg-[#081120] p-2 shadow-2xl"><Contents /></nav>}</div>}
      </div>
      <header className="relative overflow-hidden border-b border-white/10"><CoverArt r={r} wide />
        <div className="relative mx-auto w-full max-w-3xl px-4 pb-6 pt-28 md:max-w-5xl md:pb-9 md:pt-36">
          <p className="text-sm font-semibold" style={{ color: cover.accent }}>Research & Intelligence{r.ticker ? `, ${cover.label}` : ""}</p>
          <div className="mt-2 flex items-end justify-between gap-4"><h1 className="display max-w-[22ch] text-[1.75rem] font-bold leading-[1.12] md:text-4xl">{r.title}</h1>
            <button type="button" aria-pressed={saved} aria-label="Save this report" onClick={toggle} className="fp-press flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#081120]/70"><Bookmark className={`h-5 w-5 ${saved ? "fill-primary text-primary" : ""}`} /></button></div>
          <p className="mt-3 text-sm text-foreground/75">{day(date)}, {Math.max(1, Math.round(words / 220))} min read{laid.sources ? `, ${laid.sources} sources` : ""}</p>
        </div></header>
      <div className="mx-auto w-full max-w-3xl px-4 py-6 md:max-w-5xl lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12">
        <aside className="hidden lg:block">{named.length > 1 && <nav aria-label="Contents" className="sticky top-8"><Contents className="-ml-3" /></nav>}</aside>
        <div className="min-w-0 space-y-6">
          {given[0]?.body && <p className="fp-card whitespace-pre-line p-4 text-sm leading-relaxed"><span className="block font-semibold text-primary">Sent to you on {day(new Date(given[0].created_at))}</span>{given[0].body}</p>}
          {laid.figures.length > 0 && <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 [&>:last-child:nth-child(odd)]:col-span-2">{laid.figures.map((f) => <KeyFigure key={f.label} {...f} />)}</dl>}
          <Caution>{isHistorical(date) ? `${historicalNotice(day(date))} ` : ""}{RISK_LINE}</Caution>
          <div ref={body} className="select-text" onClick={(e) => {
            const href = (e.target as HTMLElement).closest("a")?.getAttribute("href") ?? "";
            if (!/^https?:/.test(href)) return;
            e.preventDefault(); if (isNativeApp) void openExternal(href); else window.open(href, "_blank", "noopener");
          }}>{clean.map((p, i) => <section key={i} tabIndex={-1} className="fp-part">{p.title && <h2 className="display">{p.title}</h2>}<div className="fp-report" dangerouslySetInnerHTML={{ __html: p.html }} /></section>)}</div>
        </div>
      </div>
    </>
  );
}
