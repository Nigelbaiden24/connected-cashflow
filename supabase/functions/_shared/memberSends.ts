// How the agent sends signals and reports to members' accounts (2026-12-29).
// It can only propose. The administrator sees who would get it and what it says, then confirms. The database checks every
// send again (see send_to_members), so its rules on evidence, wording and draft quality can't be talked round.
const fn = (name: string, description: string, properties: Record<string, unknown>, required: string[]) => ({ type: "function", function: { name, description, parameters: { type: "object", properties, required, additionalProperties: false } } });
const str = { type: "string" };
const WHO = {
  audience: { ...str, enum: ["everyone", "members", "watchers", "people"], description: "everyone: every account. members: those with full access. watchers: people watching the coin (signals only). people: only those in person_ids" },
  person_ids: { type: "array", maxItems: 200, items: str, description: "user_id values from member_audience, for audience 'people'" },
  notify: { type: "boolean", description: "Also send a phone notification to those who allow them. Leave out unless the administrator asked for one" },
};
export const SEND_ACTIONS = [
  fn("send_signal", "Propose a signal for members' Signals tab: something measurable that has happened to a coin or the market, with the evidence. Only after analysis in this same answer. The administrator confirms it before anyone sees it.", {
    title: { ...str, description: "What happened, in under 90 characters" }, body: { ...str, description: "Two to five plain sentences: what happened, how unusual it is, what isn't known" },
    coin: { ...str, description: "CoinGecko id, e.g. bitcoin. Leave out for the whole market" },
    evidence: { type: "array", minItems: 1, maxItems: 8, items: { type: "object", properties: { text: { ...str, description: "The figure or fact, with its date" }, url: { ...str, description: "https address of the page it came from, as returned by a tool" } }, required: ["text", "url"] } }, ...WHO,
  }, ["title", "body", "evidence", "audience"]),
  fn("send_report", "Propose putting a finished research report in members' accounts. It opens in full for them, whether or not they pay. Published reports, or drafts scoring 75 or more. The administrator confirms it first.", {
    report_id: str, note: { ...str, description: "Optional: a sentence or two on why it was sent" }, ...WHO,
  }, ["report_id", "audience"]),
];
export const SEND_READS = [
  fn("member_audience", "Who can be sent signals and reports: how many are in each group, and people matching a name or email.", { search: { ...str, description: "Part of a name or email. Leave out for the totals only" } }, []),
  fn("sent_to_members", "The latest signals and reports sent to members, with how many opened each. Check it before proposing another on the same subject.", {}, []),
];
export const SEND_ACTION_NAMES = new Set(SEND_ACTIONS.map((t) => t.function.name)), SEND_READ_NAMES = new Set(SEND_READS.map((t) => t.function.name));
export const sendLabel = (name: string) => (name === "member_audience" ? "Checked who can be sent this" : name === "sent_to_members" ? "Checked what members were sent before" : null);

export const SEND_BRIEF = `
SENDING TO MEMBERS
You can put signals and reports in members' accounts with send_signal and send_report. Both only propose: the administrator confirms, and nobody receives anything until then.
- When asked for a signal, do the analysis first in this answer with your live tools, check sent_to_members for repeats, then call send_signal. If the evidence doesn't show anything unusual, say so and don't propose one.
- A signal says what happened, how it was measured and what isn't known. It never tells anyone to buy, sell or hold, never gives a target, entry or exit level, and never says a price will move. Your own view on a coin stays in this conversation with the administrator. This is a legal limit on promoting crypto in the UK, and the database refuses such wording.
- Every evidence link must be one a tool returned in this answer. Never write an address from memory.
- Send a report only by its id from generated_research_reports. If the wanted report doesn't exist, propose generate_research_report first and explain that it can be sent once it is finished and read.
- Use the audience the administrator named. If none was named, propose 'everyone' for a signal and 'members' for a report and say so. When one is refused, fix what the refusal says or explain it. Never reword a refused signal to hide the same advice.`;

export interface Send { key?: string; title?: string; body?: string; coin?: string; evidence?: unknown; report_id?: string; note?: string; audience?: string; person_ids?: string[]; notify?: boolean }
const uuid = (v: unknown): v is string => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(String(v));
const GROUP: Record<string, string> = { everyone: "everyone with an account", members: "members with full access", watchers: "the people watching this coin", people: "the people you named" };

