// Official figures for the FlowPulse Agent, read straight from the bodies that publish them: US company filings (SEC), UK company
// accounts, charges and owners (Companies House), sold property prices (HM Land Registry), and rates and economic figures (Bank of
// England, ONS, US Treasury, New York Fed, Bureau of Labor Statistics). All free and none use AI. Runs only when asked.
// Each result is kept as an opened page under its real address, so the evidence checks can confirm a figure against it.

export interface OfficialIO { record: (url: string, text: string) => void; meet: (text: string) => void }
type Num = number | null;
const UA = "FlowPulse research client";
/** The SEC asks automated readers to say who they are. This is the contact FlowPulse already gives it in analyst-pipeline. */
export const SEC_UA = "FlowPulse Analyst contact@flowpulse.co.uk";
const DAY = 86_400_000;

async function raw(url: string, ua = UA, ms = 20_000): Promise<string | null> {
  try { const r = await fetch(url, { headers: { "User-Agent": ua }, signal: AbortSignal.timeout(ms) }); return r.ok ? await r.text() : null; } catch { return null; }
}
async function data(url: string, ua = UA, ms = 20_000): Promise<any> { const t = await raw(url, ua, ms); try { return t ? JSON.parse(t) : null; } catch { return null; } }
const short = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const r1 = (n: number) => Math.round(n * 10) / 10, r2 = (n: number) => Math.round(n * 100) / 100;
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", pound: "£", hellip: "…", mdash: "-", ndash: "-", rsquo: "'", lsquo: "'" };
const plain = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&([a-z]+);/gi, (m, e) => ENT[e.toLowerCase()] ?? m).replace(/\s+/g, " ").trim();
/** Written in full, and in millions when large, so the figure can be quoted either way. */
export const figure = (n: number, unit: string) => `${unit} ${n.toLocaleString("en-GB", { maximumFractionDigits: 2 })}${Math.abs(n) >= 1e6 ? ` (${r1(n / 1e6).toLocaleString("en-GB")}m)` : ""}`;

// ───────── US companies: SEC ─────────
interface Fact { start?: string; end: string; val: number; accn: string; form: string; filed: string }
interface Picked extends Fact { label: string; tag: string }
/** Most complete heading first: a company may use several, or change over the years. */
const FLOWS: [string, string[]][] = [
  ["Revenue", ["Revenues", "RevenuesNetOfInterestExpense", "RevenueFromContractWithCustomerExcludingAssessedTax", "RevenueFromContractWithCustomerIncludingAssessedTax", "SalesRevenueNet", "Revenue"]],
  ["Operating profit", ["OperatingIncomeLoss", "ProfitLossFromOperatingActivities"]],
  ["Net profit", ["NetIncomeLoss", "ProfitLossAttributableToOwnersOfParent", "ProfitLoss"]],
  ["Cash from operations", ["NetCashProvidedByUsedInOperatingActivities", "NetCashProvidedByUsedInOperatingActivitiesContinuingOperations", "CashFlowsFromUsedInOperatingActivities"]],
  ["Capital spending", ["PaymentsToAcquirePropertyPlantAndEquipment", "PaymentsToAcquireProductiveAssets", "PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities"]],
  ["Interest cost", ["InterestExpense", "InterestExpenseNonoperating", "InterestExpenseDebt"]],
  ["Dividends paid", ["PaymentsOfDividendsCommonStock", "PaymentsOfDividends", "DividendsPaidClassifiedAsFinancingActivities"]],
  ["Share buybacks", ["PaymentsForRepurchaseOfCommonStock"]],
];
const BALANCES: [string, string[]][] = [
  ["Cash", ["CashAndCashEquivalentsAtCarryingValue", "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents", "CashAndCashEquivalents"]],
  ["Long-term debt, including the part due within a year", ["LongTermDebt"]],
  ["Long-term debt due after a year", ["LongTermDebtNoncurrent"]],
  ["Long-term debt due within a year", ["LongTermDebtCurrent"]],
  ["Short-term borrowing", ["ShortTermBorrowings", "CommercialPaper"]],
  ["Shareholders' equity", ["StockholdersEquity", "EquityAttributableToOwnersOfParent", "Equity"]],
];
const ANNUAL = /^(10-K|20-F|40-F)/, isYear = (f: Fact) => !!f.start && days(f.start, f.end) >= 340 && days(f.start, f.end) <= 385;
const better = (a: Fact | undefined, b: Fact) => !a || b.filed > a.filed;

/** The unit a filer uses for money, judged by which has the most recent figures. */
function currencyOf(sets: any[]): string | null {
  let best: { cur: string; end: string; n: number } | null = null;
  for (const s of sets) for (const tag of ["Assets", "NetIncomeLoss", "ProfitLoss"]) for (const [cur, l] of Object.entries((s?.[tag]?.units ?? {}) as Record<string, Fact[]>)) {
    if (!/^[A-Z]{3}$/.test(cur) || !l.length) continue; const end = l.reduce((m, f) => (f.end > m ? f.end : m), "");
    if (!best || end > best.end || (end === best.end && l.length > best.n)) best = { cur, end, n: l.length };
  }
  return best?.cur ?? null;
}

