import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, FolderPlus, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DealFileRow } from "@/components/opportunities/DealFileRow";
import { loadAutomationJobs, setAutomationJob } from "@/lib/aiUsage";
import { createPackage, loadPackage, PACKAGE_JOB, setReleased, type DealPackage } from "@/lib/dealPackages";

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
      <DialogContent className="max-h-[88vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Document folder</DialogTitle>
          <DialogDescription>{deal?.title}</DialogDescription>
        </DialogHeader>
        {deal && <Folder key={deal.id} id={deal.id} />}
      </DialogContent>
    </Dialog>
  );
}

function Folder({ id }: { id: string }) {
  const [pkg, setPkg] = useState<DealPackage | null | undefined>(undefined);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => loadPackage(id).then((p) => { setPkg(p); setProblem(""); }).catch(() => { setPkg(null); setProblem("Folders aren't set up yet. The deal folders database update needs to be applied."); }), [id]);
  useEffect(() => { load(); }, [load]);

  // A build that has been silent for ten minutes has stopped, so offer to start it again.
  const stuck = pkg?.status === "building" && Date.now() - Date.parse(pkg.updated_at) > 10 * 60_000;
  const working = pkg?.status === "building" && !stuck;
  useEffect(() => { if (!working) return; const t = setInterval(load, 4000); return () => clearInterval(t); }, [working, load]);

  const create = async () => {
    if (pkg?.files.length && !confirm("Create the documents again? This replaces the current ones, uses AI credits and hides the folder from investors until you release it again.")) return;
    setBusy(true);
    try { await createPackage(id); await load(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const release = async (next: boolean) => {
    if (!pkg) return;
    if (next && !confirm("Show the memorandum, summary and expression of interest to signed-in investors? Read them first. If this deal is a share, bond, fund or similar investment, get legal clearance before you release it.")) return;
    setBusy(true);
    try { await setReleased(pkg.id, next); await load(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  if (pkg === undefined) return <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />;
  if (problem) return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">{problem}</p>;
  const zip = pkg?.files.find((f) => f.kind === "zip");
  return (
    <div className="space-y-4">
      {!pkg && <p className="text-sm text-muted-foreground">This deal has no folder yet. Creating one makes a deal memorandum, a summary, a due diligence checklist, a costs workbook, a draft expression of interest and a source record. It usually takes a minute or two and uses AI credits.</p>}
      {working && <p role="status" className="flex items-center gap-3 rounded-lg bg-blue-50 p-4 text-sm text-blue-900"><Loader2 className="h-4 w-4 shrink-0 animate-spin" />Reading the sources and writing the documents. You can close this and come back.</p>}
      {pkg?.status === "queued" && <p className="rounded-lg bg-slate-100 p-4 text-sm">Waiting for its turn while automatic folders are on. You can also create it now.</p>}
      {(pkg?.status === "failed" || stuck) && <p role="alert" className="flex gap-3 rounded-lg bg-red-50 p-4 text-sm text-red-900"><AlertTriangle className="h-4 w-4 shrink-0" />{stuck ? "This stopped before it finished. Try again." : pkg?.error}</p>}

      {!!pkg?.files.length && (
        <>
          <div className="space-y-1">{zip && <DealFileRow file={{ ...zip, name: "Download everything.zip" }} />}{pkg.files.filter((f) => f !== zip).map((f) => <DealFileRow key={f.path} file={f} note={f.shareable ? "Shareable" : "Internal"} />)}</div>
          {pkg.warnings.length > 0 && <ul className="list-disc space-y-1 rounded-lg bg-amber-50 py-3 pl-8 pr-4 text-sm text-amber-900">{pkg.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
          <div className="flex items-center justify-between gap-4 border-t pt-4">
            <div><Label htmlFor="released">Show to investors</Label><p className="text-sm text-muted-foreground">Only files marked Shareable, on this deal's page.</p></div>
            <Switch id="released" checked={pkg.released} disabled={busy || working} onCheckedChange={release} />
          </div>
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">{pkg?.built_at && `Created ${new Date(pkg.built_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}`}</span>
        <Button onClick={create} disabled={busy || working} variant={pkg?.files.length ? "outline" : "default"}>
          {busy || working ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : pkg?.files.length ? <RefreshCw className="mr-2 h-4 w-4" /> : <FolderPlus className="mr-2 h-4 w-4" />}
          {pkg?.files.length ? "Create again" : "Create folder"}
        </Button>
      </div>
    </div>
  );
}
