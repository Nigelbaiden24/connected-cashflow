// Document folders for deals (migration 20261217090000, edge function deal-package).
import { supabase } from "@/integrations/supabase/client";

export type PackageStatus = "queued" | "building" | "ready" | "failed";
export interface DealFile { name: string; kind: string; path: string; bytes: number; shareable?: boolean }
export interface DealPackage {
  id: string; opportunity_id: string; status: PackageStatus; version: number; warnings: string[]; error: string | null;
  released: boolean; built_at: string | null; updated_at: string; files: DealFile[];
}
const BUCKET = "deal-packages";
export const PACKAGE_JOB = "deal-packages-tick";

export async function loadPackageStatuses(): Promise<Record<string, PackageStatus>> {
  const { data, error } = await supabase.from("deal_packages" as any).select("opportunity_id,status").order("updated_at", { ascending: false }).limit(1000);
  if (error) throw error;
  return Object.fromEntries(((data as any[]) ?? []).map((r) => [r.opportunity_id, r.status]));
}

export async function loadPackage(opportunityId: string): Promise<DealPackage | null> {
  const { data, error } = await supabase.from("deal_packages" as any).select("*,deal_package_files(name,kind,path,bytes,shareable,position,version)").eq("opportunity_id", opportunityId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { deal_package_files: files, ...p } = data as any;
  return { ...p, warnings: p.warnings ?? [], files: (files ?? []).filter((f: any) => f.version === p.version).sort((a: any, b: any) => a.position - b.position) };
}

export async function createPackage(opportunityId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke("deal-package", { body: { opportunity_id: opportunityId } });
  if (error) {
    const told = await (error as any).context?.json?.().catch(() => null);
    throw new Error(told?.error ?? "The folder service did not answer. It may not be deployed yet.");
  }
  if (data?.error) throw new Error(data.error);
}

export async function setReleased(id: string, released: boolean): Promise<void> {
  const { error } = await supabase.from("deal_packages" as any).update({ released, released_at: released ? new Date().toISOString() : null } as any).eq("id", id);
  if (error) throw error;
}

/** Called before a deal is deleted, so its files don't stay behind in storage. */
export async function removePackageFiles(opportunityId: string): Promise<void> {
  const p = await loadPackage(opportunityId);
  if (!p?.files.length) return;
  const { error } = await supabase.storage.from(BUCKET).remove(p.files.map((f) => f.path));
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
