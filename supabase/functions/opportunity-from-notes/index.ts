// Builds an opportunity from what the admin knows about a deal they found themselves: notes, the deal's numbers, links and pictures.
// The AI reads it all and fills in the listing; code checks every figure against its source and works out the deal maths.
// Nothing is saved here: the admin reviews the draft, asks for changes, and saves it from the admin screen.
// Body: { notes, links?, images?, categories, draft?, changes?: string[] }
//   images: public addresses in this project's storage only. changes: what the admin has asked to change so far, oldest first.
import { identify } from "../_shared/guard.ts";
import { meteredFetch } from "../_shared/metered.ts";
import { publicHttps } from "../_shared/dealPackage/content.ts";
import { backedBy, computeMaths, PCT_ROLES, ROLES, type Figure, type Period, type Role } from "../_shared/dealMaths.ts";

const FN = "opportunity-from-notes";
const MODEL = "google/gemini-2.5-pro";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const str = (v: unknown, max: number) => String(v ?? "").replace(/\u0000/g, "").trim().slice(0, max);

const SCORES = ["quality", "value", "liquidity", "risk", "transparency", "complexity", "market_sentiment", "age_condition", "geographic_regulatory"] as const;
const TEXT_FIELDS = ["investment_thesis", "strengths", "risks", "key_watchpoints", "suitable_investor_type", "catalysts", "market_dynamics", "exit_scenarios", "downside_analysis", "comparable_deals"] as const;
const DETAIL_FIELDS = ["property_type", "industry", "business_stage", "provenance", "condition", "deal_stage", "liquidity_horizon", "exit_timeline", "geography"] as const;
const NUMBER_FIELDS = ["bedrooms", "bathrooms", "square_footage", "year_built", "employee_count", "founding_year"] as const;
const PERIODS: Period[] = ["one_off", "year", "month", "week", "night"];

const TOOL = {
  type: "function",
  function: {
    name: "build_opportunity",
    description: "The opportunity, written for the Stanford Berkswell opportunities page",
    parameters: {
      type: "object",
      required: ["title", "category", "sub_category", "short_description", "full_description", "figures", "scores", "photos", "to_check", "reply"],
      properties: {
        title: { type: "string", description: "Plain, specific name of the item or deal, under 90 characters. No hype." },
        category: { type: "string", description: "One of the category keys given" },
        sub_category: { type: "string", description: "A short type within the category, e.g. 'HMO', 'Rolex Daytona', 'Café'" },
        short_description: { type: "string", description: "One or two sentences, under 220 characters, for the listing card" },
        full_description: { type: "string", description: "What it is, where, its condition and terms, from the material only. Short paragraphs separated by blank lines." },
        location: { type: "string", description: "Town or area as the material states it, else empty" },
        city: { type: "string" }, region: { type: "string" }, postcode: { type: "string" },
        country: { type: "string", description: "Country, else 'United Kingdom' only if the material shows it is in the UK, else empty" },
        price: {
          type: "object", description: "The price to buy, only if the material states one",
          properties: { amount: { type: "number" }, currency: { type: "string", description: "ISO code, e.g. GBP" }, quote: { type: "string", description: "The exact words the price is written in, copied from the source" }, source: { type: "integer", description: "0 for the admin's notes, else the linked page's number" } },
        },
        figures: {
          type: "array", description: "Every number about the deal the material states: prices, rents, costs, revenue, profit, loans, rates. Never work anything out yourself and never estimate.",
          items: {
            type: "object", required: ["label", "role", "amount", "currency", "period", "quote", "source"],
            properties: {
              label: { type: "string", description: "Short name, e.g. 'Rent, room 1'" },
              role: { type: "string", enum: ROLES.map((r) => r.role) },
              amount: { type: "number", description: "The number as stated. Percentages as the number, e.g. 5.5 for 5.5%" },
              currency: { type: "string", description: "ISO code; '%' for a percentage" },
              period: { type: "string", enum: PERIODS, description: "How often it is paid; one_off for prices and one-time costs" },
              quote: { type: "string", description: "The exact words holding the number, copied character for character from the source" },
              source: { type: "integer", description: "0 for the admin's notes, else the linked page's number" },
            },
          },
        },
        ...Object.fromEntries(TEXT_FIELDS.map((k) => [k, { type: "string" }])),
        ...Object.fromEntries(DETAIL_FIELDS.map((k) => [k, { type: "string" }])),
        ...Object.fromEntries(NUMBER_FIELDS.map((k) => [k, { type: "number" }])),
        scores: {
          type: "object", description: "1 (poor) to 5 (excellent) for each, with one sentence on why, from the material. For risk and complexity, 5 means LOW risk and simple.",
          properties: Object.fromEntries(SCORES.map((k) => [k, { type: "object", properties: { score: { type: "integer" }, why: { type: "string" } } }])),
        },
        photos: { type: "array", description: "One entry per picture, in the order given", items: { type: "object", properties: { caption: { type: "string" }, cover: { type: "boolean", description: "True for the single best picture to lead the listing" }, concern: { type: "string", description: "Anything the picture shows that a buyer should know, else empty" } } } },
        to_check: { type: "array", items: { type: "string" }, description: "What is missing or must be checked before the deal goes live, most important first" },
        reply: { type: "string", description: "Two or three sentences to the admin: what you built or changed, and anything you could not do" },
      },
    },
  },
};