/** Annual figures for the last four financial years, the newest balance sheet, and the latest quarter against a year before. */
export function filedFigures(facts: any, most = 4) {
  const sets = [facts?.facts?.["us-gaap"], facts?.facts?.["ifrs-full"]].filter(Boolean), cur = currencyOf(sets); if (!cur) return null;
  const all = (tag: string): Fact[] => sets.flatMap((s) => (s?.[tag]?.units?.[cur] ?? []) as Fact[]);
  const pick = (label: string, tags: string[], ok: (f: Fact) => boolean) => {
    const out = new Map<string, Picked>();
    for (const tag of tags) { const mine = new Map<string, Fact>(); for (const f of all(tag)) if (ok(f) && better(mine.get(f.end), f)) mine.set(f.end, f); for (const [end, f] of mine) if (!out.has(end)) out.set(end, { ...f, label, tag }); }
    return out;
  };
  const flows = FLOWS.map(([l, t]) => pick(l, t, (f) => ANNUAL.test(f.form) && isYear(f))), ends = [...new Set(flows.slice(0, 3).flatMap((m) => [...m.keys()]))].sort().reverse().slice(0, most);
  if (!ends.length) return null;
  const balances = BALANCES.map(([l, t]) => pick(l, t, (f) => !f.start)), newest = balances.flatMap((m) => [...m.keys()]).sort().at(-1) ?? ends[0]!;
  const years = ends.map((end) => {
    const rows = [...flows, ...balances].flatMap((m) => { const f = m.get(end); return f ? [f] : []; });
    return { end, rows, worked: workedOut(rows) };
  });
  const latest = newest > ends[0]! ? (() => { const rows = balances.flatMap((m) => { const f = m.get(newest); return f ? [f] : []; }); return { end: newest, rows, worked: workedOut(rows) }; })() : null;
  // The latest quarter reported on its own, with the same quarter a year before.
  const quarters = FLOWS.slice(0, 3).flatMap(([l, t]) => {
    const m = pick(l, t, (f) => !!f.start && days(f.start, f.end) >= 80 && days(f.start, f.end) <= 100), end = [...m.keys()].sort().at(-1); if (!end || end <= ends[0]!) return [];
    const now = m.get(end)!, before = [...m.values()].find((f) => Math.abs(days(f.end, end) - 364) <= 8);
    return [{ now, before: before ?? null }];
  });
  const tags = new Set(flows[0]!.size ? years.flatMap((y) => y.rows.filter((r) => r.label === "Revenue").map((r) => r.tag)) : []);
  const count = (facts?.facts?.dei?.EntityCommonStockSharesOutstanding?.units?.shares ?? []) as Fact[], shares = count.length ? count.reduce((a, b) => (b.end > a.end || (b.end === a.end && b.filed > a.filed) ? b : a)) : null;
  return { currency: cur, years, latest, quarters, shares: shares && shares.end >= ends[0]! ? shares : null, headings_changed: tags.size > 1 };
}
/** Sums made only from figures in the same filing on the same date. A missing figure is never treated as nil. */
export function workedOut(rows: Picked[]): { label: string; val: number; how: string; accn: string }[] {
  const at = (l: string) => rows.find((r) => r.label === l), out: { label: string; val: number; how: string; accn: string }[] = [], ops = at("Cash from operations"), spend = at("Capital spending"), cash = at("Cash");
  if (ops && spend && ops.accn === spend.accn) out.push({ label: "Free cash flow", val: ops.val - Math.abs(spend.val), how: "cash from operations less capital spending", accn: ops.accn });
  const whole = at("Long-term debt, including the part due within a year"), later = at("Long-term debt due after a year"), soon = at("Long-term debt due within a year"), brief = at("Short-term borrowing");
  const debt = later && soon ? [later, soon] : whole ? [whole] : later ? [later] : [];
  if (cash && debt.length && debt.every((d) => d.accn === cash.accn)) {
    const parts = [...debt, ...(brief && brief.accn === cash.accn ? [brief] : [])];
    out.push({ label: "Net debt", val: parts.reduce((s, d) => s + d.val, 0) - cash.val, how: `${parts.map((p) => p.label.toLowerCase()).join(" plus ")}, less cash. Leases and other investments are left out`, accn: cash.accn });
  }
  return out;
}

export interface Trade { date: string; role: string; code: string; shares: number; price: Num; planned: boolean }
/** Open-market buying and selling in one Form 4. Awards, gifts, tax and option exercises are left out. */
export function insiderTrades(xml: string): Trade[] {
  const one = (s: string, tag: string) => { const m = s.match(new RegExp(`<${tag}>\\s*(?:<value>)?\\s*([^<]*)`)); return m ? m[1]!.trim() : ""; }, yes = (s: string, tag: string) => /^(1|true)$/i.test(one(s, tag));
  const role = plain(one(xml, "officerTitle")) || (yes(xml, "isDirector") ? "Director" : yes(xml, "isTenPercentOwner") ? "Holder of over 10%" : "Insider"), planned = yes(xml, "aff10b5One");
  return [...xml.matchAll(/<nonDerivativeTransaction>([\s\S]*?)<\/nonDerivativeTransaction>/g)].flatMap((m) => {
    const t = m[1]!, code = one(t, "transactionCode"), shares = Number(one(t, "transactionShares")), price = Number(one(t, "transactionPricePerShare"));
    return (code === "P" || code === "S") && shares > 0 ? [{ date: one(t, "transactionDate").slice(0, 10), role: short(role, 60), code, shares, price: price > 0 ? price : null, planned }] : [];
  });
}

let tickers: Map<string, { cik: number; name: string }> | null = null;
async function cikOf(symbol: string): Promise<{ cik: number; name: string } | null | undefined> {
  if (/^\d{1,10}$/.test(symbol)) return { cik: Number(symbol), name: "" };
  if (!tickers) { const d = await data("https://www.sec.gov/files/company_tickers.json", SEC_UA); if (!d) return undefined; tickers = new Map(Object.values(d as Record<string, any>).map((x) => [String(x.ticker).toUpperCase(), { cik: Number(x.cik_str), name: String(x.title) }])); }
  return tickers.get(symbol) ?? tickers.get(symbol.replace(/\./g, "-")) ?? null;
}

/** Everything a US-registered company has tagged, or null. */
export async function secFacts(symbol: string): Promise<any> { const who = await cikOf(symbol); return who ? await data(`https://data.sec.gov/api/xbrl/companyfacts/CIK${String(who.cik).padStart(10, "0")}.json`, SEC_UA, 40_000) : null; }

/** A US-registered company's yearly filings, newest first, or null. */
export async function annualFilings(symbol: string): Promise<{ name: string; list: { url: string; filed: string; form: string }[] } | null> {
  const who = await cikOf(symbol); if (!who) return null; const d = await data(`https://data.sec.gov/submissions/CIK${String(who.cik).padStart(10, "0")}.json`, SEC_UA), f = d?.filings?.recent; if (!f) return null;
  const yearly = (x: any) => (x.form as string[]).flatMap((form, i) => (/^(10-K|20-F)$/.test(form) && x.primaryDocument[i] ? [{ form, filed: x.filingDate[i] as string, url: `https://www.sec.gov/Archives/edgar/data/${who.cik}/${x.accessionNumber[i].replace(/-/g, "")}/${x.primaryDocument[i]}` }] : [])), list = yearly(f);
  // Large banks file thousands of papers a month, so last year's report can be on an older page of the list.
  if (list.length === 1) { const at = Date.parse(list[0]!.filed), back = (n: number) => new Date(at - n * 86_400_000).toISOString().slice(0, 10), pages = ((d.filings.files ?? []) as any[]).filter((p) => p.filingFrom <= back(320) && p.filingTo >= back(410)).slice(0, 6); for (const p of await Promise.all(pages.map((p) => data(`https://data.sec.gov/submissions/${p.name}`, SEC_UA)))) if (p?.form) list.push(...yearly(p)); list.sort((a, b) => (a.filed < b.filed ? 1 : -1)); }
  return { name: short(d.name, 100), list: list.slice(0, 2) };
}
export const secPage = (url: string) => raw(url, SEC_UA, 45_000);

