// Apify (apify.com) as an extra data source. Apify runs third-party scrapers ("actors") on its own cloud and bills the
// account whose token is used. This file is the engine only, shared word for word by FlowPulse and RecRoute: the actor
// allowlist, one guarded run (spending cap, item cap, deadline, abort on timeout), and readers that turn each actor's
// output into plain records. Who may run what, daily limits and the audit log live in each platform's wrapper.
//
// Rules kept here:
//   - Only actors in ACTORS can run. Each was chosen because it needs no LinkedIn login or cookies, so nobody's own
//     account is used or put at risk, and each has a hard cap on items and dollars per run.
//   - A run is started only when a person or the agent asks during a request. Nothing here schedules anything.
//   - The token goes in the Authorization header, never in a URL, and is never returned or logged.

export type ActorKey = "linkedin_people_search" | "linkedin_profiles" | "linkedin_company" | "linkedin_company_people" | "linkedin_posts" | "linkedin_jobs" | "ebay_sold" | "web_crawl";

export type ActorSpec = {
  id: string;
  label: string;
  /** Data about identifiable people (profiles, employees). Needs the LinkedIn permission on top of Apify being on. */
  personal: boolean;
  linkedin: boolean;
  maxItems: number;
  /** Most this run may cost, in US dollars (Apify's maxTotalChargeUsd). */
  maxUsd: number;
  memoryMb: number;
};

export const ACTORS: Record<ActorKey, ActorSpec> = {
  linkedin_people_search: { id: "harvestapi~linkedin-profile-search", label: "LinkedIn people search", personal: true, linkedin: true, maxItems: 25, maxUsd: 0.5, memoryMb: 1024 },
  linkedin_profiles: { id: "harvestapi~linkedin-profile-scraper", label: "LinkedIn profiles", personal: true, linkedin: true, maxItems: 20, maxUsd: 0.25, memoryMb: 1024 },
  linkedin_company: { id: "harvestapi~linkedin-company", label: "LinkedIn company pages", personal: false, linkedin: true, maxItems: 10, maxUsd: 0.1, memoryMb: 512 },
  linkedin_company_people: { id: "harvestapi~linkedin-company-employees", label: "LinkedIn people at a company", personal: true, linkedin: true, maxItems: 25, maxUsd: 0.5, memoryMb: 1024 },
  linkedin_posts: { id: "harvestapi~linkedin-post-search", label: "LinkedIn post search", personal: false, linkedin: true, maxItems: 30, maxUsd: 0.2, memoryMb: 512 },
  linkedin_jobs: { id: "curious_coder~linkedin-jobs-scraper", label: "LinkedIn jobs", personal: false, linkedin: true, maxItems: 50, maxUsd: 0.3, memoryMb: 1024 },
  ebay_sold: { id: "caffein.dev~ebay-sold-listings", label: "eBay sold listings", personal: false, linkedin: false, maxItems: 60, maxUsd: 0.2, memoryMb: 512 },
  web_crawl: { id: "apify~website-content-crawler", label: "Website crawler", personal: false, linkedin: false, maxItems: 10, maxUsd: 0.2, memoryMb: 2048 },
};

export const isActorKey = (k: unknown): k is ActorKey => typeof k === "string" && k in ACTORS;

export type RunResult = {
  items: Record<string, unknown>[];
  runId: string | null;
  status: string;
  usd: number | null;
  ms: number;
  error?: string;
};

const API = "https://api.apify.com/v2";
const DONE = new Set(["SUCCEEDED", "FAILED", "TIMED-OUT", "ABORTED"]);

/** What a failed answer from Apify means, in words a person can act on. */
export function apifyError(status: number, body = ""): string {
  if (status === 401) return "Apify rejected the token. Check it in the Apify settings.";
  if (status === 402 || /not enough|insufficient|usage limit|exceeded/i.test(body)) return "The Apify account has run out of credit or hit its monthly limit.";
  if (status === 403) return "This Apify token isn't allowed to run that actor.";
  if (status === 404) return "That Apify actor wasn't found. It may have been renamed or withdrawn.";
  if (status === 429) return "Apify is limiting requests just now. Try again in a minute.";
  return `Apify answered ${status}.`;
}

