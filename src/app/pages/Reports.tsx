import { useEffect, useMemo, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { Bookmark, FileText, LockOpen, Search } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { coverPalette, hash } from "@/components/research/ReportCover";
import { isNativeApp, openExternal } from "@/lib/native";
import { historicalNotice, isHistorical, plainScoreLabel } from "@/lib/reportWording";
import { isNew, loadBookmarks, markRead, reportDate, saveBookmarks, useFullReport, useResearchList, type PromotedReport } from "@/lib/researchFeed";
import { RISK_LINE } from "../legal";
import { useOpened, useSent } from "../sends";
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

/** A drawn cover: the report's own colours and a pattern that is always the same for that report. */
function Cover({ r, className = "" }: { r: PromotedReport; className?: string }) {
  const key = r.ticker || r.title, [from, to] = coverPalette(key), n = hash(key), mark = (r.ticker || r.title).slice(0, 5).toUpperCase();
  return (
    <span aria-hidden="true" className={`relative block overflow-hidden ${className}`} style={{ background: `radial-gradient(110% 90% at 90% 0%, ${to}, transparent 62%), linear-gradient(150deg, ${from}, #071022 90%)` }}>
      <svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" fill="none" stroke="#fff">
        {[0, 1, 2, 3, 4].map((i) => <path key={i} strokeOpacity={0.09 + i * 0.05} strokeWidth="1.4" d={`M-10 ${150 - i * 17}C${40 + (n % 30)} ${80 + ((n >> 3) % 60) - i * 14} ${95 + ((n >> 5) % 35)} ${190 - ((n >> 7) % 70) - i * 14} 210 ${70 + ((n >> 9) % 40) - i * 17}`} />)}
      </svg>
      <span className="display absolute bottom-3 left-3.5 text-2xl font-bold text-white drop-shadow">{mark}</span>
    </span>
  );
}

/** Shown on the web only: the app stores don't allow a phone app to point to payments elsewhere. */
const Membership = ({ count }: { count: number }) => (isNativeApp || !count ? null : <Group title="More research"><Row to="/pricing?from=research" icon={LockOpen} label="See membership" detail={`${count} more ${count === 1 ? "report comes" : "reports come"} with full membership`} /></Group>);

/** Everything this member can read, in one place. */
function Library() {
  const crypto = useResearchList("crypto"), stock = useResearchList("stock"), progress = useProgress();
  const [query, setQuery] = useState(""), [shelf, setShelf] = useState<Shelf>("all"), [shown, setShown] = useState(20);
  const all = useMemo(() => [...(crypto.data ?? []), ...(stock.data ?? [])].filter((r) => !r.locked).sort((a, b) => +arrived(b) - +arrived(a)), [crypto.data, stock.data]);
  const closed = [...(crypto.data ?? []), ...(stock.data ?? [])].filter((r) => r.locked).length;
  const marks = loadBookmarks(), part = (id: string) => progress[id]?.part ?? 0, q = query.trim().toLowerCase();
  const on: Record<Shelf, (r: PromotedReport) => boolean> = { all: () => true, crypto: (r) => r.asset_type === "crypto", stock: (r) => r.asset_type === "stock", saved: (r) => marks.includes(r.id), unread: (r) => !progress[r.id], done: (r) => part(r.id) >= FINISHED };
  const found = all.filter((r) => on[shelf](r) && (!q || `${r.title} ${r.ticker ?? ""} ${(r.ai_tags ?? []).join(" ")}`.toLowerCase().includes(q)));
  const started = all.filter((r) => progress[r.id] && part(r.id) < FINISHED).sort((a, b) => progress[b.id].at - progress[a.id].at).slice(0, 8);
  const plain = shelf === "all" && !q, top = plain ? found[0] : undefined, rest = top ? found.slice(1) : found;
  if (crypto.isLoading || stock.isLoading) return <Screen><Title>Reports</Title><Loading label="Loading your reports" /></Screen>;
  if (!all.length && (crypto.isError || stock.isError)) return <Screen><Title>Reports</Title><Problem text="Your reports couldn't be loaded." retry={() => { void crypto.refetch(); void stock.refetch(); }} /></Screen>;
  if (!all.length) return <Screen><Title>Reports</Title><Empty icon={FileText} title="No reports yet">Reports in your account will appear here.</Empty><Membership count={closed} /></Screen>;
  return (
    <Screen>
      <Title sub={`${all.length} ${all.length === 1 ? "report" : "reports"} in your account`}>Reports</Title>
      <div className="space-y-3"><div className="relative"><Search aria-hidden="true" className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" /><Input type="search" aria-label="Search your reports" placeholder="Search your reports" className="h-12 rounded-full border-white/10 bg-white/[0.06] pl-12 text-base" value={query} onChange={(e) => { setQuery(e.target.value); setShown(20); }} /></div>
        <Choices label="Shelf" value={shelf} onChange={(v) => { setShelf(v); setShown(20); }} options={SHELVES.filter(([k]) => k !== "stock" || all.some(on.stock))} /></div>
      {top && <Link to={`${PATH}?report=${top.id}`} className="fp-card fp-press block overflow-hidden"><Cover r={top} className="h-44" />
        <span className="block p-5"><span className="text-sm text-primary">{top.sent_at ? "Sent to you" : fresh(top) ? "New" : "Latest"}</span><span className="display mt-1 block text-xl font-semibold leading-snug">{top.title}</span><span className="mt-2 block text-sm text-muted-foreground">{day(reportDate(top))}</span></span></Link>}
      {plain && started.length > 0 && <section><Heading>Carry on reading</Heading><ul className="fp-scroll">{started.map((r) => (
        <li key={r.id}><Link to={`${PATH}?report=${r.id}`} className="fp-card fp-press block w-40 overflow-hidden"><Cover r={r} className="h-24" /><span className="block h-1 bg-white/10"><span className="block h-1 bg-primary" style={{ width: `${Math.max(4, part(r.id) * 100)}%` }} /></span><span className="line-clamp-2 block min-h-[3.75rem] p-3 text-sm font-medium leading-snug">{r.title}</span></Link></li>))}</ul></section>}
      <section>{plain && <Heading>All reports</Heading>}
        {found.length ? <ul className="fp-card divide-y divide-white/[0.07] overflow-hidden">{rest.slice(0, shown).map((r) => (
          <li key={r.id}><Link to={`${PATH}?report=${r.id}`} className="flex items-center gap-4 p-3 active:bg-white/[0.07]"><Cover r={r} className="h-20 w-16 shrink-0 rounded-xl [&_.display]:bottom-1.5 [&_.display]:left-2 [&_.display]:text-xs" />
            <span className="min-w-0 flex-1"><span className="line-clamp-2 block font-semibold leading-snug">{r.title}</span><span className="mt-1 block text-sm text-muted-foreground">{day(reportDate(r))}{isHistorical(reportDate(r)) ? ", historical" : ""}</span>
              <span className="mt-1 block text-sm">{part(r.id) >= FINISHED ? <span className="text-emerald-300">Finished</span> : progress[r.id] ? <span className="text-primary">{Math.max(1, Math.round(part(r.id) * 100))}% read</span> : fresh(r) ? <span className="text-primary">{r.sent_at ? "Sent to you" : "New"}</span> : null}</span></span>
            {marks.includes(r.id) && <Bookmark aria-label="Saved" className="h-5 w-5 shrink-0 fill-primary text-primary" />}</Link></li>))}</ul>
          : <Empty icon={shelf === "saved" ? Bookmark : FileText} title={q ? "No reports match" : { saved: "Nothing saved yet", unread: "You've opened them all", done: "None finished yet", all: "", crypto: "No crypto reports", stock: "No company reports" }[shelf]}>{shelf === "saved" && !q ? "Tap the bookmark inside a report to keep it here." : null}</Empty>}
        {rest.length > shown && <Button variant="outline" className="mt-4 h-12 w-full" onClick={() => setShown((n) => n + 20)}>Show more</Button>}</section>
      <Membership count={closed} />
    </Screen>
  );
}

function Reader({ id }: { id: string }) {
  const crypto = useResearchList("crypto"), stock = useResearchList("stock"), full = useFullReport(id), [saved, setSaved] = useState(() => loadBookmarks().includes(id));
  const listed = [...(crypto.data ?? []), ...(stock.data ?? [])].find((x) => x.id === id), r = { ...listed, ...(full.data ?? {}) } as PromotedReport;
  const clean = useMemo(() => {
    const pages = full.data?.pages?.length ? full.data.pages : full.data?.html_content ? [{ title: "", html: full.data.html_content }] : [];
    return pages.map((p) => ({ title: p.title, html: plainScoreLabel(DOMPurify.sanitize(p.html ?? "", { FORBID_TAGS: ["style", "form", "input", "button", "iframe"] })) }));
  }, [full.data]);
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
      clearTimeout(timer); timer = window.setTimeout(() => saveProgress(id, part), 300);
    };
    look(); main.addEventListener("scroll", look, { passive: true });
    return () => { clearTimeout(timer); main.removeEventListener("scroll", look); };
  }, [id, readable]);
  if (full.isLoading) return <Screen><Loading label="Opening the report" /></Screen>;
  if (full.isError) return <Screen><Problem text="This report couldn't be opened." retry={() => void full.refetch()} /></Screen>;
  if (!readable) return <Screen><Empty icon={FileText} title="This report isn't in your account"><Link to={PATH} className="text-primary">See your reports</Link></Empty><Membership count={r.locked ? 1 : 0} /></Screen>;
  const date = reportDate(r), toggle = () => { const all = loadBookmarks(); saveBookmarks(saved ? all.filter((x) => x !== id) : [...all, id]); setSaved(!saved); };
  return (
    <>
      <span aria-hidden="true" className="sticky top-0 z-10 block h-1 bg-white/5"><span ref={bar} className="block h-1 origin-left scale-x-0 bg-primary" /></span>
      <Cover r={r} className="h-40 md:h-52" />
      <Screen>
        <div className="flex items-start justify-between gap-3"><div><h1 className="display text-2xl font-bold leading-tight md:text-3xl">{r.title}</h1><p className="mt-2 text-sm text-muted-foreground">{day(date)}</p></div>
          <button type="button" aria-pressed={saved} aria-label="Save this report" onClick={toggle} className="fp-card fp-press flex h-12 w-12 shrink-0 items-center justify-center"><Bookmark className={`h-5 w-5 ${saved ? "fill-primary text-primary" : ""}`} /></button></div>
        {given[0]?.body && <p className="fp-card whitespace-pre-line p-4 text-sm leading-relaxed"><span className="block font-semibold text-primary">Sent to you on {day(new Date(given[0].created_at))}</span>{given[0].body}</p>}
        <Caution>{isHistorical(date) ? `${historicalNotice(day(date))} ` : ""}{RISK_LINE}</Caution>
        <div ref={body} className="select-text" onClick={(e) => {
          const href = (e.target as HTMLElement).closest("a")?.getAttribute("href") ?? "";
          if (!/^https?:/.test(href)) return;
          e.preventDefault(); if (isNativeApp) void openExternal(href); else window.open(href, "_blank", "noopener");
        }}>{clean.map((p, i) => <section key={i} className="mb-10">{p.title && <h2 className="display mb-3 text-xl font-bold">{p.title}</h2>}<div className="cryptonary-article overflow-x-auto break-words" dangerouslySetInnerHTML={{ __html: p.html }} /></section>)}</div>
      </Screen>
    </>
  );
}
