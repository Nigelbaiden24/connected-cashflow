// Receives pieces offered through Stanford Berkswell's public "Sell with us" form.
//   { action: "create", submission, files }  saves the details and returns a one-time upload link for each file.
//   { action: "finish", id, token }          records which files arrived and marks the submission as new.
// Public by design, so everything is checked here: lengths, file types, counts and a daily limit per visitor.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const BUCKET = "seller-submissions", MAX_BYTES = 15 * 1024 * 1024, MAX_PHOTOS = 16, MAX_DOCS = 8, PER_VISITOR = 10, PER_DAY = 300;
const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};
const ASSETS = ["luxury-watches", "luxury-handbags", "memorabilia", "rare-cards", "rare-coins", "fine-art", "precious-metals", "fine-wine", "whisky", "other"];

class Invalid extends Error {}
const text = (v: unknown, name: string, max: number, required = true): string | null => {
  // eslint-disable-next-line no-control-regex
  const s = typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim() : "";
  if (!s && required) throw new Invalid(`${name} is missing.`);
  if (s.length > max) throw new Invalid(`${name} is too long.`);
  return s || null;
};
const reference = () => {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return "SB-" + [...crypto.getRandomValues(new Uint8Array(7))].map((b) => abc[b % 32]).join("");
};
const hash = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, key, { auth: { persistSession: false } });
    const body = await req.json().catch(() => ({}));

    if (body.action === "finish") {
      const { data: row } = await sb.from("seller_submissions").select("id,status,files,reference").eq("id", String(body.id)).eq("upload_token", String(body.token)).maybeSingle();
      if (!row) return json({ error: "That submission wasn't found." }, 404);
      const { data: stored, error } = await sb.storage.from(BUCKET).list(row.id, { limit: 100 });
      if (error) throw error;
      const there = new Set((stored ?? []).map((f) => `${row.id}/${f.name}`));
      const files = (row.files as { path: string }[]).map((f) => ({ ...f, received: there.has(f.path) }));
      if (files.some((f) => !f.received)) return json({ error: "Some files haven't arrived yet.", missing: files.filter((f) => !f.received).map((f) => f.path) }, 409);
      if (row.status === "uploading") {
        const { error: e } = await sb.from("seller_submissions").update({ status: "new", files, updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "uploading");
        if (e) throw e;
      }
      return json({ reference: row.reference });
    }

    if (body.action !== "create") return json({ error: "Unknown request." }, 400);
    const s = body.submission ?? {};
    // A hidden field people never see. Scripts fill it in, and are told it worked.
    if (body.website) return json({ id: crypto.randomUUID(), token: crypto.randomUUID(), reference: reference(), uploads: [] });

    if (!ASSETS.includes(s.asset_class)) throw new Invalid("Choose what you are selling.");
    const email = text(s.seller_email, "Email", 200)!;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Invalid("Enter a valid email address.");
    const phone = text(s.seller_phone, "Phone number", 40)!;
    if (phone.replace(/\D/g, "").length < 7) throw new Invalid("Enter a valid phone number.");
    if (s.confirmed !== true) throw new Invalid("Please confirm the statements before sending.");
    if (!Array.isArray(s.details) || s.details.length > 30) throw new Invalid("The details couldn't be read.");
    const details = s.details.map((d: any) => ({ label: text(d?.label, "A label", 120)!, value: text(d?.value, "An answer", 4000)! }));

    const wanted = Array.isArray(body.files) ? body.files : [];
    const photos = wanted.filter((f: any) => f?.kind === "photo").length;
    if (photos < 1) throw new Invalid("Add at least one photo.");
    if (photos > MAX_PHOTOS || wanted.length - photos > MAX_DOCS) throw new Invalid("There are too many files.");
    const id = crypto.randomUUID();
    const files = wanted.map((f: any, i: number) => {
      const type = String(f?.type), kind = f?.kind === "photo" ? "photo" : "document";
      if (!EXT[type] || (kind === "photo" && !type.startsWith("image/"))) throw new Invalid("One of the files isn't a type we can accept.");
      if (!(Number(f?.size) > 0 && Number(f.size) <= MAX_BYTES)) throw new Invalid("Each file must be under 15 MB.");
      return { kind, label: text(f?.label, "A file label", 80, false), name: text(f?.name, "A file name", 160) ?? "file", type, size: Number(f.size), path: `${id}/${String(i + 1).padStart(2, "0")}-${kind}.${EXT[type]}` };
    });

    const ip_hash = await hash((req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown") + key.slice(-24));
    const since = new Date(Date.now() - 86_400_000).toISOString();
    const count = async (mine: boolean) => {
      let q = sb.from("seller_submissions").select("id", { count: "exact", head: true }).gte("created_at", since);
      if (mine) q = q.eq("ip_hash", ip_hash);
      const { count, error } = await q;
      if (error) throw error;
      return count ?? 0;
    };
    const [mine, all] = await Promise.all([count(true), count(false)]);
    if (mine >= PER_VISITOR || all >= PER_DAY) return json({ error: "We've had a lot of submissions today. Please try again tomorrow, or email us." }, 429);

    const row = {
      id, reference: reference(), upload_token: crypto.randomUUID(), asset_class: s.asset_class, title: text(s.title, "A name for the piece", 200), details, files, ip_hash,
      price_expectation: text(s.price_expectation, "Price", 120, false), timescale: text(s.timescale, "Timescale", 80, false),
      seller_name: text(s.seller_name, "Your name", 120), seller_email: email, seller_phone: phone, seller_type: text(s.seller_type, "Who you are", 80),
      seller_company: text(s.seller_company, "Company", 160, false), seller_location: text(s.seller_location, "Where you are based", 160),
      contact_preference: text(s.contact_preference, "Contact preference", 40, false),
    };
    const uploads = await Promise.all(files.map(async (f: { path: string }) => {
      const { data, error } = await sb.storage.from(BUCKET).createSignedUploadUrl(f.path, { upsert: true });
      if (error) throw error;
      return { path: f.path, token: data.token };
    }));
    const { error } = await sb.from("seller_submissions").insert(row);
    if (error) throw error;
    return json({ id, token: row.upload_token, reference: row.reference, uploads });
  } catch (e) {
    if (e instanceof Invalid) return json({ error: e.message }, 400);
    console.error("seller-submission", e);
    return json({ error: "Something went wrong at our end. Please try again." }, 500);
  }
});
