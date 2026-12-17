import { useState } from "react";
import { Download, FileArchive, FileImage, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { downloadDealFile, fileKind, fileSize, type DealFile } from "@/lib/dealPackages";

const LOOK: Record<string, [typeof FileText, string]> = {
  pdf: [FileText, "bg-red-50 text-red-600"], docx: [FileText, "bg-blue-50 text-blue-600"],
  xlsx: [FileSpreadsheet, "bg-emerald-50 text-emerald-600"], zip: [FileArchive, "bg-amber-50 text-amber-600"],
};

export function DealFileRow({ file, note, numbered }: { file: DealFile; note?: string; numbered?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [Icon, tint] = LOOK[file.kind] ?? [FileImage, "bg-slate-100 text-slate-600"];
  const get = async () => {
    setBusy(true);
    try { await downloadDealFile(file); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <button type="button" onClick={get} disabled={busy} className="flex w-full min-w-0 items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tint}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-medium">{(numbered ? file.name : file.name.replace(/^\d\d /, "")).replace(/\.\w+$/, "")}</span>
        <span className="block text-xs text-muted-foreground">{fileKind(file.kind)}, {fileSize(file.bytes)}{note ? `. ${note}` : ""}</span>
      </span>
      {busy ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <Download className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
      <span className="sr-only">Download</span>
    </button>
  );
}