const BRIEF = `You prepare investment opportunities for FlowPulse by Stanford Berkswell. The administrator found this deal themselves and has given you what they know about it.
Your job is to turn their material into a clear, accurate listing, ready for them to review.

RULES
- Use only the material: the administrator's notes, the linked pages and the pictures. Never add facts, figures, history or names from your own knowledge.
- Figures: record every number about the deal exactly as stated, with the exact words it appears in, copied character for character, and where it came from (0 = the notes). Never calculate, convert, round or estimate. Code works out yields, multiples and totals afterwards, and any figure whose words can't be found in its source is dropped.
- The administrator's notes outrank the linked pages. If they disagree, use the notes and say so in to_check.
- Write in plain British English for a private buyer. Short sentences. No hype words ("rare opportunity", "don't miss", "guaranteed", "stunning"). Never promise returns.
- This is not financial advice and Stanford Berkswell doesn't arrange regulated investments. If the deal looks like a regulated investment (shares, bonds, funds, loans to a company), say in to_check that it needs regulatory review before promotion.
- Strengths, risks and watchpoints: one point per line, starting with "- ". Be honest about weaknesses; a listing without real risks is not credible.
- Leave a field empty when the material doesn't support it. Empty is better than a guess.
- Pictures: describe only what can be seen. Mark the single best picture as the cover.`;

/** Text of a linked page, for the AI to read and for checking quotes. Pages are cached for 12 hours by the meter. */
async function readPage(url: string): Promise<string> {
  const key = Deno.env.get("FIRECRAWL_API_KEY");
  if (!key) return "";
  try {
    const r = await meteredFetch(FN, "https://api.firecrawl.dev/v1/scrape", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({ url, formats: ["markdown"], onlyMainContent: true }),
    });
    if (!r.ok) return "";
    return String((await r.json())?.data?.markdown ?? "").slice(0, 14_000);
  } catch { return ""; }
}