/** Checks a send, or makes it. Every rule lives in the database, so this only passes the request on. */
export async function callSend(sb: any, name: string, a: Send, dry: boolean): Promise<{ id?: string; title: string; people: number; already_sent?: boolean }> {
  const report = name === "send_report", people = a.audience === "people" ? (a.person_ids ?? []) : null;
  if (report && !uuid(a.report_id)) throw new Error("Give the report's id.");
  if (people && (!people.length || !people.every(uuid))) throw new Error("Choose people by their user_id from member_audience.");
  const { data, error } = await sb.rpc("send_to_members", {
    _key: a.key, _kind: report ? "report" : "signal", _audience: a.audience ?? "", _people: people, _title: report ? null : a.title ?? "", _body: (report ? a.note : a.body) ?? "",
    _asset: report ? null : a.coin?.trim().toLowerCase() || null, _report: report ? a.report_id : null, _evidence: report ? [] : a.evidence ?? [], _notify: a.notify === true, _dry: dry,
  });
  if (error) throw new Error(/send_to_members|schema cache/.test(error.message) ? "Sending isn't installed on the live database yet: update 20270101090000_member_sends needs applying." : error.message);
  return data;
}

/** What the administrator reads before confirming: exactly who, and exactly what. */
export function describeSend(name: string, a: Send, checked?: { title: string; people: number }): string {
  const n = checked ? `${checked.people} ${checked.people === 1 ? "person" : "people"} (${GROUP[a.audience ?? ""] ?? "a group"})` : GROUP[a.audience ?? ""] ?? "members", phone = a.notify ? ", with a phone notification" : "";
  if (name === "send_report") return `Send the report "${checked?.title ?? a.report_id}" to ${n}${phone}.${a.note ? ` Note: ${a.note}` : ""}`;
  const ev = Array.isArray(a.evidence) ? (a.evidence as { text?: string; url?: string }[]).map((e) => `${e?.text ?? ""} (${e?.url ?? ""})`).join("; ") : "";
  return `Send this signal to ${n}${phone}. "${checked?.title ?? a.title}": ${a.body ?? ""} Evidence: ${ev}`;
}

/** Fetches a current price if the saved one is old, checks the send, and gives the proposal its own reference so confirming twice sends once. */
export async function proposeSend(sb: any, name: string, a: Send, refresh: () => Promise<unknown>): Promise<{ args: Send; summary: string }> {
  const args = { ...a, key: crypto.randomUUID() };
  if (name === "send_signal" && a.coin) await refresh().catch(() => {});
  return { args, summary: describeSend(name, args, await callSend(sb, name, args, true)) };
}

export async function runSend(sb: any, name: string, a: Send, notify: (id: string) => Promise<any>, refresh: () => Promise<unknown>) {
  if (!uuid(a.key)) throw new Error("Ask the agent to propose this again.");
  if (name === "send_signal" && a.coin) await refresh().catch(() => {});
  const r = await callSend(sb, name, a, false);
  if (!a.notify || r.already_sent) return { sent_to: r.people, title: r.title, ...(r.already_sent ? { note: "This had already been sent, so nobody was sent it twice." } : {}) };
  // The signal or report is in their accounts by now, so a notification that fails is reported and not treated as a failed send.
  const p = await notify(r.id!).catch((e: Error) => ({ error: e.message }));
  return { sent_to: r.people, title: r.title, notifications: p?.error ? `not sent: ${p.error}` : `${p?.notified ?? 0} of ${r.people} people` };
}

export async function readSends(sb: any, name: string, a: any): Promise<unknown> {
  if (name === "sent_to_members") {
    const { data, error } = await sb.from("member_sends").select("id,created_at,kind,title,audience,asset,recalled_at,member_send_recipients(opened_at)").order("created_at", { ascending: false }).limit(15);
    return error ? { error: error.message } : data.map(({ member_send_recipients: r, asset, ...x }: any) => ({ ...x, coin: asset?.id ?? null, sent_to: r.length, opened: r.filter((o: any) => o.opened_at).length }));
  }
  const { data, error } = await sb.rpc("member_audience");
  if (error) return { error: error.message };
  const all = (data ?? []) as any[], people = all.filter((p) => !p.is_admin), q = String(a?.search ?? "").trim().toLowerCase(), watching: Record<string, number> = {};
  for (const p of people) for (const c of p.watching ?? []) watching[c] = (watching[c] ?? 0) + 1;
  return {
    everyone: people.length, members_with_full_access: people.filter((p) => p.full_access).length, people_watching: watching, with_a_phone_or_browser_set_up: people.filter((p) => p.device).length,
    ...(q ? { matches: all.filter((p) => `${p.name ?? ""} ${p.email ?? ""}`.toLowerCase().includes(q)).slice(0, 15).map((p) => ({ user_id: p.user_id, name: p.name, email: p.email, full_access: p.full_access, administrator: p.is_admin })) } : {}),
  };
}
