// How the agent sends reports to members' accounts and starts market alerts (2026-12-29).
// It can only propose. The administrator sees who would get it and what it says, then confirms. The database checks every
// send again (see send_to_members), so its rules on evidence, wording and draft quality can't be talked round.
const fn = (name: string, description: string, properties: Record<string, unknown>, required: string[]) => ({ type: "function", function: { name, description, parameters: { type: "object", properties, required, additionalProperties: false } } });
const str = { type: "string" };
const WHO = {
  audience: { ...str, enum: ["everyone", "members", "people"], description: "everyone: every account. members: those with full access. people: only those in person_ids" },
  person_ids: { type: "array", maxItems: 200, items: str, description: "user_id values from member_audience, for audience 'people'" },
  notify: { type: "boolean", description: "Also send a phone notification to those who allow them. Leave out unless the administrator asked for one" },
};
export const SEND_ACTIONS = [
  fn("send_report", "Propose putting a finished crypto research report in members' accounts. It opens in full for them, whether or not they pay. Published reports, or drafts scoring 75 or more. The administrator confirms it first.", {
    report_id: str, note: { ...str, description: "Optional: a sentence or two on why it was sent" }, ...WHO,
  }, ["report_id", "audience"]),
];
export const SEND_READS = [
  fn("scan_market", "Checks about 20 large coins with live data and lists the ones doing something unusual against their own past, by fixed rules. Free. Use it when asked what deserves an alert.", {}, []),
  fn("prepare_alert", "Starts a market alert on one coin. The desk measures price, volume, volatility, futures, funding, options and order books, drafts the alert, revises its own draft, and the CIO checks it. It then waits under Market alerts for the administrator to approve or decline. Refused when nothing unusual has happened. Takes two to four minutes in the background.", {
    coin: { ...str, description: "CoinGecko id, e.g. bitcoin" },
    reported: { type: "array", maxItems: 3, description: "News from around the same time that your tools returned in this answer. Readers are told it isn't shown to be the cause", items: { type: "object", properties: { text: { ...str, description: "What was reported, by whom and when, in one neutral sentence" }, url: { ...str, description: "https address your tool returned" } }, required: ["text", "url"] } },
  }, ["coin"]),
  fn("market_alerts", "The latest market alerts: what stage each is at, the CIO's ruling and why any was held.", {}, []),
  fn("member_audience", "Who can be sent alerts and reports: how many are in each group, and people matching a name or email.", { search: { ...str, description: "Part of a name or email. Leave out for the totals only" } }, []),
  fn("sent_to_members", "The latest alerts and reports sent to members, with how many opened each. Check it before proposing another on the same subject.", {}, []),
];
export const SEND_ACTION_NAMES = new Set(SEND_ACTIONS.map((t) => t.function.name)), SEND_READ_NAMES = new Set(SEND_READS.map((t) => t.function.name));
const LABELS: Record<string, string> = { member_audience: "Checked who can be sent this", sent_to_members: "Checked what members were sent before", scan_market: "Scanned the market for unusual moves", prepare_alert: "Started a market alert", market_alerts: "Checked the market alerts" };
export const sendLabel = (name: string) => LABELS[name] ?? null;

export const SEND_BRIEF = `
MARKET ALERTS AND SENDING TO MEMBERS
Alerts go to paying members who trade crypto. Everything here is about crypto only: no company shares.
- When asked for an alert, or what deserves one, use scan_market. For the coin chosen, study it with your live tools first: crypto_facts, crypto_outlook, price_history, what_changed and recent news. Then check sent_to_members and market_alerts for repeats and call prepare_alert. Pass up to three news reports your tools returned in this answer.
- prepare_alert has its own live study, drafting, self-revision and CIO check. You can't write or send the alert yourself, and you can't override the CIO. Tell the administrator it will be under Market alerts in a few minutes to approve or decline.
- If nothing is unusual, say so. A quiet market needs no alert. If an alert was held, explain the reason and don't restart it to get round the CIO.
- An alert says what happened, how rare it is, what points each way and what isn't known. It never tells anyone to buy, sell or hold, gives a target or says a price will move. Your own view on a coin stays in this conversation with the administrator. This is a legal limit on promoting crypto in the UK.
- send_report puts a finished crypto research report in members' accounts. It only proposes: the administrator confirms. Use an id from generated_research_reports whose asset_type is crypto. If the wanted report doesn't exist, propose generate_research_report first. Propose 'members' if no audience was named. When one is refused, fix what the refusal says or explain it.`;

