import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, FolderPlus, Loader2, RefreshCw, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { DealFileRow } from "@/components/opportunities/DealFileRow";
import { loadAutomationJobs, setAutomationJob } from "@/lib/aiUsage";
import { addEvidence, createPackage, loadCompany, loadPackage, OUTSIDE_PAPERS, PACKAGE_JOB, removeEvidence, saveCompany, saveTerms, setReleased, type CompanyDetails, type DealFile, type DealPackage, type Terms } from "@/lib/dealPackages";

/** The one switch for automatic folders. It is the same job as in Admin > AI Usage > Automatic jobs. */
export function DealPackageSwitch() {
  const [on, setOn] = useState<boolean | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    loadAutomationJobs().then((jobs) => { const j = jobs.find((x) => x.jobname === PACKAGE_JOB); if (j) setOn(j.enabled); else setMissing(true); }).catch(() => setMissing(true));
  }, []);
  const change = async (next: boolean) => {
    setBusy(true);
    try { await setAutomationJob(PACKAGE_JOB, next); setOn(next); toast.success(next ? "New sourced deals will get a document folder." : "Automatic folders are off."); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="mt-4 flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
      <div>
        <Label htmlFor="deal-folders" className="text-sm font-medium text-slate-900">Create document folders automatically</Label>
        <p className="text-sm text-slate-500">{missing ? "Not set up yet. The deal folders database update needs to be applied." : "Each new sourced deal gets PDF, Word and Excel documents. Uses AI credits. You can always create a folder by hand."}</p>
      </div>
      <Switch id="deal-folders" checked={on === true} disabled={on === null || busy} onCheckedChange={change} />
    </div>
  );
}

export function DealPackageDialog({ deal, onClose }: { deal: { id: string; title: string } | null; onClose: () => void }) {
  return (
    <Dialog open={!!deal} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Document folder</DialogTitle>
          <DialogDescription>{deal?.title}</DialogDescription>
        </DialogHeader>
        {deal && <Folder key={deal.id} id={deal.id} />}
      </DialogContent>
    </Dialog>
  );
}

const STATE: Record<string, [string, string]> = {
  ready: ["Ready to check", "bg-emerald-50 text-emerald-800"], complete: ["Fill in details", "bg-blue-50 text-blue-800"],
  evidence: ["Needs the real document", "bg-amber-50 text-amber-900"], received: ["Document added", "bg-emerald-50 text-emerald-800"],
};
const stageText = (stage: string | null) => {
  const s = stage ?? "";
  if (s.startsWith("research")) return "Searching and reading the sources.";
  if (s.startsWith("write")) return "Checking the figures and writing the research.";
  if (s.startsWith("render")) return "Making the documents.";
  return "Packing the folder.";
};

type Field = [key: string, label: string, hint: string];
const COST_FIELDS: Field[] = [
  ["fee_pct", "Our fee, % of price", ""], ["fee_fixed", "Fixed part of our fee", ""], ["fee_vat_pct", "VAT on our fee, %", "Enter 0 if not VAT registered"], ["delivery", "Delivery and transit insurance", ""], ["other_buying", "Inspection, legal or other costs", ""],
  ["storage_year", "Storage each year", ""], ["insurance_year", "Insurance each year", ""], ["servicing_year", "Servicing each year", ""], ["selling_pct", "Cost to sell, % of sale price", "Such as auction commission"],
];
const DEAL_FIELDS: Field[] = [["seller_price", "Price agreed with the seller", "Only in the private seller file"], ["deposit", "Deposit", ""], ["hold_days", "Days held", ""], ["min_price", "Client's minimum resale price", ""]];
const GROWTH_FIELDS: Field[] = [["growth_low", "Low case, % a year", ""], ["growth_mid", "Middle case, % a year", ""], ["growth_high", "High case, % a year", ""]];
const COMPANY_FIELDS: Field[] = [["legal_name", "Legal name", ""], ["company_number", "Company number", ""], ["address", "Registered address", ""], ["email", "Contact email", ""], ["phone", "Phone", ""], ["vat_number", "VAT number", "Leave blank if not registered"], ["ico_number", "Data protection registration", ""]];