async function usFilings(a: any, io: OfficialIO) {
  const symbol = String(a?.symbol ?? "").trim().toUpperCase(); if (!/^[A-Z0-9][A-Z0-9.\-]{0,11}$/.test(symbol)) return { error: "Give a US share code such as MSFT, or the company's SEC number." };
  const who = await cikOf(symbol); if (who === undefined) return { error: "The SEC's list of companies didn't answer. Say so, or read the filing on the company's own site." };
  if (!who) return { error: "That code isn't registered with the SEC. This tool covers US-listed companies only: use uk_company for UK ones, and the company's own results elsewhere." };
  const id = String(who.cik).padStart(10, "0"), [subs, facts] = await Promise.all([data(`https://data.sec.gov/submissions/CIK${id}.json`, SEC_UA), data(`https://data.sec.gov/api/xbrl/companyfacts/CIK${id}.json`, SEC_UA, 40_000)]);
  if (!subs) return { error: "The SEC's filing list didn't answer. Try again shortly." };
  const f = subs.filings?.recent ?? {}, n = (f.form ?? []).length as number, folder = (accn: string) => `https://www.sec.gov/Archives/edgar/data/${who.cik}/${accn.replace(/-/g, "")}/`;
  const link = (accn: string) => { const i = (f.accessionNumber ?? []).indexOf(accn); return i >= 0 && f.primaryDocument[i] ? `${folder(accn)}${f.primaryDocument[i]}` : folder(accn); };
  const recent: { form: string; filed: string; about?: string; url: string }[] = [];
  for (let i = 0; i < n && recent.length < 8; i++) if (/^(10-K|10-Q|8-K|20-F|6-K|40-F|S-1|S-3|SC 13D|SCHEDULE 13D|NT 10|DEFM14A)/.test(f.form[i])) recent.push({ form: f.form[i], filed: f.filingDate[i], ...(f.items?.[i] ? { about: itemsOf(f.items[i]) } : {}), url: link(f.accessionNumber[i]) });
  const got = filedFigures(facts), name = short(subs.name || who.name, 100), pages = new Map<string, string[]>(), put = (accn: string, line: string) => { const l = pages.get(accn) ?? []; l.push(line); pages.set(accn, l); };
  if (got) {
    for (const y of [...(got.latest ? [got.latest] : []), ...got.years]) { for (const r of y.rows) put(r.accn, `${r.label}, ${r.start ? "year to" : "at"} ${r.end}: ${figure(r.val, got.currency)}`); for (const w of y.worked) put(w.accn, `${w.label}, ${y.end}: ${figure(w.val, got.currency)}. Worked out as ${w.how}`); }
    for (const q of got.quarters) for (const r of [q.now, q.before]) if (r) put(r.accn, `${r.label}, quarter to ${r.end}: ${figure(r.val, got.currency)}`);
    if (got.shares) put(got.shares.accn, `Shares in issue at ${got.shares.end}: ${figure(got.shares.val, "").trim()}`);
  }
  for (const [accn, l] of pages) io.record(link(accn), `${name}. Figures as filed with the SEC.\n${l.join("\n")}`);
  // Directors' and officers' own dealing over six months, at most twelve filings.
  const since = new Date(Date.now() - 182 * DAY).toISOString().slice(0, 10), forms: string[] = [];
  let total = 0; for (let i = 0; i < n; i++) if (f.form[i] === "4" && f.filingDate[i] >= since) { total++; if (forms.length < 12) forms.push(`${folder(f.accessionNumber[i])}${String(f.primaryDocument[i]).replace(/^xsl[^/]+\//, "")}`); }
  const trades: Trade[] = []; let read = 0;
  for (let i = 0; i < forms.length; i += 4) for (const x of await Promise.all(forms.slice(i, i + 4).map((u) => raw(u, SEC_UA, 12_000)))) if (x) { read++; trades.push(...insiderTrades(x)); }
  const sum = (code: string) => { const l = trades.filter((t) => t.code === code); return { trades: l.length, shares: Math.round(l.reduce((s, t) => s + t.shares, 0)), value_usd: Math.round(l.reduce((s, t) => s + t.shares * (t.price ?? 0), 0)), ...(code === "S" ? { under_a_set_plan: l.filter((t) => t.planned).length } : {}), who: [...new Set(l.map((t) => t.role))].slice(0, 5) }; };
  io.meet(JSON.stringify(recent));
  return {
    company: name, sec_number: who.cik, industry: subs.sicDescription, year_end: subs.fiscalYearEnd,
    ...(got ? { currency: got.currency, figures: [...pages].slice(0, 5).map(([accn, l]) => ({ source_url: link(accn), lines: l })), ...(got.shares ? {} : { shares: "No current total was given, often because there are several classes of share. Read the front page of the latest filing." }), ...(got.headings_changed ? { note: "Revenue was reported under different headings in different years, so check the years compare." } : {}) } : { figures: "No tagged annual figures were found. Read the latest filing instead." }),
    insiders_six_months: forms.length ? { filings: total, read, ...(total > read ? { note: "Only the latest were read." } : {}), ...(read ? { bought: sum("P"), sold: sum("S") } : { note: "The filings didn't open." }), how: "Open-market dealing only. Selling is often routine or under a plan set earlier; buying with their own money says more." } : "No filings",
    recent_filings: recent, use: "These figures count as read: give value_stock and your evidence the source_url beside them. Banks, insurers and property companies need their own measures. The commentary, risks and segments are in the filing itself.",
  };
}
const ITEMS: Record<string, string> = { "1.01": "major contract", "1.02": "contract ended", "1.03": "bankruptcy", "2.01": "purchase or sale completed", "2.02": "results", "2.03": "new borrowing", "2.05": "restructuring", "2.06": "write-down", "3.01": "delisting notice", "3.02": "new shares sold privately", "4.01": "auditor changed", "4.02": "past accounts can't be relied on", "5.02": "directors or senior staff changed", "7.01": "statement to investors", "8.01": "other events" };
const itemsOf = (v: string) => v.split(",").map((x) => ITEMS[x.trim()]).filter(Boolean).join(", ") || undefined;