async function call(token: string, path: string, init: RequestInit = {}, timeoutMs = 70_000): Promise<Response> {
  let last: Response | Error = new Error("not called");
  for (let attempt = 0; attempt < 3; attempt++) {
    last = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) }, signal: AbortSignal.timeout(timeoutMs) }).catch((e) => e as Error);
    // Retry only what is worth retrying: network failures, rate limits and Apify's own server errors.
    if (last instanceof Response && last.status !== 429 && last.status < 500) return last;
    await new Promise((r) => setTimeout(r, 800 * (attempt + 1) ** 2));
  }
  if (last instanceof Response) return last;
  throw last;
}

/**
 * Runs one allowlisted actor and returns its dataset. Starts the run, waits for it (Apify holds a request open for up to
 * 60 seconds at a time), aborts it if the deadline passes so nothing keeps spending, then reads at most maxItems.
 */
export async function runActor(token: string, key: ActorKey, input: Record<string, unknown>, opts: { maxItems?: number; maxUsd?: number; deadlineMs?: number } = {}): Promise<RunResult> {
  const spec = ACTORS[key], started = Date.now();
  const maxItems = Math.max(1, Math.min(spec.maxItems, Math.floor(opts.maxItems ?? spec.maxItems)));
  const maxUsd = Math.max(0.01, Math.min(spec.maxUsd, opts.maxUsd ?? spec.maxUsd));
  const deadline = started + Math.max(20_000, Math.min(opts.deadlineMs ?? 110_000, 280_000));
  const runSecs = Math.max(20, Math.floor((deadline - Date.now()) / 1000) - 5);
  const fail = (error: string, runId: string | null = null, status = "FAILED", usd: number | null = null): RunResult => ({ items: [], runId, status, usd, ms: Date.now() - started, error });
  const q = new URLSearchParams({ timeout: String(runSecs), memory: String(spec.memoryMb), maxItems: String(maxItems), maxTotalChargeUsd: maxUsd.toFixed(2), waitForFinish: "60" });
  let r: Response;
  try { r = await call(token, `/acts/${spec.id}/runs?${q}`, { method: "POST", body: JSON.stringify(input) }); } catch { return fail("Apify didn't answer."); }
  if (!r.ok) return fail(apifyError(r.status, await r.text().catch(() => "")));
  type Run = { id: string; status?: string; defaultDatasetId?: string; usageTotalUsd?: number };
  const first = (await r.json().catch(() => null))?.data as Run | undefined;
  if (!first?.id) return fail("Apify didn't start the run.");
  let run: Run = first;
  while (!DONE.has(String(run.status)) && Date.now() < deadline - 3_000) {
    const wait = Math.max(1, Math.min(60, Math.floor((deadline - Date.now()) / 1000) - 3));
    const p: Response | null = await call(token, `/actor-runs/${run.id}?waitForFinish=${wait}`, {}, (wait + 10) * 1000).catch(() => null);
    const next: Run | null = p?.ok ? ((await p.json().catch(() => null))?.data ?? null) : null;
    if (next?.id) run = next;
  }
  if (!DONE.has(String(run.status))) {
    await call(token, `/actor-runs/${run.id}/abort`, { method: "POST" }, 15_000).catch(() => null);
    run.status = "ABORTED";
  }
  const usd = typeof run.usageTotalUsd === "number" ? run.usageTotalUsd : null;
  // A run stopped by its time or money cap can still have useful rows, so read them before reporting the stop.
  let items: Record<string, unknown>[] = [];
  if (run.defaultDatasetId) {
    const d = await call(token, `/datasets/${run.defaultDatasetId}/items?clean=true&format=json&limit=${maxItems}`, {}, 30_000).catch(() => null);
    const rows = d?.ok ? await d.json().catch(() => []) : [];
    items = Array.isArray(rows) ? rows.filter((x) => x && typeof x === "object").slice(0, maxItems) : [];
  }
  const ok = run.status === "SUCCEEDED" || items.length > 0;
  return { items, runId: run.id, status: String(run.status), usd, ms: Date.now() - started, ...(ok ? {} : { error: run.status === "ABORTED" ? "The Apify run ran out of time and was stopped." : `The Apify run ended ${String(run.status).toLowerCase()}.` }) };
}

