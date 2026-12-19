// Selling premium reports one at a time. Prices always come from the database, never from the browser.
// The database and Stripe are passed in, so the same code can be rehearsed without either.

export interface PremiumDeps {
  db: any;
  stripe: () => { checkout: { sessions: { create: (p: any, o?: any) => Promise<any>; retrieve: (id: string) => Promise<any>; expire: (id: string) => Promise<any> } } };
  /** Where to come back to after paying. Never taken from an unknown website. */
  home: (req: Request, embedded: boolean) => string;
}
export const BUCKET = "premium-reports";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What a subscriber pays, in pence. */
export const subscriberPrice = (pence: number, discount: number) => Math.max(30, Math.round((pence * (100 - discount)) / 100));

class Problem extends Error { constructor(public status: number, message: string) { super(message); } }
const check = <T>({ data, error }: { data: T; error: any }): T => { if (error) throw error; return data; };

interface Viewer { id: string | null; email: string | null; admin: boolean; subscriber: boolean }
async function whoIs(req: Request, db: any): Promise<Viewer> {
  const nobody = { id: null, email: null, admin: false, subscriber: false };
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  try { if (!JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")))?.sub) return nobody; } catch { return nobody; }
  const { data } = await db.auth.getUser(token);
  const user = data?.user;
  if (!user) return nobody;
  // The same rule as the research library: an active FlowPulse Investor subscription.
  const [role, sub] = await Promise.all([
    db.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle(),
    db.from("subscriptions").select("id").eq("user_id", user.id).in("status", ["active", "trialing", "past_due"])
      .gt("current_period_end", new Date().toISOString()).in("platform", ["investor", "both", "all"]).limit(1).maybeSingle(),
  ]);
  return { id: user.id, email: user.email ?? null, admin: !!role.data, subscriber: !!sub.data };
}

/** Asks Stripe what happened to an unfinished order, and records it. Returns the order's status and its Stripe page. */
async function settle(order: any, { db, stripe }: PremiumDeps): Promise<{ status: string; session: any }> {
  const session = await stripe().checkout.sessions.retrieve(order.stripe_session_id);
  const ours = session.metadata?.report_id === order.report_id && session.metadata?.user_id === order.user_id;
  const status = session.payment_status === "paid" && ours ? "paid" : session.status === "expired" ? "expired" : "pending";
  if (status !== "pending") {
    check(await db.from("premium_report_orders").update(status === "paid" ? { status, paid_at: new Date().toISOString() } : { status }).eq("id", order.id).eq("status", "pending"));
  }
  return { status, session };
}

const ORDER = "id,report_id,user_id,stripe_session_id,amount_pence,status,created_at";
async function ordersOf(userId: string, deps: PremiumDeps): Promise<any[]> {
  const orders = check<any[]>(await deps.db.from("premium_report_orders").select(ORDER).eq("user_id", userId).in("status", ["pending", "paid"]).order("created_at", { ascending: false }));
  // People can pay and close the page, so unfinished orders are checked with Stripe each time.
  await Promise.all(orders.filter((o) => o.status === "pending").slice(0, 10).map(async (o) => {
    try { const s = await settle(o, deps); o.status = s.status; o.session = s.session; } catch (e) { console.error("premium order check failed", (e as Error).message); }
  }));
  return orders;
}

async function list(viewer: Viewer, deps: PremiumDeps) {
  const { db } = deps;
  const [published, orders] = await Promise.all([
    db.from("premium_reports").select("*").eq("status", "published").order("published_at", { ascending: false }).limit(100).then(check),
    viewer.id ? ordersOf(viewer.id, deps) : [],
  ]) as [any[], any[]];
  const owned = new Set(orders.filter((o) => o.status === "paid").map((o) => o.report_id));
  const missing = [...owned].filter((id) => !published.some((r) => r.id === id));
  const kept = missing.length ? check<any[]>(await db.from("premium_reports").select("*").in("id", missing)) : [];
  const rows = [...published, ...kept];
  const covers = rows.map((r) => r.cover_path).filter(Boolean);
  const signed = covers.length ? (await db.storage.from(BUCKET).createSignedUrls(covers, 3600)).data ?? [] : [];
  return json({
    viewer: { signed_in: !!viewer.id, subscriber: viewer.subscriber },
    reports: rows.map((r) => {
      const reduced = subscriberPrice(r.price_pence, r.subscriber_discount_percent);
      return {
        id: r.id, title: r.title, summary: r.summary, contents: r.contents, category: r.category, author_name: r.author_name, page_count: r.page_count, report_date: r.report_date,
        price_pence: r.price_pence, subscriber_price_pence: reduced, subscriber_discount_percent: r.subscriber_discount_percent,
        your_price_pence: viewer.subscriber ? reduced : r.price_pence,
        cover_url: signed.find((s: any) => s.path === r.cover_path)?.signedUrl ?? null,
        owned: owned.has(r.id), can_open: owned.has(r.id) || viewer.admin, for_sale: r.status === "published",
      };
    }),
  });
}

async function buy(req: Request, body: any, viewer: Viewer, deps: PremiumDeps) {
  const { db, stripe } = deps;
  if (!viewer.id) throw new Problem(401, "Sign in to buy this report.");
  if (body.agreed !== true) throw new Problem(400, "Please tick the box to say you'd like the report straight away.");
  const report = check<any>(await db.from("premium_reports").select("*").eq("id", body.report_id).eq("status", "published").maybeSingle());
  if (!report) throw new Problem(404, "This report is no longer for sale.");
  const discount = viewer.subscriber ? report.subscriber_discount_percent : 0;
  const amount = discount ? subscriberPrice(report.price_pence, discount) : report.price_pence;

  const mine = (await ordersOf(viewer.id, deps)).filter((o) => o.report_id === report.id);
  if (mine.some((o) => o.status === "paid")) return json({ owned: true });
  // One open payment page at a time, so nobody can pay twice for the same report.
  let resume: string | null = null;
  for (const o of mine.filter((o) => o.status === "pending")) {
    if (!o.session) throw new Problem(503, "We couldn't check your earlier payment. Please try again in a minute.");
    if (!resume && o.session.status === "open" && o.amount_pence === amount && o.session.url) { resume = o.session.url; continue; }
    if (o.session.status !== "open") throw new Problem(409, "Your earlier payment is still being processed. Please check again in a few minutes.");
    await stripe().checkout.sessions.expire(o.stripe_session_id);
    check(await db.from("premium_report_orders").update({ status: "expired" }).eq("id", o.id).eq("status", "pending"));
  }
  if (resume) return json({ url: resume });

  const home = deps.home(req, body.embedded === true);
  const session = await stripe().checkout.sessions.create({
    mode: "payment", payment_method_types: ["card"], customer_email: viewer.email ?? undefined, client_reference_id: viewer.id,
    line_items: [{ quantity: 1, price_data: { currency: "gbp", unit_amount: amount, product_data: { name: report.title, description: discount ? `Premium report, ${discount}% subscriber discount` : "Premium report" } } }],
    metadata: { kind: "premium_report", report_id: report.id, user_id: viewer.id },
    payment_intent_data: { metadata: { kind: "premium_report", report_id: report.id, user_id: viewer.id } },
    success_url: `${home}/research?asset=premium&paid=${report.id}`,
    cancel_url: `${home}/research?asset=premium`,
  });
  check(await db.from("premium_report_orders").insert({
    report_id: report.id, user_id: viewer.id, email: viewer.email, stripe_session_id: session.id, list_price_pence: report.price_pence,
    discount_percent: discount, amount_pence: amount, access_agreed_at: new Date().toISOString(),
  }));
  return json({ url: session.url });
}

async function open(body: any, viewer: Viewer, deps: PremiumDeps) {
  const { db } = deps;
  if (!viewer.id) throw new Problem(401, "Sign in to open this report.");
  if (!viewer.admin && !(await ordersOf(viewer.id, deps)).some((o) => o.report_id === body.report_id && o.status === "paid")) throw new Problem(403, "Buy this report to open it.");
  const report = check<any>(await db.from("premium_reports").select("title,file_path").eq("id", body.report_id).maybeSingle());
  if (!report) throw new Problem(404, "This report couldn't be found.");
  const link = check<any>(await db.storage.from(BUCKET).createSignedUrl(report.file_path, 600));
  return json({ url: link.signedUrl });
}

export async function handlePremium(req: Request, deps: PremiumDeps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    const body = await req.json().catch(() => ({}));
    const viewer = await whoIs(req, deps.db);
    if (body.action === "list") return await list(viewer, deps);
    if (body.action !== "buy" && body.action !== "open") throw new Problem(400, "Unknown request.");
    if (typeof body.report_id !== "string" || !UUID.test(body.report_id)) throw new Problem(400, "Choose a report first.");
    return body.action === "buy" ? await buy(req, body, viewer, deps) : await open(body, viewer, deps);
  } catch (e) {
    if (e instanceof Problem) return json({ error: e.message }, e.status);
    console.error("premium-reports error:", e);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
}