// ───────── UK companies: Companies House ─────────
const CH = "https://find-and-update.company-information.service.gov.uk";
const UK_LINES: [string, RegExp][] = [
  ["Turnover", /^(TurnoverRevenue|Turnover|TurnoverGrossOperatingRevenue|Revenue)$/], ["Gross profit", /^(GrossProfitLoss|GrossProfit)$/], ["Operating profit", /^(OperatingProfitLoss|ProfitLossFromOperatingActivities)$/],
  ["Profit before tax", /^(ProfitLossOnOrdinaryActivitiesBeforeTax|ProfitLossBeforeTax)$/], ["Profit for the year", /^(ProfitLoss|ProfitLossForPeriod)$/], ["Dividends paid", /^(DividendsPaid|DividendsPaidOnShares)$/],
  ["Fixed assets", /^FixedAssets$/], ["Property, plant and equipment", /^PropertyPlantEquipment$/], ["Investment property", /^InvestmentProperty$/], ["Stock", /^(TotalInventories|StocksInventory|Inventories)$/], ["Owed to the company", /^Debtors$/],
  ["Cash", /^(CashBankOnHand|CashBankInHand|CashCashEquivalents|CashAndCashEquivalents)$/], ["Current assets", /^CurrentAssets$/], ["Owed within a year", /^(CreditorsDueWithinOneYear|Creditors:WithinOneYear)$/], ["Owed after a year", /^(CreditorsDueAfterOneYear|Creditors:AfterOneYear)$/],
  ["Net current assets", /^NetCurrentAssetsLiabilities$/], ["Bank borrowing", /^(BankBorrowingsOverdrafts|BankBorrowings|BankLoansOverdrafts)$/], ["Net assets", /^(NetAssetsLiabilities|Equity|ShareholderFunds)$/], ["Average employees", /^AverageNumberEmployeesDuringPeriod$/],
];
export interface UkRow { label: string; now: Num; before: Num }
/** Tagged figures in a set of accounts, for this year and last. Only whole-company totals are taken. */
export function accountsFigures(whole: string): { period_end: string; previous_end: string | null; rows: UkRow[]; dormant: boolean } | null {
  let doc = whole; const when = new Map<string, { end: string; members: string[] }>();
  for (const m of doc.matchAll(/<(?:[\w-]+:)?context\b[^>]*\bid=["']([^"']+)["'][^>]*>([\s\S]*?)<\/(?:[\w-]+:)?context>/g)) {
    const end = m[2]!.match(/<(?:[\w-]+:)?(?:instant|endDate)>\s*(\d{4}-\d{2}-\d{2})/)?.[1]; if (!end) continue;
    const typed = /typedMember/.test(m[2]!), members = [...m[2]!.matchAll(/explicitMember[^>]*>\s*(?:[\w-]+:)?([\w-]+)\s*</g)].map((x) => x[1]!);
    when.set(m[1]!, { end, members: typed ? ["typed"] : members });
  }
  // Hidden values are often nil placeholders in scanned accounts, not figures anyone reported.
  doc = doc.replace(/<ix:hidden\b[\s\S]*?<\/ix:hidden>/g, "");
  const found = new Map<string, Map<string, number>>(), PASSIVE = /^(CurrentFinancialInstruments|Non-currentFinancialInstruments|NoncurrentFinancialInstruments|Consolidated)$/;
  for (const m of doc.matchAll(/<ix:nonFraction\b([^>]*?)(\/?)>/g)) {
    const at = (k: string) => m[1]!.match(new RegExp(`\\b${k}=["']([^"']*)["']`))?.[1], ctx = when.get(at("contextRef") ?? ""), tag = (at("name") ?? "").replace(/^.*:/, ""); if (!ctx || !tag) continue;
    const rest = ctx.members.filter((x) => !PASSIVE.test(x)), span = tag !== "Creditors" ? null : rest.length === 1 && /^(WithinOneYear|AfterOneYear)$/.test(rest[0]!) ? rest[0] : rest.length ? null : ctx.members.some((x) => /^Non-?currentFinancialInstruments$/i.test(x)) ? "AfterOneYear" : ctx.members.includes("CurrentFinancialInstruments") ? "WithinOneYear" : null, key = span ? `Creditors:${span}` : rest.length ? null : tag; if (!key) continue;
    const from = m.index! + m[0].length, stop = m[2] ? from : doc.indexOf("</ix:nonFraction>", from), text = plain(doc.slice(from, stop < 0 ? from : stop)).replace(/[,\s£]/g, ""), nil = /zerodash|fixed-zero|numdash/i.test(at("format") ?? "") || text === "-" || text === "–";
    if (!nil && !/^\d+(\.\d+)?$/.test(text)) continue;
    const v = (nil ? 0 : Number(text)) * Math.pow(10, Number(at("scale") ?? 0) || 0) * (at("sign") === "-" ? -1 : 1), byEnd = found.get(key) ?? new Map<string, number>(); if (!byEnd.has(ctx.end)) byEnd.set(ctx.end, v); found.set(key, byEnd);
  }
  const main = [...found.values()].flatMap((m) => [...m.keys()]).sort(), now = main.at(-1); if (!now) return null;
  const before = [...new Set(main)].filter((d) => days(d, now) >= 180 && days(d, now) <= 580).at(-1) ?? null;
  const rows = UK_LINES.flatMap(([label, re]): UkRow[] => { for (const [k, m] of found) if (re.test(k) && (m.has(now) || (before && m.has(before)))) return [{ label, now: m.get(now) ?? null, before: before ? m.get(before) ?? null : null }]; return []; });
  return rows.some((r) => r.label !== "Average employees") ? { period_end: now, previous_end: before, rows, dormant: /<ix:nonNumeric[^>]*EntityDormantTruefalse[^>]*>\s*(?:<[^>]+>\s*)*true/i.test(whole) } : null;
}
/** Plain warnings from the figures, worked out here and not by the AI. */
export function accountsFlags(rows: UkRow[]): string[] {
  const g = (l: string) => rows.find((r) => r.label === l), out: string[] = [], net = g("Net assets"), cur = g("Net current assets"), cash = g("Cash"), t = g("Turnover"), p = g("Profit for the year") ?? g("Profit before tax");
  if (net?.now != null && net.now < 0) out.push("It owes more than it owns.");
  if (cur?.now != null && cur.now < 0) out.push("What it owes within a year is more than its cash, stock and money owed to it.");
  if (net?.now != null && net.before != null && net.before > 0 && net.now < net.before * 0.75) out.push("Net assets fell by more than a quarter in the year.");
  if (cash?.now != null && cash.before != null && cash.before > 0 && cash.now < cash.before * 0.5) out.push("Cash more than halved in the year.");
  if (t?.now != null && t.before != null && t.before > 0 && t.now < t.before * 0.9) out.push("Turnover fell by more than a tenth.");
  if (p?.now != null && p.now < 0) out.push("It made a loss.");
  return out;
}
export interface Charge { title: string; created: string; status: string; lenders: string[]; url: string }
export function chargesIn(html: string): { total: number; outstanding: number; list: Charge[] } | null {
  const total = Number(html.match(/id="company-mortgages"[^>]*>\s*(\d+)/)?.[1]); if (!Number.isFinite(total)) return null;
  const say = plain(html.match(/id="company-mortgages-breakdown"[^>]*>([\s\S]*?)<\/dd>/)?.[1] ?? ""), n = (w: string) => Number(say.match(new RegExp(`(\\d+) ${w}`))?.[1] ?? 0);
  const list = html.split(/<div class="mortgage-\d+">/).slice(1).map((b): Charge => ({ title: plain(b.match(/id="mortgage-heading-\d+"[^>]*>([\s\S]*?)<\/a>/)?.[1] ?? "Charge").slice(0, 120), created: plain(b.match(/id="mortgage-created-on-\d+"[^>]*>([\s\S]*?)<\/dd>/)?.[1] ?? ""), status: plain(b.match(/id="mortgage-status-\d+"[^>]*>([\s\S]*?)<\/dd>/)?.[1] ?? ""), lenders: [...b.matchAll(/<li id="persons-entitled-[^"]*"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => plain(m[1]!).slice(0, 140)).slice(0, 4), url: `${CH}${b.match(/href="(\/company\/[^"]+\/charges\/[^"]+)"/)?.[1] ?? ""}` }));
  return { total, outstanding: n("outstanding") + n("part satisfied"), list };
}
/** Who controls it, and how. Addresses, birth dates and nationality are left out on purpose. */
export function controllersIn(html: string): { name: string; control: string[] }[] {
  return html.split(/<div class="appointment-\d+">/).slice(1).filter((b) => !/id="psc-status-tag-\d+"[^>]*>\s*Ceased/i.test(b)).flatMap((b) => {
    const name = plain(b.match(/id="psc-name-\d+"[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? "").replace(/\s*Active$/, ""); if (!name) return [];
    return [{ name: name.slice(0, 120), control: [...b.matchAll(/id="psc-noc-[^"]*"[^>]*>([\s\S]*?)<\/(?:dd|li|span|p)>/g)].map((m) => plain(m[1]!).slice(0, 160)).slice(0, 3) }];
  }).slice(0, 6);
}
interface Filed { url: string; what: string; filed: string; tagged: boolean }
export function accountsFiled(html: string): Filed[] {
  return html.split(/<tr\b/).flatMap((row) => {
    const what = plain(row.match(/<td>\s*([\s\S]*?)<\/td>/)?.[1] ?? ""), filed = plain(row.match(/<td class="nowrap">([\s\S]*?)<\/td>/)?.[1] ?? ""); if (!/accounts/i.test(what) || !/made up to/i.test(what)) return [];
    const href = (fmt: string) => row.match(new RegExp(`href="(/company/[^"]*format=${fmt}[^"]*)"`))?.[1]?.replace(/&amp;/g, "&"), x = href("xhtml"), p = href("pdf"); if (!x && !p) return [];
    return [{ url: `${CH}${x ?? p}`, what: what.slice(0, 140), filed, tagged: !!x }];
  });
}
/** Other filings come between accounts, so a busy company needs more than one page. Null if the site didn't answer. */
async function accountsList(at: string): Promise<Filed[] | null> {
  const page = (n: number) => raw(`${at}/filing-history?page=${n}`), first = await page(1); if (!first) return null;
  const got = accountsFiled(first), last = Math.min(6, Math.max(1, ...[...first.matchAll(/data-page="(\d+)"/g)].map((m) => Number(m[1]))));
  for (let n = 2; n <= last && !got.length; n += 2) for (const h of await Promise.all([n, n + 1].filter((x) => x <= last).map(page))) if (h) got.push(...accountsFiled(h));
  return got;
}
const NUMBER = /^(\d{8}|[A-Z]{2}\d{6}|[A-Z]\d{7})$/;
async function ukCompany(a: any, io: OfficialIO) {
  const asked = short(a?.company, 120); if (asked.length < 2) return { error: "Give a UK company's name or number." };
  let no = asked.replace(/\s/g, "").toUpperCase(); if (/^\d{6,7}$/.test(no)) no = no.padStart(8, "0");
  if (!NUMBER.test(no)) {
    const html = await raw(`${CH}/search/companies?q=${encodeURIComponent(asked)}`); if (!html) return { error: "Companies House didn't answer. Try again shortly." };
    const hits = [...html.matchAll(/<li class="type-company">([\s\S]*?)<\/li>/g)].flatMap((m) => { const n = m[1]!.match(/href="\/company\/([A-Z0-9]{8})"/)?.[1]; return n ? [{ number: n, name: plain(m[1]!.match(/<a[^>]*>([\s\S]*?)<\/a>/)?.[1] ?? ""), about: plain(m[1]!.match(/crumbtrail">([\s\S]*?)<\/p>/)?.[1] ?? "").slice(0, 140) }] : []; }).slice(0, 6);
    const tidy = (s: string) => s.toUpperCase().replace(/\bLIMITED\b/g, "LTD").replace(/[^A-Z0-9]/g, ""), same = hits.filter((h) => tidy(h.name) === tidy(asked));
    if (same.length !== 1) return hits.length ? { choose: hits, note: "No single exact match. Check which is meant, by address or date, then ask again with its number." } : { error: "No company of that name was found." };
    no = same[0]!.number;
  }
  const at = `${CH}/company/${no}`, [home, filings, charged, owners] = await Promise.all([raw(at), accountsList(at), raw(`${at}/charges`), raw(`${at}/persons-with-significant-control`)]);
  if (!home || !/id="company-status"/.test(home)) return { error: "Companies House has no such company, or didn't answer." };
  const bit = (re: RegExp) => plain(home.match(re)?.[1] ?? ""), name = bit(/<h1[^>]*>([\s\S]*?)<\/h1>/), status = bit(/id="company-status"[^>]*>([\s\S]*?)<\/dd>/), about = { name, number: no, status, type: bit(/id="company-type-value"[^>]*>([\s\S]*?)<\/span>/), started: bit(/id="company-creation-date"[^>]*>([\s\S]*?)<\/dd>/), business: [...home.matchAll(/id="sic\d+"[^>]*>([\s\S]*?)<\/span>/g)].map((m) => plain(m[1]!)).slice(0, 4) };
  const filed = filings ?? [], due = plain(home.match(/Last accounts made up to([\s\S]*?)<\/p>/i)?.[1] ?? "").slice(0, 30), latest = filed[0], tagged = latest?.tagged ? latest : null, doc = tagged ? await raw(tagged.url, UA, 30_000) : null, got = doc ? accountsFigures(doc) : null;
  let accounts: unknown;
  if (!filings) accounts = "The filing list didn't answer.";
  else if (!latest) accounts = due ? `Accounts made up to ${due} have been filed but weren't found in the recent filings. Open ${at}/filing-history` : "None were found in the recent filings. A new company may not have filed any yet.";
  else if (got) {
    const say = (r: UkRow, v: Num) => (v === null ? "not given" : r.label === "Average employees" ? v.toLocaleString("en-GB") : figure(v, "GBP")), lines = got.rows.map((r) => `${r.label}: ${say(r, r.now)}${got.previous_end ? `; year before: ${say(r, r.before)}` : ""}`);
    io.record(latest.url, `${name} (${no}). ${latest.what}, filed ${latest.filed}. Figures at or for the year to ${got.period_end}${got.previous_end ? ` and ${got.previous_end}` : ""}.\n${lines.join("\n")}`);
    accounts = { what: latest.what, filed: latest.filed, year_end: got.period_end, previous_year_end: got.previous_end, lines, warnings: accountsFlags(got.rows), ...(got.dormant ? { dormant: true } : {}), ...(got.rows.some((r) => r.label === "Turnover") ? {} : { note: "No turnover is shown. Small companies may leave it out, so don't guess it." }), source_url: latest.url };
  } else accounts = { what: latest.what, filed: latest.filed, source_url: latest.url, note: "These accounts can't be read as figures here, usually because they were filed as a scanned document. Try read_web_page on the address, or the company's own annual report." };
  const age = got ? days(got.period_end, new Date().toISOString().slice(0, 10)) : 0; if (age > 640) (accounts as any).warnings.push(`These figures are ${Math.round(age / 30.4)} months old. Newer accounts should have been filed, so ask why.`);
  io.meet(JSON.stringify([accounts, latest?.url, `${at}/insolvency`, `${at}/filing-history`]));
  const none = charged !== null && !/id="charges-tab"/.test(home), c = charged && !none ? chargesIn(charged) : null, open = c?.list.filter((x) => !/^satisfied|fully satisfied/i.test(x.status)) ?? [], control = owners ? controllersIn(owners) : null;
  if (c) io.record(`${at}/charges`, `${name}: ${c.total} charges registered, ${c.outstanding} outstanding.\n${c.list.map((x) => `${x.title}, created ${x.created}, ${x.status}. Lender: ${x.lenders.join(", ") || "not shown"}`).join("\n")}`);
  io.record(at, `${name} (${no}). Status: ${status}. ${about.type}. Incorporated ${about.started}. ${about.business.join("; ")}`);
  if (control?.length) io.record(`${at}/persons-with-significant-control`, `${name}. ${control.map((p) => `${p.name}: ${p.control.join("; ")}`).join("\n")}`);
  return {
    ...about, ...(/id="insolvency-tab"/.test(home) ? { insolvency: `There is an insolvency record. Read ${at}/insolvency` } : {}), accounts, earlier_accounts: filed.slice(1, 4).map((x) => ({ what: x.what, url: x.url })),
    secured_lending: c ? { total: c.total, outstanding: c.outstanding, open: open.slice(0, 6).map((x) => ({ what: x.title, created: x.created, lenders: x.lenders })), source_url: `${at}/charges`, ...(c.outstanding > open.length ? { note: "Only the first page was read." } : {}) } : charged === null ? "The charges page didn't answer." : none ? "No charges are registered. That doesn't rule out unsecured borrowing." : "The charges page couldn't be read.",
    controlled_by: control === null ? "The page didn't answer." : control.length ? control : "None shown", source_url: at,
    use: "Companies House doesn't check what is filed, and accounts can be up to 21 months old. These pages count as read. Use owners' names only to understand who controls the company.",
  };
}

// ───────── Sold property: HM Land Registry ─────────
export interface Sale { price: number; date: string; type: string; tenure: string; new_build: boolean; standard: boolean; address: string; postcode: string }
const TYPES: Record<string, string> = { detached: "detached", "semi-detached": "semi-detached", terraced: "terraced", "flat-maisonette": "flat", otherPropertyType: "other" };
const tail = (v?: { value: string }) => (v?.value ?? "").split("/").pop() ?? "";
export function salesIn(d: any): Sale[] {
  const seen = new Set<string>();
  return ((d?.results?.bindings ?? []) as any[]).flatMap((b) => {
    const s: Sale = { price: Number(b.amount?.value), date: String(b.date?.value ?? "").slice(0, 10), type: TYPES[tail(b.type)] ?? "other", tenure: tail(b.est), new_build: b.new?.value === "true", standard: !/additional/i.test(tail(b.cat)), address: [b.saon?.value, b.paon?.value, b.street?.value].filter(Boolean).join(", "), postcode: b.postcode?.value ?? "" }, k = JSON.stringify(s);
    return s.price > 0 && s.date && !seen.has(k) && !!seen.add(k) ? [s] : [];
  });
}
/** Low, middle and high sale prices: quarter, half and three-quarters of the way up. */
export function spread(sales: Sale[]): { sales: number; low: number; middle: number; high: number; confidence: string } | null {
  if (sales.length < 3) return null; const p = sales.map((s) => s.price).sort((a, b) => a - b), q = (f: number) => { const i = (p.length - 1) * f, lo = Math.floor(i); return Math.round(p[lo]! + (p[Math.ceil(i)]! - p[lo]!) * (i - lo)); };
  const [low, middle, high] = [q(0.25), q(0.5), q(0.75)] as [number, number, number], wide = (high - low) / middle;
  return { sales: p.length, low, middle, high, confidence: p.length >= 12 && wide < 0.35 ? "Good" : p.length >= 6 && wide < 0.6 ? "Fair" : "Low" };
}
const postcodeOf = (v: unknown) => { const s = String(v ?? "").toUpperCase().replace(/\s/g, ""); return /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(s) ? `${s.slice(0, -3)} ${s.slice(-3)}` : null; };
const slug = (s: string) => s.toLowerCase().replace(/[,'.]/g, "").replace(/\s+/g, "-"), lrPage = (pc: string) => `https://landregistry.data.gov.uk/app/ppd/search?postcode=${pc.replace(" ", "+")}`;
async function soldPrices(a: any, io: OfficialIO) {
  const pc = postcodeOf(a?.postcode); if (!pc) return { error: "Give the property's full UK postcode." };
  const place = (await data(`https://api.postcodes.io/postcodes/${pc.replace(" ", "")}`))?.result; if (!place) return { error: "That postcode wasn't found, or the lookup didn't answer." };
  if (!["England", "Wales"].includes(place.country)) return { error: `Sold prices here cover England and Wales. ${place.country} keeps its own register: search for sales there instead.` };
  const radius = Math.max(100, Math.min(2000, Number(a?.radius_m) || 500)), yearsBack = Math.max(1, Math.min(10, Number(a?.years) || 3)), kind = ["detached", "semi-detached", "terraced", "flat"].includes(a?.property_type) ? a.property_type as string : null;
  const near = place.longitude ? (await data(`https://api.postcodes.io/postcodes?lon=${place.longitude}&lat=${place.latitude}&radius=${radius}&limit=60`))?.result ?? [] : [], codes = [...new Set([pc, ...near.map((x: any) => x.postcode)])].map(postcodeOf).filter(Boolean) as string[], from = new Date(Date.now() - yearsBack * 365.25 * DAY).toISOString().slice(0, 10);
  const q = `PREFIX p: <http://landregistry.data.gov.uk/def/ppi/> PREFIX c: <http://landregistry.data.gov.uk/def/common/> PREFIX xsd: <http://www.w3.org/2001/XMLSchema#> SELECT ?paon ?saon ?street ?postcode ?amount ?date ?type ?est ?new ?cat WHERE { VALUES ?postcode { ${codes.map((x) => `"${x}"`).join(" ")} } ?a c:postcode ?postcode . ?t p:propertyAddress ?a ; p:pricePaid ?amount ; p:transactionDate ?date ; p:propertyType ?type . FILTER(?date >= "${from}"^^xsd:date) OPTIONAL{?t p:estateType ?est} OPTIONAL{?t p:newBuild ?new} OPTIONAL{?t p:transactionCategory ?cat} OPTIONAL{?a c:paon ?paon} OPTIONAL{?a c:saon ?saon} OPTIONAL{?a c:street ?street} } ORDER BY DESC(?date) LIMIT 400`;
  const [reply, trend] = await Promise.all([data(`https://landregistry.data.gov.uk/landregistry/query?output=json&query=${encodeURIComponent(q)}`, UA, 45_000), areaTrend(place, io)]); if (!reply) return { error: "The Land Registry didn't answer. Try again, or use a smaller radius." };
  const all = salesIn(reply), match = all.filter((s) => (!kind || s.type === kind) && s.type !== "other"), used = match.filter((s) => s.standard && !s.new_build), range = spread(used), mine = used.filter((s) => s.postcode === pc), order = [...mine, ...used.filter((s) => s.postcode !== pc)];
  const line = (s: Sale) => `${s.address}, ${s.postcode}: £${s.price.toLocaleString("en-GB")}, ${s.date}, ${s.type}, ${s.tenure}`;
  for (const code of new Set(match.map((s) => s.postcode))) io.record(lrPage(code), `HM Land Registry price paid, ${code}.\n${match.filter((s) => s.postcode === code).slice(0, 60).map((s) => `${line(s)}${s.new_build ? ", new build" : ""}${s.standard ? "" : ", not a standard sale"}`).join("\n")}`);
  const mixed = !kind && new Set(used.map((s) => s.type)).size > 1, ask = Number(a?.asking_price) || 0;
  return {
    around: `${pc}, ${place.admin_district}`, searched: `${codes.length} postcodes within about ${radius} metres, sales since ${from}`, property_type: kind ?? "all", ...(range ? { range } : { range: `Only ${used.length} ordinary sales were found. Three are needed for a range: widen the radius or years.` }),
    ...(range && ask > 0 ? { asking_against_middle_pct: r1((ask / range.middle - 1) * 100) } : {}), sales: order.slice(0, 16).map((s) => ({ sold: line(s), source_url: lrPage(s.postcode) })), left_out: { new_builds: match.filter((s) => s.new_build && s.standard).length, not_standard: match.filter((s) => !s.standard).length }, ...(all.length >= 400 ? { note: "The 400-record limit was reached, so older sales are missing. Use a smaller radius." } : {}), ...(trend ? { area: trend } : { area: "The house price index didn't answer." }),
    limits: [...(mixed ? ["Several kinds of property are mixed together. Give property_type for a fair range."] : []), "Size, condition, lease length and bedrooms aren't recorded, so check each sale before calling it comparable.", "Prices aren't adjusted to today. The latest two or three months are incomplete because sales are registered late.", "Not a valuation: a RICS surveyor gives that."],
  };
}
async function areaTrend(place: any, io: OfficialIO) {
  const names = [place.admin_district, place.region === "East of England" ? "east-of-england" : place.region, "united-kingdom"].filter(Boolean).map((x) => slug(String(x)));
  for (const n of names) {
    const months = [2, 3, 4].map((back) => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - back); return d.toISOString().slice(0, 7); });
    for (const [i, x] of (await Promise.all(months.map((m) => data(`https://landregistry.data.gov.uk/data/ukhpi/region/${n}/month/${m}.json`, UA, 12_000)))).entries()) {
      const t = x?.result?.primaryTopic; if (typeof t?.averagePrice !== "number") continue;
      const url = `https://landregistry.data.gov.uk/data/ukhpi/region/${n}/month/${months[i]}`, out = { area: n.replace(/-/g, " "), month: months[i], average_price: t.averagePrice, year_change_pct: t.percentageAnnualChange ?? null, flats_year_change_pct: t.percentageAnnualChangeFlatMaisonette ?? null, terraced_year_change_pct: t.percentageAnnualChangeTerraced ?? null, semi_detached_year_change_pct: t.percentageAnnualChangeSemiDetached ?? null, detached_year_change_pct: t.percentageAnnualChangeDetached ?? null, source_url: url };
      io.record(url, `UK House Price Index, ${out.area}, ${out.month}. Average price £${Number(t.averagePrice).toLocaleString("en-GB")}. Change over the year: all ${out.year_change_pct}%, flats ${out.flats_year_change_pct}%, terraced ${out.terraced_year_change_pct}%, semi-detached ${out.semi_detached_year_change_pct}%, detached ${out.detached_year_change_pct}%`);
      return out;
    }
  }
  return null;
}

// ───────── Rates and the economy ─────────
export interface Point { value: number; date: string }
/** The last value in each column of a published table, with its own date. */
export function lastInColumns(csv: string): Record<string, Point> {
  const rows = csv.trim().split(/\r?\n/).map((l) => l.split(",").map((c) => c.replace(/^"|"$/g, "").trim())), head = rows[0] ?? [], out: Record<string, Point> = {};
  head.slice(1).forEach((h, i) => { for (let r = rows.length - 1; r > 0; r--) { const v = rows[r]![i + 1]; if (v && Number.isFinite(Number(v))) { out[h] = { value: Number(v), date: rows[r]![0]! }; break; } } });
  return out;
}
/** Change on the same month a year before, from a monthly index. */
export function overYear(rows: { year: string; period: string; periodName?: string; value: string }[]): Point | null {
  for (const r of rows) { if (!/^M(0\d|1[0-2])$/.test(r.period) || !(Number(r.value) > 0)) continue; const b = rows.find((x) => x.period === r.period && Number(x.year) === Number(r.year) - 1); if (b && Number(b.value) > 0) return { value: r1((Number(r.value) / Number(b.value) - 1) * 100), date: `${r.periodName ?? r.period} ${r.year}` }; }
  return null;
}
/** What an expected yearly return is worth next to cash, a government bond of similar length, and inflation. */
export function hurdle(expected: number, years: number, x: { cash?: number; five?: number; ten?: number; long?: number; inflation?: number }) {
  const [bond, name] = years <= 2 && x.cash !== undefined ? [x.cash, "the central bank rate"] : years <= 7 ? [x.five, "five-year government bonds"] : years <= 15 ? [x.ten, "ten-year government bonds"] : [x.long, "long-dated government bonds"];
  const extra = bond === undefined ? null : r1(expected - bond);
  return { expected_a_year_pct: expected, years, compared_with: name, safe_rate_pct: bond ?? null, extra_for_the_risk_pct: extra, after_inflation_pct: x.inflation === undefined ? null : r1(((1 + expected / 100) / (1 + x.inflation / 100) - 1) * 100), ...(extra === null ? {} : { reading: extra <= 0 ? "It pays no more than lending to the government. There is no reward for the risk." : extra < 3 ? "The extra reward is thin for something hard to sell or that could lose money." : "It pays more than a safe alternative. Whether that is enough depends on how likely and how large a loss is." }) };
}
const ons = async (path: string) => { const url = `https://www.ons.gov.uk/${path}`, d = await data(`${url}/data`), l = (d?.months?.length ? d.months : d?.quarters ?? []) as any[], x = l.at(-1); return x && Number.isFinite(Number(x.value)) ? { value: Number(x.value), date: String(x.label ?? x.date), url } : null; };
async function economy(a: any, io: OfficialIO) {
  const where = a?.country === "uk" || a?.country === "us" ? a.country as string : "both", since = new Date(Date.now() - 45 * DAY), MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], out: any = {}, missing: string[] = [], CODES: Record<string, string> = { IUDBEDR: "Bank Rate", IUDSOIA: "SONIA overnight rate", IUDSNPY: "5-year gilt yield", IUDMNPY: "10-year gilt yield", IUDLNPY: "20-year gilt yield" };
  const add = (to: any, name: string, p: Point | null | undefined, url: string) => { if (p) to[name] = { pct: r2(p.value), as_of: p.date, source_url: url }; else missing.push(name); };
  const save = (o: any) => { const by = new Map<string, string[]>(); for (const [k, v] of Object.entries(o as Record<string, any>)) by.set(v.source_url, [...(by.get(v.source_url) ?? []), `${k}: ${v.pct}% (${v.as_of})`]); for (const [u, l] of by) io.record(u, l.join("\n")); };
  const uk = async () => {
    const boe = `https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes&Datefrom=${String(since.getUTCDate()).padStart(2, "0")}/${MON[since.getUTCMonth()]}/${since.getUTCFullYear()}&Dateto=now&SeriesCodes=${Object.keys(CODES).join(",")}&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N`;
    const [csv, cpi, gdp, jobs] = await Promise.all([raw(boe), ons("economy/inflationandpriceindices/timeseries/d7g7/mm23"), ons("economy/grossdomesticproductgdp/timeseries/ihyr/pn2"), ons("employmentandlabourmarket/peoplenotinwork/unemployment/timeseries/mgsx/lms")]), cols = csv?.startsWith("DATE") ? lastInColumns(csv) : {}, o: any = {};
    for (const [c, n] of Object.entries(CODES)) add(o, `UK ${n}`, cols[c], boe);
    add(o, "UK inflation (CPI, over a year)", cpi, cpi?.url ?? ""); add(o, "UK growth (GDP, over a year)", gdp, gdp?.url ?? ""); add(o, "UK unemployment", jobs, jobs?.url ?? ""); save(o); out.uk = o;
  };
  const us = async () => {
    const y = new Date().getUTCFullYear(), bills = (yr: number) => `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/${yr}/all?type=daily_treasury_yield_curve&field_tdr_date_value=${yr}&_format=csv`, FED = "https://markets.newyorkfed.org/api/rates/unsecured/effr/last/1.json", BLS = "https://api.bls.gov/publicAPI/v1/timeseries/data/";
    const [t, fed, cpi, jobs] = await Promise.all([raw(bills(y)), data(FED), data(`${BLS}CUUR0000SA0`), data(`${BLS}LNS14000000`)]), o: any = {}; let csv = t, from = bills(y);
    if (!csv || csv.trim().split("\n").length < 2) { from = bills(y - 1); csv = await raw(from); }
    // The Treasury lists the newest day first.
    const l = csv?.trim().split(/\r?\n/) ?? [], cols = l.length > 1 && /^"?Date/i.test(l[0]!) ? lastInColumns([l[0], l[1]].join("\n")) : {}, rate = fed?.refRates?.[0], work = (jobs?.Results?.series?.[0]?.data ?? []).find((r: any) => Number(r.value) > 0);
    add(o, "US federal funds rate", rate && Number.isFinite(rate.percentRate) ? { value: rate.percentRate, date: rate.effectiveDate } : null, FED);
    for (const [c, n] of [["3 Mo", "3-month Treasury bill"], ["2 Yr", "2-year Treasury yield"], ["5 Yr", "5-year Treasury yield"], ["10 Yr", "10-year Treasury yield"], ["30 Yr", "30-year Treasury yield"]] as const) add(o, `US ${n}`, cols[c], from);
    add(o, "US inflation (CPI, over a year)", overYear(cpi?.Results?.series?.[0]?.data ?? []), `${BLS}CUUR0000SA0`); add(o, "US unemployment", work ? { value: Number(work.value), date: `${work.periodName} ${work.year}` } : null, `${BLS}LNS14000000`); save(o); out.us = o;
  };
  await Promise.all([where !== "us" ? uk() : null, where !== "uk" ? us() : null]);
  const g = (o: any, k: string) => o?.[k]?.pct as number | undefined, e = Number(a?.expected_return_pct), n = Math.max(0.5, Math.min(50, Number(a?.years) || 5)), dollars = where === "us" && !!out.us;
  const compare = Number.isFinite(e) && a?.expected_return_pct !== undefined && a?.expected_return_pct !== null ? hurdle(e, n, dollars ? { cash: g(out.us, "US federal funds rate"), five: g(out.us, "US 5-year Treasury yield"), ten: g(out.us, "US 10-year Treasury yield"), long: g(out.us, "US 30-year Treasury yield"), inflation: g(out.us, "US inflation (CPI, over a year)") } : { cash: g(out.uk, "UK Bank Rate"), five: g(out.uk, "UK 5-year gilt yield"), ten: g(out.uk, "UK 10-year gilt yield"), long: g(out.uk, "UK 20-year gilt yield"), inflation: g(out.uk, "UK inflation (CPI, over a year)") }) : null;
  if (![out.uk, out.us].some((o) => o && Object.keys(o).length)) return { error: "None of the official sources answered. Say so; don't give rates from memory." };
  return { ...out, ...(compare ? { against_safe_alternatives: { currency: dollars ? "US dollars" : "Sterling", ...compare } } : {}), ...(missing.length ? { no_answer: missing } : {}), note: "Figures are often revised. Today's inflation isn't a forecast." };
}

// ───────── Tools ─────────
const str = { type: "string" }, num = { type: "number" };
const fn = (name: string, description: string, properties: Record<string, unknown>, required: string[]) => ({ type: "function", function: { name, description, parameters: { type: "object", properties, required, additionalProperties: false } } });
export const OFFICIAL_TOOLS = [
  fn("us_filings", "A US-listed company's own figures straight from the SEC: up to four years of revenue, profit, cash flow, debt and equity, the latest quarter, shares in issue, directors' own buying and selling over six months, and links to recent filings. Free.", { symbol: { ...str, description: "US share code, e.g. MSFT" } }, ["symbol"]),
  fn("uk_company", "A UK company from Companies House: status, latest accounts with this year against last, warnings, secured lending and who the lenders are, who controls it, and any insolvency. Works for private companies. Free.", { company: { ...str, description: "Company number if known, otherwise its full name" } }, ["company"]),
  fn("sold_prices", "Actual sale prices around a postcode in England or Wales from HM Land Registry, with a low, middle and high range and how local prices have moved. Free.", { postcode: str, property_type: { type: "string", enum: ["detached", "semi-detached", "terraced", "flat"] }, radius_m: { ...num, description: "100 to 2000. Default 500" }, years: { ...num, description: "How far back, 1 to 10. Default 3" }, asking_price: { ...num, description: "To compare with the range" } }, ["postcode"]),
  fn("rates_and_economy", "Current interest rates, government bond yields, inflation, growth and unemployment for the UK and US from their official publishers. Give an expected yearly return to compare it with a safe alternative and inflation. Free.", { country: { type: "string", enum: ["uk", "us", "both"] }, expected_return_pct: { ...num, description: "Expected return a year after costs, from a tool's result" }, years: { ...num, description: "How long it would be held" } }, []),
];
export const OFFICIAL_NAMES = new Set(OFFICIAL_TOOLS.map((t) => t.function.name));
export const officialLabel = (name: string, a: any): string | null => ({
  us_filings: `Read SEC filings for ${short(a?.symbol, 12)}`, uk_company: `Checked Companies House: ${short(a?.company, 60)}`, sold_prices: `Looked up sold prices near ${short(a?.postcode, 10)}`, rates_and_economy: "Read official rates and economic figures",
} as Record<string, string>)[name] ?? null;
export const OFFICIAL_BRIEF = `

OFFICIAL FIGURES (free, and stronger evidence than any article)
- Use these before searching the web for the same thing: us_filings for a US-listed company, uk_company for any UK company (private sellers, borrowers, developers and promoters included), sold_prices for property in England and Wales, rates_and_economy for rates and inflation.
- What they return counts as pages you opened. Give value_stock and your evidence the source_url beside the figure, and copy the figure exactly. Still read an independent critical page.
- Before backing a business, loan, bond or development, run uk_company on the company behind it. Say who already has security over its assets, and how old the accounts are.
- For UK property, use sold_prices with the property type before giving any view on price. Choose sales that truly compare and say how they differ. Never treat an area average as the value of one property.
- Compare any expected return with a safe alternative using rates_and_economy. A return that barely beats government bonds isn't worth taking risk for.
- If a source doesn't answer or leaves a figure out, say so. Never fill the gap from memory.`;

export async function runOfficial(name: string, a: any, io: OfficialIO): Promise<any> {
  switch (name) {
    case "us_filings": return await usFilings(a, io);
    case "uk_company": return await ukCompany(a, io);
    case "sold_prices": return await soldPrices(a, io);
    case "rates_and_economy": return await economy(a, io);
  }
  return { error: `Unknown tool ${name}` };
}