export interface Send { key?: string; report_id?: string; note?: string; audience?: string; person_ids?: string[]; notify?: boolean }
const uuid = (v: unknown): v is string => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(String(v));
const GROUP: Record<string, string> = { everyone: "everyone with an account", members: "members with full access", people: "the people you named" };

/** Checks a send, or makes it. Every rule on quality and who it reaches lives in the database. */
export async function callSend(sb: any, a: Send, dry: boolean): Promise<{ id?: string; title: string; people: number; already_sent?: boolean }> {
  const people = a.audience === "people" ? (a.person_ids ?? []) : null;
  if (!uuid(a.report_id)) throw new Error("Give the report's id.");
  if (people && (!people.length || !people.every(uuid))) throw new Error("Choose people by their user_id from member_audience.");
  const { data: r, error: e } = await sb.from("generated_research_reports").select("asset_type").eq("id", a.report_id).maybeSingle();
  if (e) throw new Error(e.message); if (r && r.asset_type !== "crypto") throw new Error("FlowPulse covers crypto only, and that report is about a company.");
  const { data, error } = await sb.rpc("send_to_members", { _key: a.key, _kind: "report", _audience: a.audience ?? "", _people: people, _title: null, _body: a.note ?? "", _asset: null, _report: a.report_id, _evidence: [], _notify: a.notify === true, _dry: dry });
  if (error) throw new Error(/send_to_members|schema cache/.test(error.message) ? "Sending isn't installed on the live database yet: update 20270101090000_member_sends needs applying." : error.message);
  return data;
}

/** What the administrator reads before confirming: exactly who, and exactly what. */
export function describeSend(a: Send, checked?: { title: string; people: number }): string {
  const n = checked ? `${checked.people} ${checked.people === 1 ? "person" : "people"} (${GROUP[a.audience ?? ""] ?? "a group"})` : GROUP[a.audience ?? ""] ?? "members";
  return `Send the report "${checked?.title ?? a.report_id}" to ${n}${a.notify ? ", with a phone notification" : ""}.${a.note ? ` Note: ${a.note}` : ""}`;
}

/** Checks the send and gives the proposal its own reference, so confirming twice sends once. */
export async function proposeSend(sb: any, a: Send): Promise<{ args: Send; summary: string }> {
  const args = { ...a, key: crypto.randomUUID() };
  return { args, summary: describeSend(args, await callSend(sb, args, true)) };
}

export async function runSend(sb: any, a: Send, notify: (id: string) => Promise<any>) {
  if (!uuid(a.key)) throw new Error("Ask the agent to propose this again.");
  const r = await callSend(sb, a, false);
  if (!a.notify || r.already_sent) return { sent_to: r.people, title: r.title, ...(r.already_sent ? { note: "This had already been sent, so nobody was sent it twice." } : {}) };
  // The report is in their accounts by now, so a notification that fails is reported and not treated as a failed send.
  const p = await notify(r.id!).catch((e: Error) => ({ error: e.message }));
  return { sent_to: r.people, title: r.title, notifications: p?.error ? `not sent: ${p.error}` : `${p?.notified ?? 0} of ${r.people} people` };
}

export async function readSends(sb: any, name: string, a: any): Promise<unknown> {
  if (name === "market_alerts") {
    const { data, error } = await sb.from("market_alerts").select("id,created_at,asset_id,status,stage,note,expires_at,cio,alert").order("created_at", { ascending: false }).limit(12);
    return error ? { error: error.message } : data.map(({ cio, alert, ...x }: any) => ({ ...x, title: alert?.title ?? null, cio: cio ? { ruling: cio.ruling, headline: cio.headline, strongest_doubt: cio.strongest_doubt } : null }));
  }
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