function NumberFields({ fields, value, onChange }: { fields: Field[]; value: Terms; onChange: (k: string, v: string) => void }) {
  return (
    <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
      {fields.map(([k, label, hint]) => (
        <div key={k}>
          <Label htmlFor={`t-${k}`} className="text-sm">{label}</Label>
          <Input id={`t-${k}`} type="number" inputMode="decimal" step="any" min={k.startsWith("growth") ? undefined : 0} value={value[k] ?? ""} onChange={(e) => onChange(k, e.target.value)} className="mt-1" aria-describedby={hint ? `h-${k}` : undefined} />
          {hint && <p id={`h-${k}`} className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
      ))}
    </div>
  );
}

function Figures({ pkg, onSaved, locked }: { pkg: DealPackage; onSaved: (rebuild: boolean) => Promise<void>; locked: boolean }) {
  const [v, setV] = useState<Terms>(pkg.terms);
  const [busy, setBusy] = useState(false);
  const set = (k: string, x: string) => setV((p) => ({ ...p, [k]: x }));
  const growth = GROWTH_FIELDS.filter(([k]) => String(v[k] ?? "") !== "").length;
  const save = async () => {
    if (growth === 1 || growth === 2) return toast.error("Enter all three cases, or leave all three blank.");
    if (growth === 3 && !String(v.growth_basis ?? "").trim()) return toast.error("Say what your cases are based on. Clients will see it.");
    const clean: Terms = {};
    for (const [k, x] of Object.entries(v)) { const t = String(x ?? "").trim(); if (t) clean[k] = ["growth_basis", "prepared_by"].includes(k) ? t : Number(t); }
    setBusy(true);
    try { await saveTerms(pkg.id, clean); await onSaved(pkg.researched); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">These go into the cost, returns, agreement and seller documents. Leave a box blank if you don't know yet: the documents will say it's to be confirmed.</p>
      <section className="space-y-3"><h3 className="text-sm font-semibold">Costs</h3><NumberFields fields={COST_FIELDS} value={v} onChange={set} /></section>
      <section className="space-y-3"><h3 className="text-sm font-semibold">Terms</h3><NumberFields fields={DEAL_FIELDS} value={v} onChange={set} /></section>
      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Your own prediction</h3>
        <p className="text-sm text-muted-foreground">Optional. Leave blank to use the sourced price history.</p>
        <NumberFields fields={GROWTH_FIELDS} value={v} onChange={set} />
        <div><Label htmlFor="t-basis" className="text-sm">What it's based on</Label><Textarea id="t-basis" value={String(v.growth_basis ?? "")} onChange={(e) => set("growth_basis", e.target.value)} rows={2} maxLength={600} className="mt-1" /></div>
      </section>
      <div><Label htmlFor="t-by" className="text-sm">Prepared by</Label><Input id="t-by" value={String(v.prepared_by ?? "")} onChange={(e) => set("prepared_by", e.target.value)} maxLength={120} placeholder="Name and role" className="mt-1" /></div>
      <Button onClick={save} disabled={busy || locked}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{pkg.researched ? "Save and update documents" : "Save"}</Button>
    </div>
  );
}

function CompanyForm() {
  const [v, setV] = useState<CompanyDetails | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);
  useEffect(() => { loadCompany().then(setV).catch(() => setProblem(true)); }, []);
  if (problem) return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Your company details couldn't be loaded. Close this and try again.</p>;
  if (!v) return <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />;
  const save = async () => {
    setBusy(true);
    try { await saveCompany(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim()]).filter(([, x]) => x))); toast.success("Saved. Update a folder's documents to use the new details."); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Used in every deal folder. Only enter what you'd put in front of a client.</p>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        {COMPANY_FIELDS.map(([k, label, hint]) => (
          <div key={k} className={k === "address" ? "sm:col-span-2" : ""}><Label htmlFor={`c-${k}`} className="text-sm">{label}</Label><Input id={`c-${k}`} value={v[k] ?? ""} maxLength={240} onChange={(e) => setV({ ...v, [k]: e.target.value })} className="mt-1" />{hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}</div>
        ))}
      </div>
      <div><Label htmlFor="c-track" className="text-sm">Track record</Label><Textarea id="c-track" rows={4} maxLength={2000} value={v.track_record ?? ""} onChange={(e) => setV({ ...v, track_record: e.target.value })} className="mt-1" /><p className="mt-1 text-xs text-muted-foreground">Only deals you can prove, with the owner's permission. If there are none yet, say so.</p></div>
      <Button onClick={save} disabled={busy}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save company details</Button>
    </div>
  );
}