/** A picture from this project's own storage, as a data address the AI can see. Anything else is refused. */
async function readPicture(url: string): Promise<string | null> {
  const own = new URL(Deno.env.get("SUPABASE_URL")!).host;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || u.host !== own || !u.pathname.startsWith("/storage/v1/object/public/")) return null;
    const r = await fetch(u, { signal: AbortSignal.timeout(20_000) });
    const type = r.headers.get("content-type") ?? "";
    if (!r.ok || !/^image\/(jpeg|png|webp|gif)/.test(type)) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length > 6_000_000) return null;
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return `data:${type.split(";")[0]};base64,${btoa(bin)}`;
  } catch { return null; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const caller = await identify(req);
    if (caller.kind !== "admin") return json({ error: "Admin access required" }, caller.kind === "user" ? 403 : 401);
    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) return json({ error: "The AI key (LOVABLE_API_KEY) is not set." }, 500);

    const body = await req.json().catch(() => ({}));
    const notes = str(body.notes, 20_000);
    const changes = (Array.isArray(body.changes) ? body.changes : []).map((c: unknown) => str(c, 2_000)).filter(Boolean).slice(-12) as string[];
    const categories = (Array.isArray(body.categories) ? body.categories : []).slice(0, 60)
      .map((c: any) => ({ key: str(c?.key, 40), label: str(c?.label, 60) })).filter((c: { key: string }) => /^[a-z_]+$/.test(c.key));
    if (!notes && !changes.length) return json({ error: "Tell the AI about the deal first." }, 400);
    if (!categories.length) return json({ error: "No categories were sent." }, 400);
    const draft = body.draft && typeof body.draft === "object" ? body.draft : null;

    // Links: those listed, then any in the notes or the changes asked for, up to five.
    const written = [notes, ...changes].join("\n").match(/https:\/\/[^\s<>"')\]]+/g) ?? [];
    const links = [...new Set([...(Array.isArray(body.links) ? body.links : []), ...written].map(publicHttps).filter((u): u is string => !!u))].slice(0, 5);
    const images = (Array.isArray(body.images) ? body.images : []).map((u: unknown) => str(u, 600)).slice(0, 8) as string[];
    const [pages, pictures] = await Promise.all([Promise.all(links.map(readPage)), Promise.all(images.map(readPicture))]);

    // Source 0 is everything the admin has written, so a figure given in a change request counts as theirs.
    const own = [notes, ...changes.map((c, i) => `Change ${i + 1}: ${c}`)].filter(Boolean).join("\n\n");
    const sources = [own, ...pages];
    const material = [
      `CATEGORY KEYS (use one): ${categories.map((c: { key: string; label: string }) => `${c.key} (${c.label})`).join(", ")}`,
      `SOURCE 0, THE ADMINISTRATOR'S NOTES:\n${notes || "(none)"}`,
      ...links.map((u, i) => `SOURCE ${i + 1}, LINKED PAGE ${u}:\n${pages[i] || "(this page couldn't be read; don't use it)"}`),
      pictures.some(Boolean) ? `PICTURES: ${pictures.filter(Boolean).length}, attached in order.` : "PICTURES: none",
      draft ? `CURRENT DRAFT (the administrator may have edited it by hand; their edits are correct and must be kept):\n${JSON.stringify(draft).slice(0, 30_000)}` : "",
      changes.length ? `CHANGES THE ADMINISTRATOR HAS ASKED FOR, OLDEST FIRST (apply the last one now, keep the earlier ones applied):\n${changes.map((c, i) => `${i + 1}. ${c}`).join("\n")}\nThe changes count as part of source 0.` : "",
    ].filter(Boolean).join("\n\n");

    const content: unknown[] = [{ type: "text", text: material }, ...pictures.filter(Boolean).map((url) => ({ type: "image_url", image_url: { url } }))];
    const r = await meteredFetch(FN, "https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(140_000),
      body: JSON.stringify({ model: MODEL, messages: [{ role: "system", content: BRIEF }, { role: "user", content }], tools: [TOOL], tool_choice: { type: "function", function: { name: "build_opportunity" } } }),
    }, { noCache: true });
    if (r.status === 402 || r.status === 429) return json({ error: (await r.json().catch(() => null))?.error?.message ?? "AI credits or the daily AI budget have run out." }, r.status);
    if (!r.ok) return json({ error: `The AI returned an error (${r.status}). Try again.` }, 502);
    const args = (await r.json())?.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
    const raw = typeof args === "string" ? JSON.parse(args) : args;
    if (!raw || typeof raw !== "object") return json({ error: "The AI didn't return a draft. Try again." }, 502);

    // Figures: the admin's own edits stay; anything else must be found, word for word, in its source.
    const kept: Figure[] = [], dropped: string[] = [];
    const earlier: Figure[] = Array.isArray(draft?.figures) ? draft.figures.filter((f: Figure) => f?.by_admin) : [];
    for (const f of earlier) kept.push({ ...f, by_admin: true });
    for (const [i, e] of (Array.isArray(raw.figures) ? raw.figures : []).slice(0, 60).entries()) {
      const role = (ROLES.some((x) => x.role === e?.role) ? e.role : "other") as Role;
      const fig: Figure = {
        id: `f${Date.now().toString(36)}${i}`, label: str(e?.label, 80) || "Figure", role, amount: Number(e?.amount),
        currency: PCT_ROLES.has(role) ? "%" : (/^[A-Z]{3}$/.test(String(e?.currency ?? "").toUpperCase()) ? String(e.currency).toUpperCase() : "GBP"),
        period: (PERIODS.includes(e?.period) ? e.period : "one_off") as Period, quote: str(e?.quote, 300), source: Number(e?.source),
      };
      if (kept.some((k) => k.role === fig.role && k.label.toLowerCase() === fig.label.toLowerCase())) continue; // the admin's version wins
      if (Number.isFinite(fig.amount) && backedBy(fig, sources)) kept.push(fig);
      else dropped.push(`${fig.label}${Number.isFinite(fig.amount) ? ` (${fig.amount})` : ""}`);
    }

    // The price follows the same rule. From the notes it is the admin's own figure; from a page it is that page's stated price.
    let price: { amount: number; currency: string; source: number; quote: string; url: string | null } | null = null;
    if (draft?.price?.by_admin && Number(draft.price.amount) > 0) price = draft.price;
    else if (raw.price && Number(raw.price.amount) > 0) {
      const p = { id: "price", label: "Price", role: "purchase_price" as Role, amount: Number(raw.price.amount), currency: str(raw.price.currency, 3).toUpperCase() || "GBP", period: "one_off" as Period, quote: str(raw.price.quote, 300), source: Number(raw.price.source) };
      if (backedBy(p, sources)) price = { amount: p.amount, currency: /^[A-Z]{3}$/.test(p.currency) ? p.currency : "GBP", source: p.source, quote: p.quote, url: p.source > 0 ? links[p.source - 1] ?? null : null };
      else dropped.push(`Price (${p.amount})`);
    }

    const category = categories.some((c: { key: string }) => c.key === raw.category) ? raw.category : (draft?.category ?? categories[0].key);
    const scores = Object.fromEntries(SCORES.map((k) => {
      const s = Math.round(Number(raw.scores?.[k]?.score));
      return [k, { score: s >= 1 && s <= 5 ? s : 3, why: str(raw.scores?.[k]?.why, 300) }];
    }));
    // The AI saw only the pictures that could be read, in order; match its notes back to them.
    let seen = -1;
    const photos = images.map((url, i) => {
      const n = pictures[i] ? ++seen : -1, p = n >= 0 ? raw.photos?.[n] : null;
      return { url, read: n >= 0, caption: str(p?.caption, 160), cover: !!p?.cover, concern: str(p?.concern, 200) };
    });
    if (photos.filter((p) => p.cover).length > 1) photos.forEach((p, i) => { if (i !== photos.findIndex((x) => x.cover)) p.cover = false; });
    if (photos.length && !photos.some((p) => p.cover)) photos[0]!.cover = true;
    const out = {
      title: str(raw.title, 120), category, sub_category: str(raw.sub_category, 60) || "General",
      short_description: str(raw.short_description, 300), full_description: str(raw.full_description, 6_000),
      location: str(raw.location, 120), city: str(raw.city, 80), region: str(raw.region, 80), postcode: str(raw.postcode, 12), country: str(raw.country, 60),
      price, figures: kept, scores, photos,
      ...Object.fromEntries(TEXT_FIELDS.map((k) => [k, str(raw[k], 3_000)])),
      ...Object.fromEntries(DETAIL_FIELDS.map((k) => [k, str(raw[k], 120)])),
      ...Object.fromEntries(NUMBER_FIELDS.map((k) => [k, Number.isFinite(Number(raw[k])) && Number(raw[k]) > 0 ? Number(raw[k]) : null])),
      sources: links.map((url, i) => ({ url, read: !!pages[i] })),
      to_check: (Array.isArray(raw.to_check) ? raw.to_check : []).map((t: unknown) => str(t, 300)).filter(Boolean).slice(0, 12),
      dropped,
      reply: str(raw.reply, 800),
    };
    return json({ ok: true, draft: out, maths: computeMaths(price ? [{ id: "price", label: "Price", role: "purchase_price", amount: price.amount, currency: price.currency, period: "one_off" }, ...kept.filter((f) => f.role !== "purchase_price")] : kept) });
  } catch (e) {
    console.error(`${FN} error:`, e);
    return json({ error: "The draft couldn't be built. Try again." }, 500);
  }
});
