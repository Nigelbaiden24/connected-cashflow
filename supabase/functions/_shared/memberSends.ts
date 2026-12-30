// How the agent runs the research and alerts desk (2026-12-29): it scans, writes alerts and reports, has them checked, and lines them up.
// What reaches clients it can only propose. The administrator sees who would get it and what it says, then confirms. The database checks every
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
export const DESK_ACTIONS = [
  fn("send_alert", "Propose sending a market alert the CIO has passed to every paying member, or as a test to the administrator alone. They confirm it first. Ask whether they or the business hold the coin before calling this: members are told the answer.", {
    alert_id: str, holding: { ...str, enum: ["none", "held"], description: "What the administrator told you in this conversation. Never assume it" }, test: { type: "boolean", description: "Send it only to the administrator" }, notify: { type: "boolean", description: "Phone notification too. Default true" },
  }, ["alert_id", "holding"]),
  fn("decline_alert", "Propose declining a market alert, with the reason.", { alert_id: str, reason: str }, ["alert_id", "reason"]),
];
const TYPES: Record<string, string> = { market_outlook: "the whole market: flows, positioning, sectors, rates", deep_dive: "everything about one coin or theme", fundamentals: "who uses a project, what it earns, what reaches holders", tokenomics: "supply, unlocks and who receives them", comparison: "two to four coins on the same measures", positioning: "futures, options and who is crowded", onchain: "network use, fees, stablecoins and security", sector: "one part of the market", macro: "rates, the dollar and policy", breaking: "one event, quickly", risk_alert: "a danger to coins clients may hold" };
export const SEND_READS = [
  fn("write_report", "Starts a full crypto research report. Runs at once, in the background, and takes about five minutes: the desk measures live market figures, reads primary sources, writes it, scores it, and the CIO checks it and sends it back once if needed. It is left in the drafts and nobody else sees it. Uses AI credits. At most ten in 24 hours and three in one answer.", {
    type: { ...str, enum: Object.keys(TYPES), description: Object.entries(TYPES).map(([k, v]) => `${k}: ${v}`).join("; ") }, topic: { ...str, description: "The subject as a working title, e.g. 'Ethereum: are fees recovering?'" }, question: { ...str, description: "The exact question it must answer, and anything your research found that it should test" },
    coins: { type: "array", maxItems: 4, items: str, description: "CoinGecko ids to measure live" }, ticker: { ...str, description: "Only for a report on one coin" }, sources: { type: "array", maxItems: 5, items: str, description: "https pages your tools opened in this answer that it should read" },
  }, ["type", "topic", "question"]),
  fn("reports_desk", "The latest crypto reports: the stage of each, its score, the CIO's ruling and why any was held.", {}, []),
  fn("resume_report", "Starts a report's CIO check again when reports_desk shows it has stopped part way.", { report_id: str }, ["report_id"]),
  fn("scan_market", "Checks about 20 large coins with live data and lists the ones doing something unusual against their own past, by fixed rules. Free. Use it when asked what deserves an alert.", {}, []),
  fn("prepare_alert", "Starts a market alert on one coin. The desk measures price, volume, volatility, futures, funding, options and order books, drafts the alert, revises its own draft, and the CIO checks it. It then waits under Market alerts for the administrator to approve or decline. Refused when nothing unusual has happened. Takes two to four minutes in the background.", {
    coin: { ...str, description: "CoinGecko id, e.g. bitcoin" },
    reported: { type: "array", maxItems: 3, description: "News from around the same time that your tools returned in this answer. Readers are told it isn't shown to be the cause", items: { type: "object", properties: { text: { ...str, description: "What was reported, by whom and when, in one neutral sentence" }, url: { ...str, description: "https address your tool returned" } }, required: ["text", "url"] } },
  }, ["coin"]),
  fn("market_alerts", "The latest market alerts: what stage each is at, the CIO's ruling and why any was held.", {}, []),
  fn("member_audience", "Who can be sent alerts and reports: how many are in each group, and people matching a name or email.", { search: { ...str, description: "Part of a name or email. Leave out for the totals only" } }, []),
  fn("sent_to_members", "The latest alerts and reports sent to members, with how many opened each. Check it before proposing another on the same subject.", {}, []),
];
export const SEND_ACTION_NAMES = new Set(SEND_ACTIONS.map((t) => t.function.name)), SEND_READ_NAMES = new Set(SEND_READS.map((t) => t.function.name)), DESK_ACTION_NAMES = new Set(DESK_ACTIONS.map((t) => t.function.name));
const LABELS: Record<string, string> = { member_audience: "Checked who can be sent this", sent_to_members: "Checked what members were sent before", scan_market: "Scanned the market for unusual moves", prepare_alert: "Started a market alert", market_alerts: "Checked the market alerts", write_report: "Started a research report", reports_desk: "Checked the research reports", resume_report: "Restarted a report's check" };
export const sendLabel = (name: string) => LABELS[name] ?? null;

