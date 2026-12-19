import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buyPremium, openInTab, openPremium, pounds, type PremiumList, type PremiumReport } from "@/lib/premiumReports";

const factsOf = (r: PremiumReport) => [
  r.category, r.page_count ? `${r.page_count} pages` : "", r.author_name,
  r.report_date ? new Date(r.report_date).toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : "",
].filter(Boolean).join(" · ");

function Cover({ report, className = "" }: { report: PremiumReport; className?: string }) {
  return report.cover_url
    ? <img src={report.cover_url} alt="" loading="lazy" className={`rounded-md border border-slate-200 object-cover ${className}`} />
    : <span className={`flex items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-slate-400 ${className}`}><FileText className="h-6 w-6" /></span>;
}

/** Reports sold one at a time. Subscribers pay less, and the price they pay is worked out on the server. */
export function PremiumReports({ data, paidId, onSignIn, onChanged }: { data: PremiumList; paidId?: string | null; onSignIn: () => void; onChanged: () => void }) {
  const { reports, viewer } = data;
  const [openId, setOpenId] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [link, setLink] = useState<{ id: string; url: string } | null>(null);
  const chosen = reports.find((r) => r.id === openId) ?? null;
  const paid = reports.find((r) => r.id === paidId);
  const thanked = useRef(false);
  useEffect(() => {
    if (paid?.owned && !thanked.current) { thanked.current = true; toast.success(`Payment received. ${paid.title} is ready to open.`); }
  }, [paid]);

  const run = async (id: string, getUrl: () => Promise<string | undefined>) => {
    setBusy(id); setLink(null);
    try {
      const blocked = await openInTab(getUrl);
      if (blocked) setLink({ id, url: blocked });
    } catch (e) { toast.error((e as Error).message); }
    setBusy(null);
  };
  const read = (r: PremiumReport) => run(r.id, async () => (await openPremium(r.id)).url);
  const buy = (r: PremiumReport) => run(r.id, async () => {
    const result = await buyPremium(r.id);
    if (result.owned) { toast.success("You already own this report."); onChanged(); }
    return result.url;
  });
  const show = (r: PremiumReport) => { setOpenId(r.id); setAgreed(false); setLink(null); };
  const price = (r: PremiumReport) => r.owned ? <span className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700"><Check className="h-4 w-4" /> Yours</span> : (
    <span className="text-sm text-slate-600">
      <span className="text-base font-semibold text-slate-900">{pounds(r.your_price_pence)}</span>{" "}
      {viewer.subscriber ? <><s>{pounds(r.price_pence)}</s> with your subscription</> : <>or {pounds(r.subscriber_price_pence)} for subscribers</>}
    </span>
  );
  const fallback = (r: PremiumReport) => link?.id === r.id && <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-amber-700 underline underline-offset-2">Your browser blocked the new tab. Press here to carry on.</a>;

  return (
    <div>
      <p className="mb-5 text-sm text-slate-600">In-depth reports you buy one at a time. You don't need a subscription, but subscribers pay less.</p>
      {paid && !paid.owned && (
        <p role="status" className="mb-5 flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {viewer.signed_in ? "We're waiting for your payment to be confirmed." : "Sign in with the account you paid with to open your report."}
          <button type="button" onClick={viewer.signed_in ? onChanged : onSignIn} className="font-semibold underline underline-offset-2">{viewer.signed_in ? "Check again" : "Sign in"}</button>
        </p>
      )}
      <ul className="grid gap-4 lg:grid-cols-2">
        {reports.map((r) => (
          <li key={r.id} className="flex gap-4 rounded-xl border border-slate-200 bg-white p-4">
            <Cover report={r} className="h-28 w-20 shrink-0" />
            <div className="flex min-w-0 flex-1 flex-col">
              <h2 className="line-clamp-2 font-semibold leading-snug text-slate-900">{r.title}</h2>
              <p className="mt-1 text-xs text-slate-500">{factsOf(r)}</p>
              <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{r.summary}</p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                {price(r)}
                {r.can_open
                  ? <Button size="sm" disabled={busy === r.id} onClick={() => read(r)}>{busy === r.id && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}Open report</Button>
                  : <Button size="sm" variant="outline" onClick={() => show(r)}>See what's inside</Button>}
              </div>
              {!openId && fallback(r)}
            </div>
          </li>
        ))}
      </ul>

      <Dialog open={!!chosen} onOpenChange={(v) => !v && setOpenId(null)}>
        {chosen && (
          <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto bg-white text-slate-900">
            <DialogHeader className="text-left">
              <DialogTitle className="pr-6 leading-snug">{chosen.title}</DialogTitle>
              <DialogDescription>{factsOf(chosen)}</DialogDescription>
            </DialogHeader>
            <div className="flex gap-4">
              <Cover report={chosen} className="hidden h-40 w-28 shrink-0 sm:flex" />
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{chosen.summary}</p>
            </div>
            {chosen.contents.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold">What's inside</h3>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                  {chosen.contents.map((c) => <li key={c} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{c}</li>)}
                </ul>
              </div>
            )}
            <div className="space-y-3 border-t border-slate-200 pt-4">
              {price(chosen)}
              {!chosen.can_open && !viewer.subscriber && (
                <p className="text-sm text-slate-600">
                  <Link to="/pricing?from=research" className="font-medium text-amber-700 underline underline-offset-2">Subscribe first</Link> and this report is {chosen.subscriber_discount_percent}% off.
                </p>
              )}
              {chosen.can_open ? (
                <Button className="w-full" disabled={!!busy} onClick={() => read(chosen)}>Open report</Button>
              ) : viewer.signed_in ? (
                <>
                  <label className="flex items-start gap-2.5 text-sm text-slate-700">
                    <Checkbox checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} className="mt-0.5" />
                    I'd like the report straight away, and I understand that this means I lose my 14-day right to cancel.
                  </label>
                  <Button className="w-full" disabled={!agreed || !!busy} onClick={() => buy(chosen)}>
                    {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Buy for {pounds(chosen.your_price_pence)}
                  </Button>
                  <p className="text-center text-xs text-slate-500">You pay on Stripe's page in a new tab. Your report is then ready here.</p>
                </>
              ) : (
                <Button className="w-full" onClick={() => { setOpenId(null); onSignIn(); }}>Sign in to buy</Button>
              )}
              {fallback(chosen)}
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
