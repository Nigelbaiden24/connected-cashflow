// The AI assistant on the public Stanford Berkswell website. Every message, reply and action is recorded in site_chat_*.
//   { action: "message", text, page, session? }   streams the reply as server-sent events: session, text, done or error
//   { action: "event", session, kind, detail }    records a click or other action
//   { action: "contact", session, name, email, phone, consent, marketing }  saves their details, raises an enquiry and sends them to the CRM
//   { action: "crm", chat }   for an administrator: sends one chat's details to the CRM again
// Public by design, so everything is checked here. The conversation is read from the database, never taken from the browser.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { meteredFetch } from "../_shared/metered.ts";
import { identify } from "../_shared/guard.ts";
import { leadEvent, sendToCrm } from "./crm.ts";
import { scoreOf, splitter, systemPrompt, typedDetails, type Listed, type Profile } from "./brain.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const MODEL = "google/gemini-3-flash-preview";
const MAX_TEXT = 1500, PER_CHAT = 40, PER_VISITOR = 80, PER_DAY = 1000, EVENTS_PER_CHAT = 120;
const EVENTS = ["opened", "closed", "link", "suggestion", "expanded", "phone", "email", "new_chat", "stopped"];

// deno-lint-ignore no-control-regex
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max) : "");
const page = (v: unknown) => { const p = clean(v, 200); return /^\/(?![/\\])/.test(p) ? p.split(/[?#]/)[0] : "/"; };
const hash = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const COLUMNS = "id,token,side,asset_classes,wants,budget,timescale,experience,summary,visitor_name,visitor_email,visitor_phone,contact_consent_at,marketing_consent_at,message_count,ip_hash";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, key, { auth: { persistSession: false } });
    const body = await req.json().catch(() => ({}));
    const must = <T extends { error: unknown }>(r: T): T => { if (r.error) throw r.error; return r; };

    const given = body.session;
    let session: any = null;
    if (UUID.test(String(given?.id)) && UUID.test(String(given?.token))) {
      session = must(await sb.from("site_chat_sessions").select(COLUMNS).eq("id", given.id).eq("token", given.token).maybeSingle()).data;
    }
    const log = async (role: "visitor" | "assistant" | "event", content: string, meta: unknown = {}, id = session.id) =>
      must(await sb.from("site_chat_messages").insert({ session_id: id, role, content, page: page(body.page), meta }));

    /** Sends the details to the CRM and records how it went. The visitor never waits for this or sees it fail. */
    const toCrm = async (id: string) => {
      const [{ data: s }, { data: said }] = await Promise.all([
        sb.from("site_chat_sessions").select(`${COLUMNS},score,first_page`).eq("id", id).single().then(must),
        sb.from("site_chat_messages").select("role,content").eq("session_id", id).in("role", ["visitor", "assistant"]).order("id", { ascending: false }).limit(40).then(must),
      ]);
      const sent = await sendToCrm(leadEvent(s, (said ?? []).reverse()), { url: Deno.env.get("CRM_WEBHOOK_URL"), secret: Deno.env.get("CRM_WEBHOOK_SECRET") });
      await log("event", sent.ok ? "crm_sent" : "crm_failed", sent.ok ? { detail: sent.created ? "New contact" : "Added to an existing contact" } : { detail: sent.reason }, id);
      return sent;
    };

    if (body.action === "crm") {
      if ((await identify(req)).kind !== "admin") return json({ error: "Admin access required" }, 403);
      if (!UUID.test(String(body.chat))) return json({ error: "Which chat?" }, 400);
      const { data: s } = must(await sb.from("site_chat_sessions").select("contact_consent_at").eq("id", body.chat).maybeSingle());
      if (!s?.contact_consent_at) return json({ error: "This visitor hasn't agreed to be contacted." }, 400);
      return json(await toCrm(body.chat));
    }

    if (body.action === "event") {
      if (!session || !EVENTS.includes(body.kind)) return json({ ok: false });
      const { count } = must(await sb.from("site_chat_messages").select("id", { count: "exact", head: true }).eq("session_id", session.id).eq("role", "event"));
      if ((count ?? 0) < EVENTS_PER_CHAT) await log("event", body.kind, { detail: clean(body.detail, 200) });
      return json({ ok: true });
    }

    if (body.action === "contact") {
      if (!session) return json({ error: "This chat has ended. Please start a new one." }, 404);
      if (session.contact_consent_at) return json({ ok: true });
      const name = clean(body.name, 120), email = clean(body.email, 200), phone = clean(body.phone, 40);
      if (!name) return json({ error: "Enter your name." }, 400);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "Enter a valid email address." }, 400);
      if (phone && phone.replace(/\D/g, "").length < 7) return json({ error: "Enter a valid phone number, or leave it empty." }, 400);
      if (body.consent !== true) return json({ error: "Please agree to being contacted." }, 400);
      const now = new Date().toISOString();
      const contact = { visitor_name: name, visitor_email: email, visitor_phone: phone || null, marketing_consent_at: body.marketing === true ? now : null };
      // Claimed first, so pressing Send twice can't raise two enquiries.
      const { data: claimed } = must(await sb.from("site_chat_sessions").update({ ...contact, contact_consent_at: now, last_at: now, score: scoreOf({ ...session, ...contact }) })
        .eq("id", session.id).is("contact_consent_at", null).select("id"));
      if (!claimed?.length) return json({ ok: true });
      const facts = [["Buying or selling", session.side], ["Interested in", session.asset_classes?.join(", ").replace(/-/g, " ")], ["Looking for", session.wants], ["Budget", session.budget], ["When", session.timescale], ["Summary", session.summary]];
      const { error } = await sb.from("contact_submissions").insert({
        name, email, phone: phone || null, source_page: "stanford-berkswell",
        message: `From the website assistant.\n\n${facts.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n") || "No details were given in the chat."}\n\nThe full conversation is in Website chats (${session.id.slice(0, 8)}).`,
      });
      if (error) {
        await sb.from("site_chat_sessions").update({ contact_consent_at: null, marketing_consent_at: null }).eq("id", session.id);
        throw error;
      }
      await log("event", "contact_sent");
      const job = toCrm(session.id).catch((e) => console.error("sb-concierge crm", e));
      const background = (globalThis as any).EdgeRuntime?.waitUntil;
      if (background) (globalThis as any).EdgeRuntime.waitUntil(job); else await job;
      return json({ ok: true });
    }

    if (body.action !== "message") return json({ error: "Unknown request." }, 400);
    const text = clean(body.text, MAX_TEXT + 1);
    if (!text) return json({ error: "Type a message first." }, 400);
    if (text.length > MAX_TEXT) return json({ error: `Please keep messages under ${MAX_TEXT} characters.` }, 400);
    const AI_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!AI_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const ip_hash = await hash((req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown") + key.slice(-24));
    const since = new Date(Date.now() - 86_400_000).toISOString();
    if (session && session.message_count >= PER_CHAT) return json({ error: "This has been a long chat, so it's best to carry on with a person. Send your details or call us.", full: true }, 429);
    const [mine, all] = await Promise.all([
      sb.from("site_chat_sessions").select("message_count").eq("ip_hash", ip_hash).gte("last_at", since).limit(1000).then(must),
      sb.from("site_chat_messages").select("id", { count: "exact", head: true }).eq("role", "visitor").gte("created_at", since).then(must),
    ]);
    const used = (mine.data ?? []).reduce((n: number, r: any) => n + r.message_count, 0);
    if (used >= PER_VISITOR || (all.count ?? 0) >= PER_DAY) return json({ error: "The assistant has reached its limit for today. Please call or email us instead.", full: true }, 429);

    const fresh = !session;
    if (fresh) {
      session = must(await sb.from("site_chat_sessions").insert({
        ip_hash, first_page: page(body.page), referrer: clean(body.referrer, 300) || null, device: body.device === "phone" ? "phone" : "computer",
      }).select(COLUMNS).single()).data;
    }
    const history = fresh ? [] : (must(await sb.from("site_chat_messages").select("role,content").eq("session_id", session.id).in("role", ["visitor", "assistant"]).order("id", { ascending: false }).limit(24)).data ?? []).reverse();
    await log("visitor", text);
    must(await sb.from("site_chat_sessions").update({ message_count: session.message_count + 1, last_at: new Date().toISOString() }).eq("id", session.id));

    const listed = await sb.rpc("public_opportunities", { _platform: "stanford-berkswell" }).limit(30); // the public versions only, so the chat can't be talked into naming one
    const known = { side: session.side, asset_classes: session.asset_classes, wants: session.wants, budget: session.budget, timescale: session.timescale, experience: session.experience, summary: session.summary, has_contact: !!session.contact_consent_at };
    const system = systemPrompt({
      listings: listed.error ? null : (listed.data as unknown as Listed[]), known, page: page(body.page),
      today: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" }),
    });

    const started = Date.now();
    const ai = await meteredFetch("sb-concierge", "https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${AI_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL, stream: true,
        messages: [{ role: "system", content: system }, ...history.map((m: any) => ({ role: m.role === "visitor" ? "user" : "assistant", content: m.content })), { role: "user", content: text }],
      }),
    });
    if (!ai.ok || !ai.body) {
      await ai.body?.cancel();
      await log("event", "reply_failed", { status: ai.status });
      return json({ error: "The assistant can't answer just now. Please try again in a moment, or call us.", session: { id: session.id, token: session.token } }, 503);
    }

    const enc = new TextEncoder(), split = splitter();
    let open = true;
    const work = (send: (event: string, data: unknown) => void) => (async () => {
      send("session", { id: session.id, token: session.token });
      const reader = ai.body!.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "", broken = false;
      const take = (l: string) => {
        if (!l.startsWith("data:")) return;
        const d = l.slice(5).trim();
        if (!d || d === "[DONE]") return;
        let piece = "";
        try { piece = JSON.parse(d).choices?.[0]?.delta?.content ?? ""; } catch { return; }
        const t = piece && split.push(piece);
        if (t) send("text", { t });
      };
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += value;
          const lines = buffer.split("\n");
          buffer = lines.pop()!;
          lines.forEach((l) => take(l.trim()));
        }
        take(buffer.trim());
      } catch { broken = true; }
      const { rest, shown, extras } = split.end();
      if (rest) send("text", { t: rest });
      if (!shown) {
        await log("event", "reply_failed", { status: "empty" });
        send("error", { error: "The assistant didn't finish its answer. Please try again." });
        return;
      }
      await log("assistant", shown, { links: extras.links, suggest: extras.suggest, contact: extras.contact, ms: Date.now() - started, model: MODEL, ...(broken ? { cut_short: true } : {}) });
      // New facts add to what is known. Someone's details may have arrived while this reply was being written, so read them again.
      const { data: latest } = must(await sb.from("site_chat_sessions").select(COLUMNS).eq("id", session.id).single());
      const profile: Profile = { ...extras.profile };
      if (profile.asset_classes) profile.asset_classes = [...new Set([...(latest!.asset_classes ?? []), ...profile.asset_classes])];
      const merged = { ...latest, ...profile } as any;
      must(await sb.from("site_chat_sessions").update({ ...profile, score: scoreOf(merged), last_at: new Date().toISOString() }).eq("id", session.id));
      // If they typed their own details, the form is filled in for them. They still choose to send it.
      const typed = [...history.filter((m: any) => m.role === "visitor").map((m: any) => m.content), text].join("\n"), details = latest!.contact_consent_at ? null : typedDetails(typed, extras.details);
      send("done", {
        links: extras.links, suggest: extras.suggest, contact: (extras.contact || !!details) && !latest!.contact_consent_at, details,
        brief: { side: merged.side, asset_classes: merged.asset_classes, wants: merged.wants, budget: merged.budget, timescale: merged.timescale },
      });
    })();

    const stream = new ReadableStream({
      start(c) {
        const send = (event: string, data: unknown) => {
          if (!open) return;
          try { c.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)); } catch { open = false; }
        };
        const job = work(send)
          .catch((e) => { console.error("sb-concierge", e); send("error", { error: "Something went wrong at our end. Please try again." }); })
          .finally(() => { if (open) { open = false; try { c.close(); } catch { /* the visitor has left */ } } });
        // If the visitor closes the page, finish and record the reply anyway.
        (globalThis as any).EdgeRuntime?.waitUntil?.(job);
      },
      cancel() { open = false; },
    });
    return new Response(stream, { headers: { ...cors, "Content-Type": "text/event-stream", "Cache-Control": "no-cache" } });
  } catch (e) {
    console.error("sb-concierge", e);
    return json({ error: "Something went wrong at our end. Please try again, or call us." }, 500);
  }
});
