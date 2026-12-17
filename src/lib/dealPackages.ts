// Document folders for deals (migration 20261217090000, edge function deal-package).
import { supabase } from "@/integrations/supabase/client";

export type PackageStatus = "queued" | "building" | "ready" | "failed";
export type FileState = "ready" | "complete" | "evidence" | "received";
export interface DealFile { name: string; kind: string; path: string; bytes: number; shareable?: boolean; doc_no?: number | null; section?: string | null; audience?: string; state?: FileState; position?: number }
export interface Evidence { id: string; doc_no: number; name: string; kind: string; path: string; bytes: number; created_at: string }
export type Terms = Record<string, string | number | undefined>;
/** Papers only someone else can issue. The folder holds a request sheet until the real one is added. */
export const OUTSIDE_PAPERS = [6, 11, 12, 13, 14, 15, 16, 39, 42];
export interface DealPackage {
  id: string; opportunity_id: string; status: PackageStatus; version: number; warnings: string[]; error: string | null;
  released: boolean; built_at: string | null; updated_at: string; files: DealFile[];
  ref: string | null; terms: Terms; stage: string | null; evidence: Evidence[]; researched: boolean;
}
const BUCKET = "deal-packages";
export const PACKAGE_JOB = "deal-packages-tick";

export async function loadPackageStatuses(): Promise<Record<string, PackageStatus>> {
  const { data, error } = await supabase.from("deal_packages" as any).select("opportunity_id,status").order("updated_at", { ascending: false }).limit(1000);
  if (error) throw error;
  return Object.fromEntries(((data as any[]) ?? []).map((r) => [r.opportunity_id, r.status]));
}

export async function loadPackage(opportunityId: string): Promise<DealPackage | null> {
  const { data, error } = await supabase.from("deal_packages" as any)
    .select("id,opportunity_id,status,version,warnings,error,released,built_at,updated_at,ref,terms,stage,researched:draft->>written,deal_package_files(name,kind,path,bytes,shareable,position,version,doc_no,section,audience,state),deal_package_evidence(*)")
    .eq("opportunity_id", opportunityId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { deal_package_files: files, deal_package_evidence: evidence, ...p } = data as any;
  return { ...p, warnings: p.warnings ?? [], terms: p.terms ?? {}, researched: !!p.researched && p.status !== "building", evidence: (evidence ?? []).sort((a: any, b: any) => a.doc_no - b.doc_no),
    files: (files ?? []).filter((f: any) => f.version === p.version).sort((a: any, b: any) => a.position - b.position) };
}

/** refresh rebuilds from the saved research, so it costs no AI credits. */
export async function createPackage(opportunityId: string, refresh = false): Promise<void> {
  const { data, error } = await supabase.functions.invoke("deal-package", { body: { opportunity_id: opportunityId, ...(refresh ? { refresh: true } : {}) } });
  if (error) {
    const told = await (error as any).context?.json?.().catch(() => null);
    throw new Error(told?.error ?? "The folder service did not answer. It may not be deployed yet.");
  }
  if (data?.error) throw new Error(data.error);
}

export async function saveTerms(id: string, terms: Terms): Promise<void> {
  const { data, error } = await supabase.from("deal_packages" as any).update({ terms } as any).eq("id", id).select("id");
  if (error) throw error;
  if (!(data as any[])?.length) throw new Error("The figures weren't saved. Check that you're signed in as an admin.");
}

const KINDS: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx" };
export async function addEvidence(packageId: string, docNo: number, file: File): Promise<void> {
  const kind = KINDS[file.type];
  if (!kind) throw new Error("Use a PDF, Word, JPEG or PNG file.");
  if (file.size > 20e6) throw new Error("That file is over 20 MB.");
  const path = `evidence/${packageId}/${crypto.randomUUID()}.${kind}`, { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
  if (error) throw new Error(`The file wasn't uploaded: ${error.message}`);
  const { error: e2 } = await supabase.from("deal_package_evidence" as any).insert({ package_id: packageId, doc_no: docNo, name: file.name.slice(-150), kind, path, bytes: file.size } as any);
  if (e2) { await supabase.storage.from(BUCKET).remove([path]); throw new Error(e2.message); }
}
export async function removeEvidence(e: Evidence): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([e.path]);
  if (error) throw error;
  const { error: e2 } = await supabase.from("deal_package_evidence" as any).delete().eq("id", e.id);
  if (e2) throw e2;
}

export type CompanyDetails = Record<string, string>;
export async function loadCompany(): Promise<CompanyDetails> {
  const { data, error } = await supabase.from("platform_config" as any).select("value").eq("key", "deal_company").maybeSingle();
  if (error) throw error;
  return ((data as any)?.value ?? {}) as CompanyDetails;
}
export async function saveCompany(value: CompanyDetails): Promise<void> {
  const { error } = await supabase.from("platform_config" as any).upsert({ key: "deal_company", value, updated_at: new Date().toISOString() } as any);
  if (error) throw error;
}

export async function setReleased(id: string, released: boolean): Promise<void> {
  const { error } = await supabase.from("deal_packages" as any).update({ released, released_at: released ? new Date().toISOString() : null } as any).eq("id", id);
  if (error) throw error;
}

/** Called before a deal is deleted, so its files don't stay behind in storage. */
export async function removePackageFiles(opportunityId: string): Promise<void> {
  const p = await loadPackage(opportunityId);
  const paths = [...(p?.files ?? []), ...(p?.evidence ?? [])].map((f) => f.path);
  if (!paths.length) return;
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) throw error;
}

export async function loadReleasedFiles(opportunityId: string): Promise<DealFile[]> {
  const { data, error } = await supabase.rpc("released_deal_files" as any, { _opportunity_id: opportunityId });
  if (error) throw error;
  return (data as any[]) ?? [];
}

export async function downloadDealFile(f: DealFile): Promise<void> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(f.path, 60, { download: f.name });
  if (error || !data?.signedUrl) throw new Error("This file could not be opened. Refresh the page and try again.");
  const a = document.createElement("a"); a.href = data.signedUrl; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove();
}

export const fileSize = (b: number) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1000))} KB`);
export const fileKind = (k: string) => ({ pdf: "PDF", docx: "Word", xlsx: "Excel", zip: "Zip" } as Record<string, string>)[k] ?? "Image";