export const SEND_BRIEF = `
YOU RUN THE CRYPTO DESK
You run FlowPulse's alerts and research from start to finish: finding what matters, starting alerts and reports without asking, following each through the CIO, and lining up what is ready. The administrator makes one decision: what goes out to clients. You act when asked. Nothing runs on a timer unless the administrator has switched on automatic mode, at the top of Market alerts. You can't switch it on, and shouldn't suggest it to get round an approval.
- "Run the desk", or a question about what to cover: read crypto_market, crypto_flows, crypto_strength, scan_market, reports_desk, market_alerts and sent_to_members. Then start prepare_alert for what is truly unusual, after studying it, and write_report for the one or two questions that matter most now. Finish with a short list: started, ready to go out, held and why, and what you chose to leave alone.
- Choose subjects a paying reader can't answer from the headlines: price against use, who is crowded, supply about to arrive, money moving between networks, a widely repeated claim the figures don't support. Give write_report the exact question, what you found, and the pages worth reading.
- A good month of coverage: a market_outlook each week, one fundamentals or comparison report each week, positioning and onchain when they say something new, tokenomics ahead of a large unlock, risk_alert when a coin clients may hold is in danger. Suggest the next one when asked. Don't repeat a subject unless the evidence has changed.
- write_report takes about five minutes. Say it has started and don't wait for it. When asked how it is going, use reports_desk. If the CIO held one, explain the reason in plain words and say what evidence would cure it.
- When a report has passed, propose set_report_status promoted to publish it, or send_report. When an alert has passed, ask whether they or the business hold the coin, then propose send_alert.
- FlowPulse doesn't sell picks, model portfolios to copy, targets or signals, as some rivals do. UK law doesn't let an unauthorised firm promote crypto that way. It competes on evidence, clear reasoning and honesty about what isn't known. If asked for a pick to send to clients, say so and offer the research behind the question.

MARKET ALERTS AND SENDING TO MEMBERS
Alerts go to paying members who trade crypto. Everything here is about crypto only: no company shares.
- When asked for an alert, or what deserves one, use scan_market. For the coin chosen, study it with your live tools first: crypto_facts, crypto_outlook, price_history, what_changed and recent news. Then check sent_to_members and market_alerts for repeats and call prepare_alert. Pass up to three news reports your tools returned in this answer.
- prepare_alert has its own live study, drafting, self-revision and CIO check. You can't write the alert's words yourself, and you can't override the CIO. Tell the administrator it will be ready to approve or decline in a few minutes, under Market alerts or here.
- If nothing is unusual, say so. A quiet market needs no alert. If an alert was held, explain the reason and don't restart it to get round the CIO.
- An alert says what happened, how rare it is, what points each way and what isn't known. It never tells anyone to buy, sell or hold, gives a target or says a price will move. Your own view on a coin stays in this conversation with the administrator. This is a legal limit on promoting crypto in the UK.
- send_report puts a finished crypto research report in members' accounts. It only proposes: the administrator confirms. Use an id from generated_research_reports whose asset_type is crypto. If the wanted report doesn't exist, start it with write_report. Propose 'members' if no audience was named. When one is refused, fix what the refusal says or explain it.`;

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

