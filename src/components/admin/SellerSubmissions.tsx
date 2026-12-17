import { useCallback, useEffect, useState } from "react";
import { Download, FileText, Loader2, Mail, Phone, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

const BUCKET = "seller-submissions";
const STATUS: Record<string, [string, string]> = {
  uploading: ["Unfinished", "border-slate-300 bg-slate-50 text-slate-600"], new: ["New", "border-sky-300 bg-sky-50 text-sky-800"],
  reviewing: ["Reviewing", "border-amber-300 bg-amber-50 text-amber-900"], contacted: ["Contacted", "border-indigo-300 bg-indigo-50 text-indigo-800"],
  accepted: ["Accepted", "border-emerald-300 bg-emerald-50 text-emerald-800"], declined: ["Declined", "border-slate-300 bg-slate-100 text-slate-600"],
};
interface SellerFile { kind: "photo" | "document"; label: string | null; name: string; path: string; size: number }
interface Submission {
  id: string; reference: string; status: string; asset_class: string; title: string; details: { label: string; value: string }[];
  price_expectation: string | null; timescale: string | null; seller_name: string; seller_email: string; seller_phone: string; seller_type: string;
  seller_company: string | null; seller_location: string; contact_preference: string | null; files: SellerFile[]; admin_notes: string | null; created_at: string;
}
const COLUMNS = "id,reference,status,asset_class,title,details,price_expectation,timescale,seller_name,seller_email,seller_phone,seller_type,seller_company,seller_location,contact_preference,files,admin_notes,created_at";
const human = (s: string) => { const t = s.replace(/-/g, " "); return t.charAt(0).toUpperCase() + t.slice(1); };
const day = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const table = () => supabase.from("seller_submissions" as any);

/** Pieces owners have offered through the Stanford Berkswell "Sell with us" form. */
export function SellerSubmissions() {
  const [rows, setRows] = useState<Submission[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [status, setStatus] = useState("all");
  const load = useCallback(async () => {
    const { data, error } = await table().select(COLUMNS).order("created_at", { ascending: false }).limit(500);
    setMissing(!!error); setRows(((data as any[]) ?? []) as Submission[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (id: string, patch: Partial<Submission>) => {
    const { error } = await table().update({ ...patch, updated_at: new Date().toISOString() } as any).eq("id", id);
    if (error) { toast.error("That couldn't be saved. Try again."); return; }
    setRows((r) => r?.map((x) => (x.id === id ? { ...x, ...patch } : x)) ?? r);
    toast.success("Saved");
  };
  const remove = async (s: Submission) => {
    if (!window.confirm(`Delete ${s.reference}, including the seller's details, photos and documents? This can't be undone.`)) return;
    const { data: stored, error: listError } = await supabase.storage.from(BUCKET).list(s.id, { limit: 100 });
    const paths = (stored ?? []).map((f) => `${s.id}/${f.name}`);
    const { error: fileError } = paths.length ? await supabase.storage.from(BUCKET).remove(paths) : { error: null };
    if (listError || fileError) { toast.error("The files couldn't be deleted, so nothing was removed."); return; }
    const { error } = await table().delete().eq("id", s.id);
    if (error) { toast.error("The files were deleted but the details weren't. Try again."); return; }
    setOpenId(null); toast.success("Deleted"); load();
  };

  const shown = (rows ?? []).filter((r) => status === "all" || r.status === status);
  const open = rows?.find((r) => r.id === openId) ?? null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900">Items to sell</h2>
          <p className="mt-1 text-sm text-slate-500">Sent by owners through the Stanford Berkswell selling form. Only admins can see these.</p>
        </div>
        <div className="flex gap-2">
          <Select value={status} onValueChange={setStatus}><SelectTrigger aria-label="Status" className="w-40 bg-white"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All</SelectItem>{Object.entries(STATUS).map(([k, [l]]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent></Select>
          <Button variant="outline" size="icon" aria-label="Refresh" onClick={load}><RefreshCw className="h-4 w-4" /></Button>
        </div>
      </div>
      {missing ? <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Not set up yet. The seller submissions database update needs to be applied.</p>
        : rows === null ? <Loader2 className="mx-auto my-12 h-6 w-6 animate-spin text-slate-400" aria-label="Loading" />
        : !shown.length ? <p className="rounded-xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">{status === "all" ? "No one has sent a piece yet." : "None with this status."}</p>
        : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {shown.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => setOpenId(s.id)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-slate-50">
                  <span className="min-w-0 flex-1 basis-60"><span className="block truncate font-medium text-slate-900">{s.title}</span><span className="text-sm text-slate-500">{human(s.asset_class)}, from {s.seller_name}, {s.seller_location}</span></span>
                  <span className="text-sm text-slate-500">{s.files.length} {s.files.length === 1 ? "file" : "files"}</span>
                  <span className="text-sm text-slate-500">{day(s.created_at)}</span>
                  <Badge variant="outline" className={STATUS[s.status]?.[1]}>{STATUS[s.status]?.[0] ?? s.status}</Badge>
                </button>
              </li>
            ))}
          </ul>
        )}
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto bg-white">
          {open && <Detail key={open.id} s={open} onSave={save} onDelete={remove} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Detail({ s, onSave, onDelete }: { s: Submission; onSave: (id: string, p: Partial<Submission>) => void; onDelete: (s: Submission) => void }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState(s.admin_notes ?? "");
  const photos = s.files.filter((f) => f.kind === "photo"), docs = s.files.filter((f) => f.kind === "document");
  useEffect(() => {
    const paths = s.files.filter((f) => f.kind === "photo").map((f) => f.path);
    if (!paths.length) return;
    supabase.storage.from(BUCKET).createSignedUrls(paths, 3600).then(({ data }) => setUrls(Object.fromEntries((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path!, d.signedUrl]))));
  }, [s.files]);
  const download = async (f: SellerFile) => {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(f.path, 60, { download: f.name });
    if (error) return toast.error("That file isn't available.");
    window.location.assign(data.signedUrl);
  };
  const facts: [string, string | null][] = [...s.details.map((d) => [d.label, d.value] as [string, string]), ["Price they have in mind", s.price_expectation], ["When they want to sell", s.timescale]];
  return (
    <>
      <DialogHeader>
        <DialogTitle className="pr-6 text-xl">{s.title}</DialogTitle>
        <DialogDescription>{s.reference}. {human(s.asset_class)}, sent {day(s.created_at)}.</DialogDescription>
      </DialogHeader>
      {s.status === "uploading" && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">The seller left before all their files had uploaded. Some may be missing.</p>}
      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {photos.map((f) => (
            <li key={f.path}><a href={urls[f.path]} target="_blank" rel="noopener noreferrer" className="block">
              <span className="block aspect-square overflow-hidden rounded-lg bg-slate-100">{urls[f.path] && <img src={urls[f.path]} alt={f.label ?? f.name} className="h-full w-full object-cover" />}</span>
              <span className="mt-1 block truncate text-xs text-slate-500">{f.label ?? "Photo"}</span>
            </a></li>
          ))}
        </ul>
      )}
      <section className="rounded-xl bg-slate-50 p-4">
        <h3 className="font-medium text-slate-900">{s.seller_name}</h3>
        <p className="text-sm text-slate-600">{[s.seller_type, s.seller_company, s.seller_location].filter(Boolean).join(", ")}</p>
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <a className="inline-flex items-center gap-1.5 text-indigo-700 hover:underline" href={`mailto:${s.seller_email}?subject=${encodeURIComponent(`Your piece, ${s.reference}`)}`}><Mail className="h-4 w-4" aria-hidden="true" />{s.seller_email}</a>
          <a className="inline-flex items-center gap-1.5 text-indigo-700 hover:underline" href={`tel:${s.seller_phone.replace(/[^\d+]/g, "")}`}><Phone className="h-4 w-4" aria-hidden="true" />{s.seller_phone}</a>
          {s.contact_preference && <span className="text-slate-500">Prefers {s.contact_preference.toLowerCase()}</span>}
        </p>
      </section>
      <dl className="divide-y divide-slate-100 text-sm">
        {facts.filter(([, v]) => v).map(([k, v]) => <div key={k} className="grid gap-1 py-2 sm:grid-cols-[200px_1fr]"><dt className="text-slate-500">{k}</dt><dd className="whitespace-pre-wrap break-words text-slate-900">{v}</dd></div>)}
      </dl>
      {docs.length > 0 && (
        <section>
          <h3 className="mb-2 font-medium text-slate-900">Documents</h3>
          <ul className="space-y-1">{docs.map((f) => <li key={f.path}><button type="button" onClick={() => download(f)} className="flex w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left text-sm hover:bg-slate-50"><FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" /><span className="min-w-0 flex-1 truncate">{f.name}</span><Download className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" /></button></li>)}</ul>
          <p className="mt-1 text-xs text-slate-500">These come from members of the public and haven't been scanned for viruses.</p>
        </section>
      )}
      <div className="space-y-2">
        <label htmlFor="seller-notes" className="text-sm font-medium text-slate-900">Your notes</label>
        <Textarea id="seller-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="bg-white" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={s.status} onValueChange={(v) => onSave(s.id, { status: v })}><SelectTrigger aria-label="Status" className="w-40 bg-white"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(STATUS).filter(([k]) => k !== "uploading" || s.status === "uploading").map(([k, [l]]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent></Select>
        <Button variant="outline" disabled={notes === (s.admin_notes ?? "")} onClick={() => onSave(s.id, { admin_notes: notes })}>Save notes</Button>
        <Button variant="ghost" className="ml-auto text-red-700 hover:text-red-800" onClick={() => onDelete(s)}>Delete</Button>
      </div>
    </>
  );
}
