import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { pounds } from "@/lib/premiumReports";
import { BUCKET, subscriberPrice } from "../../../supabase/functions/_shared/premiumReports";

interface Report {
  id: string; title: string; summary: string; contents: string[]; category: string | null; author_name: string | null; page_count: number | null; report_date: string | null;
  price_pence: number; subscriber_discount_percent: number; status: "draft" | "published" | "withdrawn"; file_path: string; cover_path: string | null; published_at: string | null;
}
interface Order { id: string; report_id: string; email: string | null; amount_pence: number; discount_percent: number; status: string; paid_at: string | null }
const STATUS = { draft: "Draft", published: "For sale", withdrawn: "Withdrawn" };
const reportsTable = () => supabase.from("premium_reports" as any);
const ordersTable = () => supabase.from("premium_report_orders" as any);
const files = () => supabase.storage.from(BUCKET);
const EMPTY = { title: "", summary: "", contents: "", category: "", author: "", pages: "", date: "", price: "", discount: "" };
type Form = typeof EMPTY;

/** Premium reports: add one, set its price and the subscriber discount, put it on sale, and see who has bought it. */
export function PremiumReportsAdmin() {
  const [rows, setRows] = useState<Report[] | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [missing, setMissing] = useState(false);
  const [editing, setEditing] = useState<Report | "new" | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [pdf, setPdf] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [r, o] = await Promise.all([
      reportsTable().select("*").order("created_at", { ascending: false }),
      ordersTable().select("id,report_id,email,amount_pence,discount_percent,status,paid_at").in("status", ["paid", "refunded"]).order("paid_at", { ascending: false }).limit(1000),
    ]);
    setMissing(!!(r.error || o.error)); setRows((r.data as any) ?? []); setOrders((o.data as any) ?? []);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const edit = (r: Report | "new") => {
    setEditing(r); setPdf(null); setCover(null);
    setForm(r === "new" ? EMPTY : {
      title: r.title, summary: r.summary, contents: r.contents.join("\n"), category: r.category ?? "", author: r.author_name ?? "", pages: r.page_count ? String(r.page_count) : "",
      date: r.report_date ?? "", price: String(r.price_pence / 100), discount: String(r.subscriber_discount_percent),
    });
  };
  const pence = Math.round(Number(form.price) * 100), discount = Number(form.discount);
  const priced = form.price.trim() !== "" && form.discount.trim() !== "" && pence >= 100 && pence <= 10_000_000 && Number.isInteger(discount) && discount >= 1 && discount <= 90;

  const upload = async (file: File, kind: string) => {
    const path = `${crypto.randomUUID()}/${kind}.${file.name.split(".").pop()?.toLowerCase()}`;
    const { error } = await files().upload(path, file, { contentType: file.type });
    if (error) throw new Error(`The ${kind === "report" ? "PDF" : "cover picture"} couldn't be uploaded. ${error.message}`);
    return path;
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const old = editing === "new" ? null : editing;
    if (!priced) { toast.error("Enter a price of at least £1 and a discount from 1 to 90."); return; }
    if (!old && !pdf) { toast.error("Choose the report PDF."); return; }
    setSaving(true);
    const added: string[] = [];
    try {
      const file_path = pdf ? await upload(pdf, "report") : old!.file_path;
      if (pdf) added.push(file_path);
      const cover_path = cover ? await upload(cover, "cover") : old?.cover_path ?? null;
      if (cover) added.push(cover_path!);
      const row = {
        title: form.title.trim(), summary: form.summary.trim(), contents: form.contents.split("\n").map((s) => s.trim()).filter(Boolean), category: form.category.trim() || null,
        author_name: form.author.trim() || null, page_count: form.pages ? Number(form.pages) : null, report_date: form.date || null,
        price_pence: pence, subscriber_discount_percent: discount, file_path, cover_path, updated_at: new Date().toISOString(),
      };
      const { error } = old ? await reportsTable().update(row as any).eq("id", old.id) : await reportsTable().insert(row as any);
      if (error) throw new Error(`The report couldn't be saved. ${error.message}`);
      const replaced = [pdf && old?.file_path, cover && old?.cover_path].filter(Boolean) as string[];
      if (replaced.length) await files().remove(replaced);
      toast.success(old ? "Saved" : "Saved as a draft. Put it on sale when you're ready.");
      setEditing(null); void load();
    } catch (err) {
      if (added.length) await files().remove(added);
      toast.error((err as Error).message);
    }
    setSaving(false);
  };
  const setStatus = async (r: Report, status: Report["status"]) => {
    const { error } = await reportsTable().update({ status, ...(status === "published" ? { published_at: r.published_at ?? new Date().toISOString() } : {}), updated_at: new Date().toISOString() } as any).eq("id", r.id);
    if (error) { toast.error("That couldn't be saved. Try again."); return; }
    toast.success(status === "published" ? "The report is on sale" : "The report is no longer for sale. Buyers can still open it."); void load();
  };
  const remove = async (r: Report) => {
    if (!window.confirm(`Delete "${r.title}" and its files? This can't be undone.`)) return;
    const { error } = await reportsTable().delete().eq("id", r.id);
    if (error) { toast.error(error.code === "23503" ? "Someone has ordered this report, so it can only be withdrawn." : "That couldn't be deleted. Try again."); return; }
    await files().remove([r.file_path, r.cover_path].filter(Boolean) as string[]);
    toast.success("Deleted"); void load();
  };
  const view = async (r: Report) => {
    const tab = window.open("", "_blank");
    const { data, error } = await files().createSignedUrl(r.file_path, 600);
    if (error || !tab) { tab?.close(); toast.error(error ? "The PDF couldn't be opened." : "Your browser blocked the new tab."); return; }
    tab.location.href = data.signedUrl;
  };
  const refund = async (o: Order) => {
    if (!window.confirm("Mark this order as refunded? The buyer loses access to the report. This doesn't send the money back: do that in Stripe first.")) return;
    const { error } = await ordersTable().update({ status: "refunded" } as any).eq("id", o.id);
    if (error) { toast.error("That couldn't be saved. Try again."); return; }
    toast.success("Marked as refunded"); void load();
  };

  const field = (key: keyof Form, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-1.5"><Label htmlFor={`pr-${key}`}>{label}</Label>
      <Input id={`pr-${key}`} value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} {...props} /></div>
  );
  if (!rows) return <Loader2 className="mx-auto my-16 h-6 w-6 animate-spin" />;
  if (missing) return <p className="rounded-lg border p-6 text-sm text-muted-foreground">Premium reports aren't set up yet. Apply the migration 20261219180000_premium_reports.sql, then reload this page.</p>;
  const paidFor = (id: string) => orders.filter((o) => o.report_id === id && o.status === "paid");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Sold one at a time on the Reports page and in the investor platform. Only buyers can open the PDF.</p>
        <Button onClick={() => edit("new")}><Plus className="mr-1.5 h-4 w-4" />Add a premium report</Button>
      </div>
      {rows.length === 0 ? <p className="rounded-lg border p-10 text-center text-sm text-muted-foreground">No premium reports yet.</p> : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader><TableRow><TableHead>Report</TableHead><TableHead>Price</TableHead><TableHead>Subscribers pay</TableHead><TableHead>Sold</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((r) => {
                const sales = paidFor(r.id);
                return (
                  <TableRow key={r.id}>
                    <TableCell className="min-w-[14rem] font-medium">{r.title}</TableCell>
                    <TableCell>{pounds(r.price_pence)}</TableCell>
                    <TableCell className="whitespace-nowrap">{pounds(subscriberPrice(r.price_pence, r.subscriber_discount_percent))} <span className="text-muted-foreground">({r.subscriber_discount_percent}% off)</span></TableCell>
                    <TableCell className="whitespace-nowrap">{sales.length ? `${sales.length}, ${pounds(sales.reduce((n, o) => n + o.amount_pence, 0))}` : "0"}</TableCell>
                    <TableCell><Badge variant={r.status === "published" ? "default" : "outline"}>{STATUS[r.status]}</Badge></TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      <Button size="sm" variant="ghost" onClick={() => edit(r)}>Edit</Button>
                      <Button size="sm" variant="ghost" onClick={() => view(r)}>View PDF</Button>
                      {r.status === "published" ? <Button size="sm" variant="ghost" onClick={() => setStatus(r, "withdrawn")}>Withdraw</Button> : <Button size="sm" variant="ghost" onClick={() => setStatus(r, "published")}>Put on sale</Button>}
                      {r.status !== "published" && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(r)}>Delete</Button>}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      {orders.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold">Sales</h3>
          <ul className="divide-y rounded-lg border text-sm">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
                <span className="min-w-0 flex-1 truncate">{o.email ?? "No email recorded"} <span className="text-muted-foreground">bought {rows.find((r) => r.id === o.report_id)?.title}</span></span>
                <span>{pounds(o.amount_pence)}{o.discount_percent ? ` (${o.discount_percent}% off)` : ""}</span>
                <span className="text-muted-foreground">{o.paid_at && new Date(o.paid_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
                {o.status === "paid" ? <Button size="sm" variant="ghost" onClick={() => refund(o)}>Mark refunded</Button> : <Badge variant="outline">Refunded</Badge>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Dialog open={!!editing} onOpenChange={(v) => !v && !saving && setEditing(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>{editing === "new" ? "Add a premium report" : "Edit premium report"}</DialogTitle><DialogDescription>Visitors see everything here except the PDF.</DialogDescription></DialogHeader>
          <form onSubmit={save} className="space-y-4">
            {field("title", "Title", { required: true, maxLength: 200 })}
            <div className="grid gap-4 sm:grid-cols-2">
              {field("price", "Price (£)", { required: true, type: "number", min: 1, max: 100000, step: "0.01", inputMode: "decimal" })}
              {field("discount", "Subscriber discount (%)", { required: true, type: "number", min: 1, max: 90, step: 1 })}
            </div>
            {priced && <p className="text-sm text-muted-foreground">Subscribers pay {pounds(subscriberPrice(pence, discount))}. Everyone else pays {pounds(pence)}.</p>}
            <div className="space-y-1.5"><Label htmlFor="pr-summary">What the report covers</Label><Textarea id="pr-summary" required rows={4} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="pr-contents">What's inside, one point on each line</Label><Textarea id="pr-contents" rows={4} value={form.contents} onChange={(e) => setForm({ ...form, contents: e.target.value })} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              {field("category", "Category")}{field("author", "Author")}{field("pages", "Pages", { type: "number", min: 1, step: 1 })}{field("date", "Report date", { type: "date" })}
              <div className="space-y-1.5"><Label htmlFor="pr-pdf">{editing === "new" ? "Report PDF" : "Replace the PDF"}</Label><Input id="pr-pdf" type="file" accept="application/pdf" required={editing === "new"} onChange={(e) => setPdf(e.target.files?.[0] ?? null)} /></div>
              <div className="space-y-1.5"><Label htmlFor="pr-cover">Cover picture (optional)</Label><Input id="pr-cover" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setCover(e.target.files?.[0] ?? null)} /></div>
            </div>
            <Button type="submit" disabled={saving} className="w-full">{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
