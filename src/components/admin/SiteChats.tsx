import { useCallback, useEffect, useState } from "react";
import { Bot, Download, Loader2, Mail, Phone, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

const STATUS: Record<string, string> = { new: "New", reviewing: "Reviewing", contacted: "Contacted", closed: "Closed" };
interface Chat {
  id: string; status: string; side: string | null; asset_classes: string[]; wants: string | null; budget: string | null; timescale: string | null; experience: string | null;
  summary: string | null; score: number; visitor_name: string | null; visitor_email: string | null; visitor_phone: string | null; contact_consent_at: string | null;
  message_count: number; first_page: string | null; referrer: string | null; device: string | null; admin_notes: string | null; created_at: string; last_at: string;
}
interface Message { id: number; role: "visitor" | "assistant" | "event"; content: string; page: string | null; meta: Record<string, any>; created_at: string }
const COLUMNS = "id,status,side,asset_classes,wants,budget,timescale,experience,summary,score,visitor_name,visitor_email,visitor_phone,contact_consent_at,message_count,first_page,referrer,device,admin_notes,created_at,last_at";
const EVENT: Record<string, string> = {
  opened: "Opened the chat", closed: "Closed the chat", link: "Opened a page", suggestion: "Chose a suggestion", expanded: "Made the chat full screen", phone: "Pressed the phone number",
  email: "Pressed the email address", new_chat: "Started a new chat", stopped: "Stopped the reply", contact_sent: "Sent their contact details", reply_failed: "The assistant couldn't reply",
};
const level = (n: number): [string, string] => n >= 70 ? ["Qualified", "border-emerald-300 bg-emerald-50 text-emerald-800"] : n >= 40 ? ["Promising", "border-amber-300 bg-amber-50 text-amber-900"] : ["Browsing", "border-slate-300 bg-slate-50 text-slate-600"];
const human = (s: string) => { const t = s.replace(/-/g, " "); return t.charAt(0).toUpperCase() + t.slice(1); };
const when = (d: string) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const chats = () => supabase.from("site_chat_sessions" as any);

/** Every conversation with the assistant on the Stanford Berkswell website, most recent first. */
export function SiteChats() {
  const [rows, setRows] = useState<Chat[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [show, setShow] = useState("all");
  const [q, setQ] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await chats().select(COLUMNS).order("last_at", { ascending: false }).limit(1000);
    setMissing(!!error); setRows(((data as any[]) ?? []) as Chat[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const save = async (id: string, patch: Partial<Chat>) => {
    const { error } = await chats().update(patch as any).eq("id", id);
    if (error) { toast.error("That couldn't be saved. Try again."); return; }
    setRows((r) => r?.map((x) => (x.id === id ? { ...x, ...patch } : x)) ?? r);
    toast.success("Saved");
  };
  const remove = async (c: Chat) => {
    if (!window.confirm("Delete this conversation and everything recorded in it? This can't be undone.")) return;
    const { error } = await chats().delete().eq("id", c.id);
    if (error) { toast.error("That couldn't be deleted. Try again."); return; }
    setOpenId(null); setRows((r) => r?.filter((x) => x.id !== c.id) ?? r); toast.success("Deleted");
  };

  const words = q.trim().toLowerCase();
  const shown = (rows ?? []).filter((r) =>
    (show === "all" || (show === "details" ? !!r.contact_consent_at : show in STATUS ? r.status === show : level(r.score)[0].toLowerCase() === show)) &&
    (!words || [r.visitor_name, r.visitor_email, r.visitor_phone, r.wants, r.summary, r.budget, r.side, ...r.asset_classes].some((v) => v?.toLowerCase().replace(/-/g, " ").includes(words))));
  const open = rows?.find((r) => r.id === openId) ?? null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search website chats" placeholder="Search website chats" className="w-full bg-white sm:w-72" />
        <Select value={show} onValueChange={setShow}>
          <SelectTrigger aria-label="Show" className="w-48 bg-white"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All chats</SelectItem><SelectItem value="details">Left their details</SelectItem><SelectItem value="qualified">Qualified</SelectItem>
            <SelectItem value="promising">Promising</SelectItem><SelectItem value="browsing">Browsing</SelectItem>
            {Object.entries(STATUS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" aria-label="Refresh" onClick={load}><RefreshCw className="h-4 w-4" /></Button>
      </div>
      {missing ? <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Website chats couldn't be loaded. The site chat database update may not have been applied yet.</p>
        : rows === null ? <Loader2 className="mx-auto my-12 h-6 w-6 animate-spin text-slate-400" aria-label="Loading" />
        : !shown.length ? <p className="rounded-xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">{rows.length ? "No chats match." : "No one has used the website assistant yet."}</p>
        : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {shown.map((c) => {
              const [label, tone] = level(c.score);
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => setOpenId(c.id)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-slate-50">
                    <span className="min-w-0 flex-1 basis-64">
                      <span className="block truncate font-medium text-slate-900">{c.visitor_name ?? "Visitor"}{c.side ? `, ${c.side === "both" ? "buying and selling" : c.side}` : ""}</span>
                      <span className="block truncate text-sm text-slate-500">{c.summary ?? c.wants ?? (c.asset_classes.map(human).join(", ") || "Nothing learned yet")}</span>
                    </span>
                    <span className="text-sm text-slate-500">{c.message_count} {c.message_count === 1 ? "message" : "messages"}</span>
                    <span className="text-sm text-slate-500">{when(c.last_at)}</span>
                    {c.status !== "new" && <span className="text-sm text-slate-500">{STATUS[c.status]}</span>}
                    <Badge variant="outline" className={tone}>{label}</Badge>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto bg-white">{open && <Detail key={open.id} c={open} onSave={save} onDelete={remove} />}</DialogContent>
      </Dialog>
    </div>
  );
}

function Detail({ c, onSave, onDelete }: { c: Chat; onSave: (id: string, p: Partial<Chat>) => void; onDelete: (c: Chat) => void }) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [notes, setNotes] = useState(c.admin_notes ?? "");
  useEffect(() => {
    supabase.from("site_chat_messages" as any).select("id,role,content,page,meta,created_at").eq("session_id", c.id).order("id").limit(1000)
      .then(({ data, error }) => { setFailed(!!error); setMessages(((data as any[]) ?? []) as Message[]); });
  }, [c.id]);
  const download = () => {
    const text = (messages ?? []).map((m) => `[${new Date(m.created_at).toLocaleString("en-GB")}] ${m.role === "visitor" ? c.visitor_name ?? "Visitor" : m.role === "assistant" ? "Assistant" : "Action"}: ${m.role === "event" ? `${EVENT[m.content] ?? m.content}${m.meta?.detail ? ` (${m.meta.detail})` : ""}` : m.content}`).join("\n\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    Object.assign(document.createElement("a"), { href: url, download: `website-chat-${c.id.slice(0, 8)}.txt` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const facts: [string, string | null][] = [
    ["Buying or selling", c.side && human(c.side)], ["Interested in", c.asset_classes.map(human).join(", ") || null], ["Looking for", c.wants], ["Budget", c.budget], ["When", c.timescale],
    ["Experience", c.experience], ["Started on", c.first_page], ["Came from", c.referrer], ["Device", c.device && human(c.device)],
  ];
  return (
    <>
      <DialogHeader>
        <DialogTitle className="pr-6 text-xl">{c.visitor_name ?? "Visitor"}</DialogTitle>
        <DialogDescription>{level(c.score)[0]}, {c.score} out of 100. Started {when(c.created_at)}. Reference {c.id.slice(0, 8)}.</DialogDescription>
      </DialogHeader>
      {c.contact_consent_at && c.visitor_email && (
        <p className="flex flex-wrap gap-x-5 gap-y-1 rounded-xl bg-slate-50 p-4 text-sm">
          <a className="inline-flex items-center gap-1.5 text-indigo-700 hover:underline" href={`mailto:${c.visitor_email}`}><Mail className="h-4 w-4" aria-hidden="true" />{c.visitor_email}</a>
          {c.visitor_phone && <a className="inline-flex items-center gap-1.5 text-indigo-700 hover:underline" href={`tel:${c.visitor_phone.replace(/[^\d+]/g, "")}`}><Phone className="h-4 w-4" aria-hidden="true" />{c.visitor_phone}</a>}
          <span className="text-slate-500">Agreed to be contacted {when(c.contact_consent_at)}</span>
        </p>
      )}
      {c.summary && <p className="text-sm text-slate-800">{c.summary}</p>}
      <dl className="divide-y divide-slate-100 text-sm">
        {facts.filter(([, v]) => v).map(([k, v]) => <div key={k} className="grid gap-1 py-2 sm:grid-cols-[160px_1fr]"><dt className="text-slate-500">{k}</dt><dd className="break-words text-slate-900">{v}</dd></div>)}
      </dl>
      <section aria-label="Conversation" className="space-y-3 rounded-xl border border-slate-200 p-4">
        {messages === null ? <Loader2 className="mx-auto my-6 h-5 w-5 animate-spin text-slate-400" aria-label="Loading" />
          : failed ? <p className="text-sm text-amber-900">The conversation couldn't be loaded. Close this and try again.</p>
          : messages.map((m) => m.role === "event"
            ? <p key={m.id} className="text-center text-xs text-slate-500">{EVENT[m.content] ?? m.content}{m.meta?.detail ? `: ${m.meta.detail}` : ""}, {when(m.created_at)}</p>
            : (
              <div key={m.id} className={m.role === "visitor" ? "ml-auto w-fit max-w-[85%] rounded-2xl bg-indigo-600 px-4 py-2 text-white" : "flex w-fit max-w-[92%] gap-2 rounded-2xl bg-slate-100 px-4 py-2 text-slate-900"}>
                {m.role === "assistant" && <Bot className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-label="Assistant" />}
                <div className="min-w-0"><p className="whitespace-pre-wrap break-words text-sm">{m.content}</p><p className={`mt-1 text-xs ${m.role === "visitor" ? "text-indigo-100" : "text-slate-500"}`}>{when(m.created_at)}{m.page ? `, on ${m.page}` : ""}</p></div>
              </div>
            ))}
      </section>
      <div className="space-y-2">
        <label htmlFor="chat-notes" className="text-sm font-medium text-slate-900">Your notes</label>
        <Textarea id="chat-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="bg-white" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={c.status} onValueChange={(v) => onSave(c.id, { status: v })}><SelectTrigger aria-label="Status" className="w-40 bg-white"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(STATUS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent></Select>
        <Button variant="outline" disabled={notes === (c.admin_notes ?? "")} onClick={() => onSave(c.id, { admin_notes: notes })}>Save notes</Button>
        <Button variant="outline" disabled={!messages?.length} onClick={download}><Download className="mr-2 h-4 w-4" />Download</Button>
        <Button variant="ghost" className="ml-auto text-red-700 hover:text-red-800" onClick={() => onDelete(c)}>Delete</Button>
      </div>
    </>
  );
}