/** The documents of one deal. */
export function Folder({ id }: { id: string }) {
  const [pkg, setPkg] = useState<DealPackage | null | undefined>(undefined);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const [forDoc, setForDoc] = useState(0);
  const load = useCallback(() => loadPackage(id).then((p) => { setPkg(p); setProblem(""); }).catch(() => { setPkg(null); setProblem("Folders aren't set up yet. The deal folder database updates need to be applied."); }), [id]);
  useEffect(() => { load(); }, [load]);

  // A build that has been silent for ten minutes has stopped, so offer to start it again.
  const stuck = pkg?.status === "building" && Date.now() - Date.parse(pkg.updated_at) > 10 * 60_000;
  const working = pkg?.status === "building" && !stuck;
  useEffect(() => { if (!working) return; const t = setInterval(load, 4000); return () => clearInterval(t); }, [working, load]);

  const attempt = async (f: () => Promise<unknown>) => { setBusy(true); try { await f(); await load(); } catch (e) { toast.error((e as Error).message); await load(); } finally { setBusy(false); } };
  const create = () => {
    if (pkg?.files.length && !confirm("Research this deal again and replace every document? This uses AI credits and hides the folder from investors until you release it again. Files you added are kept.")) return;
    void attempt(() => createPackage(id));
  };
  const refresh = () => attempt(() => createPackage(id, true));
  const release = (next: boolean) => {
    if (!pkg) return;
    if (next && !confirm("Show the teaser and the finished information sheets to signed-in investors? Read them first. If this deal is a share, bond, fund or similar investment, get legal clearance before you release it.")) return;
    void attempt(() => setReleased(pkg.id, next));
  };
  const attach = (file: File | undefined) => { if (file && pkg) void attempt(async () => { await addEvidence(pkg.id, forDoc, file); toast.success("Added. Update the documents to put it in the folder."); }); };

  if (pkg === undefined) return <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />;
  if (problem) return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">{problem}</p>;

  const zips = pkg?.files.filter((f) => f.kind === "zip") ?? [], docs = pkg?.files.filter((f) => f.kind !== "zip") ?? [], sections = [...new Set(docs.map((f) => f.section ?? ""))];
  const open = docs.filter((f) => f.shareable).length, stale = !!pkg?.built_at && pkg.evidence.some((e) => e.created_at > pkg.built_at!);
  const row = (f: DealFile) => {
    const [label, tint] = STATE[f.state ?? "ready"] ?? STATE.ready, outside = f.doc_no != null && OUTSIDE_PAPERS.includes(f.doc_no) && f.kind === "pdf" && (f.state === "evidence" || f.state === "received");
    return (
      <li key={f.path} className="flex flex-wrap items-center gap-x-2 sm:flex-nowrap">
        <div className="min-w-0 flex-1 basis-56"><DealFileRow file={f} numbered note={f.shareable ? "Can be shown to investors" : undefined} /></div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${tint}`}>{label}</span>
        {outside && (f.position ?? 0) % 10 === 2 && <Button size="sm" variant="ghost" className="h-9 shrink-0" disabled={busy || working} onClick={() => { setForDoc(f.doc_no!); picker.current?.click(); }}><Upload className="mr-1.5 h-4 w-4" />Add<span className="sr-only"> a file for {f.name}</span></Button>}
      </li>
    );
  };
  return (
    <div className="space-y-5">
      {pkg?.ref && <p className="text-2xl font-semibold tracking-tight">{pkg.ref}</p>}
      {!pkg && <p className="text-sm text-muted-foreground">This deal has no folder yet. Creating one gives it an ID number, researches prices and the market, and makes 43 documents, a costs workbook and a client pack. It takes a few minutes and uses AI credits. Certificates, valuations and identity papers have to come from other people, so the folder holds a request sheet for each until you add the real one.</p>}
      {working && <p role="status" className="flex items-center gap-3 rounded-lg bg-blue-50 p-4 text-sm text-blue-900"><Loader2 className="h-4 w-4 shrink-0 animate-spin" />{stageText(pkg!.stage)} You can close this and come back.</p>}
      {pkg?.status === "queued" && <p className="rounded-lg bg-slate-100 p-4 text-sm">Waiting for its turn while automatic folders are on. You can also create it now.</p>}
      {(pkg?.status === "failed" || stuck) && <p role="alert" className="flex gap-3 rounded-lg bg-red-50 p-4 text-sm text-red-900"><AlertTriangle className="h-4 w-4 shrink-0" />{stuck ? "This stopped before it finished. Try again." : pkg?.error}</p>}

      <Tabs defaultValue="documents">
        <TabsList><TabsTrigger value="documents">Documents</TabsTrigger>{pkg && <TabsTrigger value="figures">Figures</TabsTrigger>}<TabsTrigger value="company">Your company</TabsTrigger></TabsList>
        <TabsContent value="documents" className="space-y-5 pt-3">
          {stale && !working && <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-blue-50 p-3 text-sm text-blue-900"><span>You've added files since these were made.</span><Button size="sm" onClick={refresh} disabled={busy}>Update documents</Button></div>}
          {zips.length > 0 && <div className="grid gap-2 sm:grid-cols-2">{zips.map((z) => <div key={z.path} className="rounded-lg border p-1"><DealFileRow file={{ ...z, name: z.name.includes("client pack") ? "Client pack.zip" : "Everything.zip" }} note={z.name.includes("client pack") ? "Finished client documents. Send after the NCNDA" : "For you only"} /></div>)}</div>}
          {!!pkg?.warnings.length && <ul className="list-disc space-y-1 rounded-lg bg-amber-50 py-3 pl-8 pr-4 text-sm text-amber-900">{pkg.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
          {sections.map((s) => <section key={s || "top"}>{s && <h3 className="mb-1 text-sm font-semibold">{s.replace(/^\d /, "")}</h3>}<ul className="divide-y">{docs.filter((f) => (f.section ?? "") === s).map(row)}</ul></section>)}
          {!!pkg?.evidence.length && (
            <section>
              <h3 className="mb-1 text-sm font-semibold">Files you added</h3>
              <ul className="divide-y">{pkg.evidence.map((e) => (
                <li key={e.id} className="flex items-center gap-2"><div className="min-w-0 flex-1"><DealFileRow file={e} numbered note={`For document ${String(e.doc_no).padStart(2, "0")}`} /></div>
                  <Button size="icon" variant="ghost" aria-label={`Remove ${e.name}`} disabled={busy || working} onClick={() => { if (confirm(`Delete ${e.name}? This can't be undone.`)) void attempt(() => removeEvidence(e)); }}><Trash2 className="h-4 w-4" /></Button></li>
              ))}</ul>
            </section>
          )}
          {docs.length > 0 && (
            <div className="flex items-center justify-between gap-4 border-t pt-4">
              <div><Label htmlFor="released">Show to investors</Label><p className="text-sm text-muted-foreground">{open ? `Only the ${open} marked "Can be shown to investors", on this deal's page.` : "No document is finished and open to everyone yet."}</p></div>
              <Switch id="released" checked={pkg!.released} disabled={busy || working || (!open && !pkg!.released)} onCheckedChange={release} />
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">{pkg?.built_at && <><Check className="mr-1 inline h-3.5 w-3.5" />Made {new Date(pkg.built_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</>}</span>
            <Button onClick={create} disabled={busy || working} variant={docs.length ? "outline" : "default"}>
              {busy || working ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : docs.length ? <RefreshCw className="mr-2 h-4 w-4" /> : <FolderPlus className="mr-2 h-4 w-4" />}
              {docs.length ? "Research again" : "Create folder"}
            </Button>
          </div>
        </TabsContent>
        {pkg && <TabsContent value="figures" className="pt-3"><Figures key={pkg.built_at ?? "new"} pkg={pkg} locked={busy || !!working} onSaved={async (rebuild) => { if (rebuild) await createPackage(id, true); await load(); toast.success(rebuild ? "Saved. The documents are being updated." : "Saved."); }} /></TabsContent>}
        <TabsContent value="company" className="pt-3"><CompanyForm /></TabsContent>
      </Tabs>
      <input ref={picker} type="file" className="hidden" accept=".pdf,.docx,.jpg,.jpeg,.png" aria-label="Choose a file" onChange={(e) => { attach(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}
