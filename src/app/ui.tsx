import type { ReactNode } from "react";
import { ChevronRight, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { isNativeApp, openExternal, tapFeedback } from "@/lib/native";
import type { Section } from "./legal";

export const Screen = ({ children }: { children: ReactNode }) => <div className="fp-in mx-auto w-full max-w-3xl md:max-w-5xl space-y-7 px-4 py-5 md:py-8">{children}</div>;
export const Title = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => <div><h1 className="display text-3xl font-bold">{children}</h1>{sub && <p className="mt-1 text-muted-foreground">{sub}</p>}</div>;
export const Heading = ({ children, to, more }: { children: ReactNode; to?: string; more?: string }) => (
  <div className="mb-3 flex items-baseline justify-between gap-3"><h2 className="display text-xl font-semibold">{children}</h2>{to && <Link to={to} className="-my-3 py-3 text-sm font-medium text-primary">{more ?? "See all"}</Link>}</div>
);
export const Caution = ({ children }: { children: ReactNode }) => <p className="rounded-2xl border border-amber-300/30 bg-amber-300/10 px-4 py-3 text-sm leading-relaxed text-amber-100">{children}</p>;

export const Group = ({ title, children, note }: { title?: string; children: ReactNode; note?: ReactNode }) => (
  <section>
    {title && <Heading>{title}</Heading>}
    <div className="fp-card divide-y divide-white/[0.07] overflow-hidden">{children}</div>
    {note && <p className="mt-2 text-sm text-muted-foreground">{note}</p>}
  </section>
);

const ROW = "flex min-h-16 w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-white/[0.03] active:bg-white/[0.07]";
/** One line in a list: opens a screen, an outside address, or runs something. */
export function Row({ to, href, onClick, icon: Icon, label, detail, danger, disabled }: { to?: string; href?: string; onClick?: () => void; icon?: any; label: string; detail?: ReactNode; danger?: boolean; disabled?: boolean }) {
  const inside = <>
    {Icon && <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${danger ? "bg-destructive/15 text-destructive" : "bg-primary/15 text-primary"}`}><Icon className="h-5 w-5" /></span>}
    <span className="min-w-0 flex-1"><span className={`block font-medium ${danger ? "text-destructive" : ""}`}>{label}</span>{detail && <span className="block text-sm text-muted-foreground">{detail}</span>}</span>
    {to && <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-muted-foreground" />}
    {href && /^https/.test(href) && <ExternalLink aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />}
  </>;
  if (to) return <Link to={to} onClick={tapFeedback} className={ROW}>{inside}</Link>;
  if (href) return <a href={href} target={/^https/.test(href) ? "_blank" : undefined} rel="noreferrer" onClick={(e) => { if (isNativeApp) { e.preventDefault(); void openExternal(href); } }} className={ROW}>{inside}</a>;
  return <button type="button" disabled={disabled} onClick={() => { tapFeedback(); onClick?.(); }} className={`${ROW} disabled:opacity-60`}>{inside}</button>;
}

/** A row of choices with one on. */
export function Choices<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[] }) {
  return <div role="group" aria-label={label} className="fp-scroll !gap-2">{options.map(([id, text]) => (
    <button key={id} type="button" aria-pressed={value === id} onClick={() => { tapFeedback(); onChange(id); }} className={`fp-press min-h-11 whitespace-nowrap rounded-full px-4 text-sm font-semibold ${value === id ? "bg-primary text-primary-foreground" : "bg-white/[0.07] text-foreground"}`}>{text}</button>))}</div>;
}

export const Sections = ({ items }: { items: Section[] }) => (
  <div className="space-y-3">{items.map((s) => (
    <section key={s.title} className="fp-card p-5"><h2 className="display text-lg font-semibold">{s.title}</h2>{s.text.map((t) => <p key={t} className="mt-2 leading-relaxed text-foreground/85">{t}</p>)}</section>
  ))}</div>
);

export const Loading = ({ label = "Loading" }: { label?: string }) => <div role="status" aria-label={label} className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-white/[0.06]" />)}</div>;
export const Problem = ({ text, retry }: { text: string; retry: () => void }) => (
  <div role="alert" className="fp-card p-5"><p>{text}</p><button type="button" onClick={retry} className="mt-2 min-h-11 font-medium text-primary">Try again</button></div>
);
export const Empty = ({ icon: Icon, title, children }: { icon: any; title: string; children?: ReactNode }) => (
  <div className="fp-card flex flex-col items-center px-6 py-10 text-center"><span aria-hidden="true" className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary"><Icon className="h-7 w-7" /></span><p className="display text-lg font-semibold">{title}</p>{children && <div className="mt-1.5 max-w-sm text-muted-foreground">{children}</div>}</div>
);
