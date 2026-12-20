// Premium reports: the list, buying one, and opening one you have bought. See _shared/premiumReports.ts.
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { handlePremium } from "../_shared/premiumReports.ts";

const SITE = "https://stanfordberkswell.co.uk/flowpulse";
const ALLOWED = /^https:\/\/([a-z0-9-]+\.)*(lovable\.app|lovableproject\.com|stanfordberkswell\.co\.uk)$/;

Deno.serve((req) => handlePremium(req, {
  db: createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } }),
  stripe: () => {
    const key = Deno.env.get("STRIPE_SECRET_KEY");
    if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
    return new Stripe(key, { apiVersion: "2025-08-27.basil" });
  },
  // Someone using FlowPulse inside Stanford Berkswell comes back to it there after paying.
  home: (r, embedded) => {
    if (embedded) return "https://stanfordberkswell.co.uk/flowpulse";
    const origin = r.headers.get("origin") ?? "";
    return ALLOWED.test(origin) ? origin : SITE;
  },
}));