/** What a run was asked, for the audit log: search words and addresses, with anything like an email removed. */
export function inputSummary(input: Record<string, unknown>): string {
  const flat = Object.entries(input).filter(([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length))
    .map(([k, v]) => `${k}: ${(Array.isArray(v) ? v.slice(0, 6).join(" | ") : typeof v === "object" ? JSON.stringify(v).slice(0, 120) : String(v)).replace(/[^\s;|]+@[^\s;|]+/g, "[email]")}`).join("; ");
  return flat.slice(0, 600);
}

// ───────────────────────────── readers: actor output → plain records ─────────────────────────────

const s = (v: unknown, n = 300) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "").replace(/\s+/g, " ").trim().slice(0, n);
const https = (v: unknown) => (typeof v === "string" && /^https:\/\/[^\s]+$/.test(v) && v.length < 2000 ? v : null);
const dateText = (d: any) => (d && typeof d === "object" ? s(d.text) || [d.month, d.year].filter(Boolean).join(" ") : s(d)); // eslint-disable-line @typescript-eslint/no-explicit-any
/** A LinkedIn address without tracking parameters. */
export const cleanLinkedIn = (u: unknown) => { const h = https(u); return h ? h.replace(/[?#].*$/, "").replace(/\/$/, "") : null; };

export type LinkedInPerson = {
  url: string; name: string; headline: string; location: string; about: string | null; photo: string | null;
  experience: { title: string; company: string; period: string | null; current: boolean }[]; education: string[]; skills: string[];
};

/** One person from harvestapi's profile, people-search or company-employees actors. */
export function linkedinPerson(x: any): LinkedInPerson | null { // eslint-disable-line @typescript-eslint/no-explicit-any -- provider JSON, read defensively
  const url = cleanLinkedIn(x?.linkedinUrl ?? x?.profileUrl ?? x?.url);
  const name = s([x?.firstName, x?.lastName].filter(Boolean).join(" ") || x?.fullName || x?.name, 160);
  if (!url || !/linkedin\.com\/in\//.test(url) || !name) return null;
  const exp = (Array.isArray(x?.experience) ? x.experience : Array.isArray(x?.positions) ? x.positions : []).map((e: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const end = dateText(e?.endDate);
    return { title: s(e?.position ?? e?.title, 150), company: s(e?.companyName ?? e?.company, 120), period: [dateText(e?.startDate), end || (e?.startDate ? "present" : "")].filter(Boolean).join(" – ") || s(e?.duration, 60) || null, current: !end || /present/i.test(end) };
  }).filter((e: { title: string; company: string }) => e.title || e.company).slice(0, 25);
  const current = Array.isArray(x?.currentPosition) ? x.currentPosition[0] : null;
  if (!exp.length && current) exp.push({ title: s(current.position ?? current.title, 150), company: s(current.companyName, 120), period: null, current: true });
  return {
    url, name, headline: s(x?.headline, 220), location: s(x?.location?.linkedinText ?? x?.location?.parsed?.text ?? x?.location, 120), about: s(x?.about ?? x?.summary, 3000) || null,
    photo: https(x?.photo ?? x?.profilePicture?.url ?? x?.pictureUrl), experience: exp,
    education: (Array.isArray(x?.education) ? x.education : []).map((e: any) => s(e?.schoolName ?? e?.title, 120)).filter(Boolean).slice(0, 6), // eslint-disable-line @typescript-eslint/no-explicit-any
    skills: (Array.isArray(x?.skills) ? x.skills : Array.isArray(x?.topSkills) ? x.topSkills : []).map((k: any) => s(typeof k === "string" ? k : k?.name, 60)).filter(Boolean).slice(0, 20), // eslint-disable-line @typescript-eslint/no-explicit-any
  };
}

export type LinkedInPost = { url: string; text: string; author: string; author_kind: "company" | "person"; author_url: string | null; date: string | null };

export function linkedinPost(x: any): LinkedInPost | null { // eslint-disable-line @typescript-eslint/no-explicit-any
  const url = cleanLinkedIn(x?.linkedinUrl ?? x?.url ?? x?.shareUrl), text = s(x?.content ?? x?.text, 1500);
  if (!url || text.length < 20) return null;
  const a = x?.author ?? {};
  const kind = a?.type === "company" || /linkedin\.com\/company\//.test(String(a?.linkedinUrl ?? "")) ? "company" : "person";
  const d = x?.postedAt?.date ?? x?.postedAt ?? x?.date;
  return { url, text, author: s(a?.name, 160), author_kind: kind, author_url: cleanLinkedIn(a?.linkedinUrl), date: typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : null };
}

export type LinkedInCompany = { url: string; name: string; website: string | null; industry: string; employees: number | null; founded: number | null; hq: string; description: string; followers: number | null; type: string };

export function linkedinCompany(x: any): LinkedInCompany | null { // eslint-disable-line @typescript-eslint/no-explicit-any
  const url = cleanLinkedIn(x?.linkedinUrl ?? x?.url), name = s(x?.name, 160);
  if (!url || !name) return null;
  const hq = (Array.isArray(x?.locations) ? x.locations : []).find((l: any) => l?.headquarter) ?? x?.locations?.[0]; // eslint-disable-line @typescript-eslint/no-explicit-any
  const n = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null);
  return {
    url, name, website: https(String(x?.website ?? "").replace(/\?.*$/, "")), industry: s(Array.isArray(x?.industries) ? x.industries.map((i: any) => i?.name ?? i).join(", ") : x?.industry, 120), // eslint-disable-line @typescript-eslint/no-explicit-any
    employees: n(x?.employeeCount), founded: n(x?.foundedOn?.year ?? x?.founded), hq: s(hq?.parsed?.text ?? [hq?.city, hq?.country].filter(Boolean).join(", "), 120),
    description: s(x?.description, 1200), followers: n(x?.followerCount), type: s(x?.companyType, 60),
  };
}

export type LinkedInJob = { url: string; title: string; company: string; company_url: string | null; location: string; posted: string | null; salary: string; description: string };

export function linkedinJob(x: any): LinkedInJob | null { // eslint-disable-line @typescript-eslint/no-explicit-any
  const url = cleanLinkedIn(x?.link ?? x?.url), title = s(x?.title, 200);
  if (!url || !title) return null;
  return {
    url, title, company: s(x?.companyName, 160), company_url: cleanLinkedIn(x?.companyLinkedinUrl), location: s(x?.location, 120),
    posted: /^\d{4}-\d{2}-\d{2}/.test(String(x?.postedAt ?? "")) ? String(x.postedAt).slice(0, 10) : null,
    salary: Array.isArray(x?.salaryInfo) ? x.salaryInfo.map((v: unknown) => s(v, 30)).filter(Boolean).join(" – ") : s(x?.salary, 60),
    description: s(String(x?.descriptionText ?? x?.descriptionHtml ?? "").replace(/<[^>]+>/g, " "), 1500),
  };
}

export type SoldItem = { url: string; title: string; price: number; currency: string; date: string | null; condition: string; format: string; shipping: number | null };

/** A completed eBay sale. Listings that ended unsold are left out, so every row is a real sale price. */
export function ebaySold(x: any): SoldItem | null { // eslint-disable-line @typescript-eslint/no-explicit-any
  const url = https(x?.url), title = s(x?.title, 220), price = Number(String(x?.soldPrice ?? x?.price ?? "").replace(/[^0-9.]/g, ""));
  if (!url || !title || !(price > 0)) return null;
  const status = String(x?.listingStatus ?? "").trim().toLowerCase();
  if (status && status !== "sold" && status !== "completed") return null;
  const ship = Number(String(x?.shippingPrice ?? "").replace(/[^0-9.]/g, ""));
  return {
    url: url.replace(/\?.*$/, ""), title, price, currency: /^[A-Z]{3}$/.test(String(x?.soldCurrency ?? x?.currency)) ? String(x.soldCurrency ?? x.currency) : "USD",
    date: /^\d{4}-\d{2}-\d{2}/.test(String(x?.endedAt ?? "")) ? String(x.endedAt).slice(0, 10) : null, condition: s(x?.condition, 60),
    format: x?.isBestOfferAccepted || x?.bestOfferAccepted ? "best offer accepted" : s(x?.buyingFormat ?? x?.listingType, 30), shipping: ship > 0 ? ship : null,
  };
}

export type CrawledPage = { url: string; title: string; text: string };

export function crawledPage(x: any): CrawledPage | null { // eslint-disable-line @typescript-eslint/no-explicit-any
  const url = https(x?.url ?? x?.loadedUrl), text = String(x?.markdown ?? x?.text ?? "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\n{3,}/g, "\n\n").trim();
  if (!url || text.length < 80) return null;
  return { url, title: s(x?.metadata?.title ?? x?.title, 200), text: text.slice(0, 20_000) };
}