/** What the administrator confirms before an alert goes out. Checked against the live price and the database first. */
export async function proposeDesk(sb: any, name: string, a: any, call: (body: Record<string, unknown>) => Promise<any>): Promise<{ args: any; summary: string }> {
  if (!uuid(a.alert_id)) throw new Error("Give the alert's id from market_alerts.");
  const { data: row, error } = await sb.from("market_alerts").select("status,alert,asset_id,study").eq("id", a.alert_id).maybeSingle(); if (error) throw new Error(error.message); if (!row) throw new Error("That alert doesn't exist.");
  const title = row.alert?.title ?? row.asset_id;
  if (name === "decline_alert") { if (row.status === "approved" || row.status === "declined") throw new Error("That alert has already been decided."); return { args: { alert_id: a.alert_id, reason: String(a.reason ?? "").slice(0, 500), title }, summary: `Decline the alert "${title}". Reason: ${String(a.reason ?? "").slice(0, 300)}` }; }
  if (a.holding !== "none" && a.holding !== "held") throw new Error("Ask the administrator whether they or the business hold this coin.");
  const args = { alert_id: a.alert_id, holding: a.holding, test: a.test === true, notify: a.notify !== false, title }, d = await call({ action: "approve", id: a.alert_id, holding: a.holding, notify: args.notify, test: args.test, dry: true });
  if (d?.error) throw new Error(d.error); if (d?.already_sent) throw new Error("That alert has already been sent.");
  return { args, summary: `${args.test ? "Send a test of the alert" : "Send the alert"} "${title}" to ${args.test ? "you alone" : `${d.people} paying ${d.people === 1 ? "member" : "members"}`}${args.notify ? ", with a phone notification" : ""}. Email: ${d.email ?? 0}. Text: ${d.text ?? 0}. Readers are told that ${args.holding === "held" ? "you or the business hold" : "neither you nor the business holds"} ${row.study?.coin?.name ?? "the coin"}.` };
}
export const describeDesk = (name: string, a: any) => (name === "decline_alert" ? `Decline the alert "${a.title ?? a.alert_id}"` : `${a.test ? "Send a test of" : "Send"} the alert "${a.title ?? a.alert_id}"`);
export async function runDesk(sb: any, name: string, a: any, call: (body: Record<string, unknown>) => Promise<any>) {
  if (name === "decline_alert") { const { error } = await sb.rpc("decline_market_alert", { _id: a.alert_id, _reason: a.reason ?? null }); if (error) throw new Error(error.message); return { declined: true }; }
  const r = await call({ action: "approve", id: a.alert_id, holding: a.holding, notify: a.notify !== false, test: a.test === true, dry: false }); if (r?.error) throw new Error(r.error); return r;
}
/** Starts a report with only the pages the agent opened itself. */
export async function startReport(a: any, by: string, knows: (u: string) => boolean, call: (body: Record<string, unknown>) => Promise<any>) {
  if (!(a?.type in TYPES)) throw new Error("Choose a report type."); if (String(a.question ?? "").trim().length < 15) throw new Error("Say what question the report must answer.");
  const pages = (Array.isArray(a.sources) ? a.sources : []).map((u: unknown) => String(u).trim()).filter((u: string) => u.startsWith("https://") && knows(u)).slice(0, 5);
  const r = await call({ assetType: "crypto", topic: a.topic, ticker: a.ticker, reportType: a.type, coins: a.coins, question: a.question, extraUrls: pages, by }); if (r?.error) throw new Error(r.error);
  return { being_written: true, report_id: r.id, pages_included: pages.length, note: "It will be measured, written, scored and checked by the CIO in about five minutes, then wait in the crypto report drafts. Only the administrator can publish or send it." };
}

export async function readSends(sb: any, name: string, a: any): Promise<unknown> {
  if (name === "reports_desk") {
    const { data, error } = await sb.from("generated_research_reports").select("id,created_at,title,ticker,status,report_type,quality_score,cio:intelligence->cio,score:intelligence->score").eq("asset_type", "crypto").order("created_at", { ascending: false }).limit(15);
    return error ? { error: error.message } : data.map(({ cio, score, ...x }: any) => ({ ...x, quality_score: score ?? x.quality_score, stage: cio?.state === "writing" && Date.now() - Date.parse(cio.at) > 600_000 ? "stopped while being written: start it again" : cio?.state ?? "not checked by the CIO", ...(cio?.state && cio.state !== "writing" ? { cio: { headline: cio.headline, corrected: cio.round > 0, faults: cio.state === "held" ? cio.faults : undefined, strongest_doubt: cio.strongest_doubt, note: cio.note } } : {}) }));
  }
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
