import { BookOpen } from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import { GUIDES } from "../guides";
import { Group, Row, Screen, Sections, Title } from "../ui";
import { GUIDE_ICON } from "./Home";

export default function Learn() {
  return (
    <Screen><Title sub="Short guides in plain words. They work without a connection.">Learn</Title>
      <ul className="grid gap-3 sm:grid-cols-2">{GUIDES.map((g) => { const Icon = GUIDE_ICON[g.id] ?? BookOpen; return (
        <li key={g.id}><Link to={`/learn/${g.id}`} className="fp-card fp-press flex h-full items-center gap-4 p-5 sm:flex-col sm:items-start"><span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary"><Icon className="h-6 w-6" /></span><span><span className="display block text-lg font-semibold leading-snug">{g.title}</span><span className="mt-1 block text-sm text-muted-foreground">{g.summary}</span></span></Link></li>); })}</ul>
      <p className="text-sm text-muted-foreground">These guides are general information, not advice.</p></Screen>
  );
}
export function GuidePage() {
  const { id } = useParams(), i = GUIDES.findIndex((x) => x.id === id), g = GUIDES[i];
  if (!g) return <Navigate to="/learn" replace />;
  const next = GUIDES[(i + 1) % GUIDES.length];
  return <Screen><Title sub={g.summary}>{g.title}</Title><Sections items={g.sections} /><Group title="Next"><Row to={`/learn/${next.id}`} label={next.title} detail={next.summary} /></Group></Screen>;
}
