import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { loadReleasedFiles, type DealFile } from "@/lib/dealPackages";
import { DealFileRow } from "./DealFileRow";

/** A deal's documents, shown only once an admin has released its folder. */
export function DealDocuments({ opportunityId }: { opportunityId: string }) {
  const [files, setFiles] = useState<DealFile[]>([]);
  useEffect(() => {
    let on = true;
    setFiles([]);
    loadReleasedFiles(opportunityId).then((f) => on && setFiles(f)).catch(() => { /* none released, or not set up yet */ });
    return () => { on = false; };
  }, [opportunityId]);
  if (!files.length) return null;
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">Deal documents</CardTitle></CardHeader>
      <CardContent className="space-y-1 px-4">
        {files.map((f) => <DealFileRow key={f.path} file={f} />)}
        <p className="px-2 pt-2 text-xs text-muted-foreground">Research and general information, not financial advice.</p>
      </CardContent>
    </Card>
  );
}
