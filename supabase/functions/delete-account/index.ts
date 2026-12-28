// Deletes the caller's own account: their membership payments, notification records, files, saved data and sign-in.
// Anything that could leave them paying or half deleted stops the process with a plain message, before data is removed.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { identify } from "../_shared/guard.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const HELP = "sales@stanfordberkswell.co.uk";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Not allowed" }, 405);
  try {
    const caller = await identify(req);
    if (caller.kind === "admin") return json({ error: "Administrator accounts can't be deleted from the app." }, 403);
    if (caller.kind !== "user") return json({ error: "Please sign in again." }, 401);
    // identify() has checked the token with the sign-in service, so its contents can be read here.
    const token = req.headers.get("Authorization")!.replace(/^Bearer\s+/i, "");
    const { aal } = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (aal !== "aal2") return json({ error: "Please sign in with your authenticator code first." }, 403);
    const { confirm } = await req.json().catch(() => ({}));
    if (confirm !== "DELETE") return json({ error: "Type DELETE to confirm." }, 400);

    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const uid = caller.userId;

    const { data: paid, error: paidError } = await sb.from("subscriptions").select("stripe_subscription_id").eq("user_id", uid).in("status", ["active", "trialing", "past_due", "unpaid"]);
    if (paidError) throw paidError;
    const stripe = Deno.env.get("STRIPE_SECRET_KEY");
    for (const s of paid ?? []) {
      const r = stripe ? await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(s.stripe_subscription_id)}`, { method: "DELETE", headers: { Authorization: `Bearer ${stripe}` } }) : null;
      if (!r || (!r.ok && r.status !== 404)) return json({ error: `Your membership payments couldn't be cancelled, so nothing has been deleted. Email ${HELP} and we'll do it for you.` }, 409);
      await r.body?.cancel();
      await sb.from("subscriptions").update({ status: "canceled" }).eq("stripe_subscription_id", s.stripe_subscription_id);
    }

    const { data: files, error: filesError } = await sb.rpc("member_files", { _uid: uid });
    if (filesError) throw filesError;
    const { error } = await sb.rpc("erase_member", { _uid: uid });
    if (error) throw error;

    // The account is gone. What follows is tidying, so a failure is recorded rather than shown.
    const buckets = new Map<string, string[]>();
    for (const f of (files ?? []) as { bucket: string; name: string }[]) buckets.set(f.bucket, [...(buckets.get(f.bucket) ?? []), f.name]);
    for (const [bucket, names] of buckets) for (let i = 0; i < names.length; i += 100) {
      const { error } = await sb.storage.from(bucket).remove(names.slice(i, i + 100));
      if (error) console.error("delete-account: files left in", bucket, error.message);
    }
    const app = Deno.env.get("ONESIGNAL_APP_ID"), key = Deno.env.get("ONESIGNAL_REST_API_KEY");
    if (app && key) {
      const r = await fetch(`https://api.onesignal.com/apps/${app}/users/by/external_id/${uid}`, { method: "DELETE", headers: { Authorization: key.startsWith("os_v2_") ? `Key ${key}` : `Basic ${key}` } }).catch(() => null);
      if (!r?.ok && r?.status !== 404) console.error("delete-account: OneSignal", r?.status);
      await r?.body?.cancel();
    }
    return json({ ok: true });
  } catch (e) {
    console.error("delete-account:", (e as Error).message ?? e);
    return json({ error: `Your account couldn't be deleted. Try again, or email ${HELP}.` }, 500);
  }
});
